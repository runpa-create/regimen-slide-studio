import type { RegimenDeck } from '../types/regimen';
import type { CombinationDrugModule } from '../utils/combinationEngine';
import type {
  PolicyBatchRecord,
  RegimenCategory,
  RegimenRecord,
  RegimenVersionRecord,
} from './regimenRepository';
import { downloadBlob } from '../utils/compat';

function readFileAsText(file: Blob): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('ファイルの読み込みに失敗しました'));
    reader.readAsText(file);
  });
}

/* ==================== Minimal File System Access API Types ==================== */
interface FsPermissionDescriptor {
  mode?: 'read' | 'readwrite';
}

interface FsWritableFileStream {
  write(data: string | Blob | BufferSource): Promise<void>;
  close(): Promise<void>;
}

interface FsFileHandle {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritableFileStream>;
}

export interface FsDirectoryHandle {
  kind: 'directory';
  name: string;
  values(): AsyncIterableIterator<FsFileHandle | FsDirectoryHandle>;
  getFileHandle(
    name: string,
    options?: { create?: boolean }
  ): Promise<FsFileHandle>;
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean }
  ): Promise<FsDirectoryHandle>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
  queryPermission?: (desc?: FsPermissionDescriptor) => Promise<PermissionState>;
  requestPermission?: (desc?: FsPermissionDescriptor) => Promise<PermissionState>;
}

interface WindowWithFsPicker extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: 'desktop' | 'documents' | 'downloads';
  }) => Promise<FsDirectoryHandle>;
}

/* ==================== Backup & State Types ==================== */
export interface FullBackupBundle {
  schemaVersion: 'regimen-studio-backup-1.0';
  exportedAt: string;
  source: 'cloud' | 'local-folder' | 'local-browser';
  records: RegimenRecord[];
  versions: Record<string, RegimenVersionRecord[]>;
  policyBatches: PolicyBatchRecord[];
  comboModules: CombinationDrugModule[];
}

export interface LocalFolderState {
  supported: boolean;
  connected: boolean;
  folderName: string | null;
  lastSavedFolderName: string | null;
  lastSyncedAt: string | null;
}

export class FolderConflictError extends Error {
  readonly diskVersion: number;
  readonly diskUpdatedAt: string;
  constructor(diskVersion: number, diskUpdatedAt: string) {
    super(
      `共有フォルダ上で別端末により最新版（v${diskVersion}）が保存されています。再読込して内容を確認するか、上書き保存してください。`
    );
    this.name = 'FolderConflictError';
    this.diskVersion = diskVersion;
    this.diskUpdatedAt = diskUpdatedAt;
  }
}

/* ==================== IndexedDB Handle Persistence ==================== */
const IDB_NAME = 'regimen-slide-studio-fs-v1';
const IDB_STORE = 'handles';
const IDB_KEY = 'shared-root';

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function persistHandle(handle: FsDirectoryHandle | null): Promise<void> {
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      if (handle) {
        store.put(handle, IDB_KEY);
      } else {
        store.delete(IDB_KEY);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // IndexedDB may be unavailable in restricted contexts; continue in-memory
  }
}

async function loadPersistedHandle(): Promise<FsDirectoryHandle | null> {
  try {
    const db = await openHandleDb();
    const handle = await new Promise<FsDirectoryHandle | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve((req.result as FsDirectoryHandle) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return handle;
  } catch {
    return null;
  }
}

/* ==================== Active In-Memory Connection ==================== */
let pickedRootHandle: FsDirectoryHandle | null = null;
let dataRootHandle: FsDirectoryHandle | null = null;
let lastSyncedAt: string | null = null;
let cachedLastFolderName: string | null = null;
const idToFilename = new Map<string, string>();

export function isFolderPickerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as WindowWithFsPicker).showDirectoryPicker === 'function'
  );
}

export function isLocalFolderConnected(): boolean {
  return Boolean(dataRootHandle);
}

export function getLocalFolderState(): LocalFolderState {
  return {
    supported: isFolderPickerSupported(),
    connected: Boolean(dataRootHandle),
    folderName: pickedRootHandle?.name ?? null,
    lastSavedFolderName: cachedLastFolderName,
    lastSyncedAt,
  };
}

export async function inspectSavedFolderHandle(): Promise<string | null> {
  if (!isFolderPickerSupported()) return null;
  const saved = await loadPersistedHandle();
  cachedLastFolderName = saved?.name ?? null;
  return cachedLastFolderName;
}

async function ensureWritePermission(handle: FsDirectoryHandle): Promise<boolean> {
  try {
    if (handle.queryPermission) {
      const state = await handle.queryPermission({ mode: 'readwrite' });
      if (state === 'granted') return true;
    }
    if (handle.requestPermission) {
      const state = await handle.requestPermission({ mode: 'readwrite' });
      return state === 'granted';
    }
    return true;
  } catch {
    return false;
  }
}

async function resolveDataRoot(picked: FsDirectoryHandle): Promise<FsDirectoryHandle> {
  // If user chose the kit folder that contains `data/regimens/`, transparently enter `data/`
  try {
    await picked.getDirectoryHandle('regimens', { create: false });
    return picked;
  } catch {
    // Not directly containing regimens/; check if data/ exists
  }

  try {
    const dataSub = await picked.getDirectoryHandle('data', { create: false });
    try {
      await dataSub.getDirectoryHandle('regimens', { create: false });
      return dataSub;
    } catch {
      try {
        await dataSub.getFileHandle('_manifest.json', { create: false });
        return dataSub;
      } catch {
        // Empty data/ folder — still use it if it exists
        return dataSub;
      }
    }
  } catch {
    // Brand new or flat folder — initialize regimens/ & history/ right here
    return picked;
  }
}

async function ensureStructure(root: FsDirectoryHandle): Promise<void> {
  await root.getDirectoryHandle('regimens', { create: true });
  await root.getDirectoryHandle('history', { create: true });
  await writeJsonFile(root, '_manifest.json', {
    app: 'Regimen Slide Studio',
    format: 'shared-folder-v1',
    updatedAt: new Date().toISOString(),
  });
}

async function writeJsonFile(
  dir: FsDirectoryHandle,
  filename: string,
  data: unknown
): Promise<void> {
  const fh = await dir.getFileHandle(filename, { create: true });
  const writable = await fh.createWritable();
  await writable.write(JSON.stringify(data, null, 2));
  await writable.close();
}

async function readJsonFile<T>(
  dir: FsDirectoryHandle,
  filename: string
): Promise<T | null> {
  try {
    const fh = await dir.getFileHandle(filename, { create: false });
    const file = await fh.getFile();
    const text = await file.text();
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function sanitizeFilePart(raw: string): string {
  return raw
    .replace(/[\\/:*?"<>|\r\n\t]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}

export function buildRegimenFilename(rec: RegimenRecord): string {
  const num = sanitizeFilePart(rec.protocolNumber || 'XXXXX');
  const name = sanitizeFilePart(rec.regimenName || 'regimen');
  const base = `${num}_${name}`.slice(0, 76);
  // Check if another regimen ID already uses this filename
  for (const [otherId, fname] of idToFilename.entries()) {
    if (otherId !== rec.id && fname === `${base}.json`) {
      const shortId = sanitizeFilePart(rec.id).slice(-6);
      return `${base}_${shortId}.json`;
    }
  }
  return `${base}.json`;
}

function inferCategoryFallback(cancerType = '', protocolNumber = ''): RegimenCategory {
  if (protocolNumber.startsWith('34') || protocolNumber.startsWith('52')) return '消化器';
  if (
    protocolNumber.startsWith('50') ||
    protocolNumber.startsWith('51') ||
    protocolNumber.startsWith('54') ||
    protocolNumber.startsWith('58')
  ) {
    return '泌尿器';
  }
  if (/大腸|結腸|直腸|胃|食道|膵|胆|肝/.test(cancerType)) return '消化器';
  if (/尿路|膀胱|前立腺|腎/.test(cancerType)) return '泌尿器';
  if (/肺/.test(cancerType)) return '呼吸器';
  if (/リンパ腫|白血病|骨髄腫/.test(cancerType)) return '血液';
  if (/乳癌|乳がん/.test(cancerType)) return '乳腺';
  if (/卵巣|子宮/.test(cancerType)) return '婦人科';
  return 'その他';
}

function coerceToRegimenRecord(
  parsed: unknown,
  fallbackName: string
): RegimenRecord | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;

  // Full RegimenRecord JSON
  if (
    typeof obj.id === 'string' &&
    obj.deck &&
    typeof obj.deck === 'object' &&
    Array.isArray((obj.deck as RegimenDeck).slides)
  ) {
    return obj as unknown as RegimenRecord;
  }

  // Raw RegimenDeck JSON manually dropped into regimens/
  if (Array.isArray(obj.slides) && obj.metadata && typeof obj.metadata === 'object') {
    const deck = obj as unknown as RegimenDeck;
    const now = new Date().toISOString();
    const slug = sanitizeFilePart(fallbackName.replace(/\.json$/i, ''));
    return {
      id: `folder-${slug}`,
      protocolNumber: deck.metadata.protocolNumber || 'XXXXX',
      regimenName: deck.metadata.regimenName || slug,
      cancerType: deck.metadata.cancerType ?? '',
      category: inferCategoryFallback(
        deck.metadata.cancerType,
        deck.metadata.protocolNumber
      ),
      status: 'draft',
      version: 1,
      deck,
      sourceDocument: deck.metadata.sourceDocument ?? '',
      changeNote: 'フォルダ配置JSONから自動読込',
      createdAt: now,
      updatedAt: now,
      approvedAt: null,
    };
  }
  return null;
}

/* ==================== Connect / Reconnect / Disconnect ==================== */
export async function connectSharedFolder(): Promise<{
  folderName: string;
  regimenCount: number;
}> {
  const picker = (window as WindowWithFsPicker).showDirectoryPicker;
  if (!picker) {
    throw new Error(
      'このブラウザはフォルダ直接接続（File System Access API）に対応していません。Microsoft Edge または Google Chrome をご利用いただくか、「バックアップ読込」をご利用ください。'
    );
  }

  const picked = await picker({
    id: 'regimen-slide-studio-shared',
    mode: 'readwrite',
  });
  const ok = await ensureWritePermission(picked);
  if (!ok) {
    throw new Error('フォルダの読み書き権限が許可されませんでした。');
  }

  const resolved = await resolveDataRoot(picked);
  await ensureStructure(resolved);

  pickedRootHandle = picked;
  dataRootHandle = resolved;
  cachedLastFolderName = picked.name;
  await persistHandle(picked);

  const existing = await readAllRegimensFromFolder();
  lastSyncedAt = new Date().toISOString();
  return { folderName: picked.name, regimenCount: existing.length };
}

export async function reconnectLastSharedFolder(): Promise<{
  folderName: string;
  regimenCount: number;
}> {
  const saved = await loadPersistedHandle();
  if (!saved) {
    throw new Error('前回の接続フォルダ情報がありません。「共有フォルダを選択」から接続してください。');
  }
  const ok = await ensureWritePermission(saved);
  if (!ok) {
    throw new Error('フォルダの読み書き権限が許可されませんでした。');
  }

  const resolved = await resolveDataRoot(saved);
  await ensureStructure(resolved);

  pickedRootHandle = saved;
  dataRootHandle = resolved;
  cachedLastFolderName = saved.name;

  const existing = await readAllRegimensFromFolder();
  lastSyncedAt = new Date().toISOString();
  return { folderName: saved.name, regimenCount: existing.length };
}

export function disconnectSharedFolder(): void {
  pickedRootHandle = null;
  dataRootHandle = null;
  idToFilename.clear();
}

/* ==================== Folder CRUD Operations ==================== */
export async function readAllRegimensFromFolder(): Promise<RegimenRecord[]> {
  if (!dataRootHandle) throw new Error('共有フォルダが接続されていません。');
  const regDir = await dataRootHandle.getDirectoryHandle('regimens', {
    create: true,
  });
  const records: RegimenRecord[] = [];
  idToFilename.clear();

  for await (const entry of regDir.values()) {
    if (entry.kind !== 'file' || !entry.name.toLowerCase().endsWith('.json')) {
      continue;
    }
    try {
      const file = await entry.getFile();
      const parsed = JSON.parse(await file.text());
      const rec = coerceToRegimenRecord(parsed, entry.name);
      if (rec) {
        records.push(rec);
        idToFilename.set(rec.id, entry.name);
      }
    } catch {
      // Skip malformed JSON files gracefully
    }
  }

  records.sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
  lastSyncedAt = new Date().toISOString();
  return records;
}

export async function writeRegimenToFolder(
  rec: RegimenRecord,
  options?: { expectedVersion?: number; force?: boolean }
): Promise<void> {
  if (!dataRootHandle) throw new Error('共有フォルダが接続されていません。');
  const regDir = await dataRootHandle.getDirectoryHandle('regimens', {
    create: true,
  });

  const prevFilename = idToFilename.get(rec.id);
  const nextFilename = buildRegimenFilename(rec);

  // Overwrite conflict guard: check if someone else saved a newer version on disk
  if (!options?.force && options?.expectedVersion !== undefined && options.expectedVersion > 0) {
    const checkName = prevFilename ?? nextFilename;
    const diskRec = await readJsonFile<RegimenRecord>(regDir, checkName);
    if (
      diskRec &&
      diskRec.id === rec.id &&
      typeof diskRec.version === 'number' &&
      diskRec.version > options.expectedVersion
    ) {
      throw new FolderConflictError(diskRec.version, diskRec.updatedAt);
    }
  }

  await writeJsonFile(regDir, nextFilename, rec);
  if (prevFilename && prevFilename !== nextFilename) {
    try {
      await regDir.removeEntry(prevFilename);
    } catch {
      // Ignore if already removed
    }
  }
  idToFilename.set(rec.id, nextFilename);
  lastSyncedAt = new Date().toISOString();
}

export async function deleteRegimenFromFolder(id: string): Promise<void> {
  if (!dataRootHandle) throw new Error('共有フォルダが接続されていません。');
  const regDir = await dataRootHandle.getDirectoryHandle('regimens', {
    create: true,
  });
  const filename = idToFilename.get(id);
  if (filename) {
    try {
      await regDir.removeEntry(filename);
    } catch {
      // Ignore if already removed
    }
    idToFilename.delete(id);
  } else {
    // Fallback scan by id
    for await (const entry of regDir.values()) {
      if (entry.kind !== 'file' || !entry.name.toLowerCase().endsWith('.json')) {
        continue;
      }
      try {
        const parsed = JSON.parse(await (await entry.getFile()).text());
        if (parsed?.id === id) {
          await regDir.removeEntry(entry.name);
          break;
        }
      } catch {
        // Ignore
      }
    }
  }
  lastSyncedAt = new Date().toISOString();
}

export async function readVersionsFromFolder(
  regimenId: string
): Promise<RegimenVersionRecord[]> {
  if (!dataRootHandle) return [];
  const histDir = await dataRootHandle.getDirectoryHandle('history', {
    create: true,
  });
  const safeId = sanitizeFilePart(regimenId);
  const list = await readJsonFile<RegimenVersionRecord[]>(histDir, `${safeId}.json`);
  return Array.isArray(list) ? list : [];
}

export async function appendVersionToFolder(
  regimenId: string,
  snapshot: RegimenVersionRecord
): Promise<void> {
  if (!dataRootHandle) return;
  const histDir = await dataRootHandle.getDirectoryHandle('history', {
    create: true,
  });
  const safeId = sanitizeFilePart(regimenId);
  const existing = await readVersionsFromFolder(regimenId);
  const next = [snapshot, ...existing].slice(0, 30);
  await writeJsonFile(histDir, `${safeId}.json`, next);
}

export async function readPolicyBatchesFromFolder(): Promise<PolicyBatchRecord[]> {
  if (!dataRootHandle) return [];
  const list = await readJsonFile<PolicyBatchRecord[]>(
    dataRootHandle,
    'policy_batches.json'
  );
  return Array.isArray(list) ? list : [];
}

export async function writePolicyBatchesToFolder(
  batches: PolicyBatchRecord[]
): Promise<void> {
  if (!dataRootHandle) return;
  await writeJsonFile(dataRootHandle, 'policy_batches.json', batches.slice(0, 30));
}

export async function readComboModulesFromFolder(): Promise<CombinationDrugModule[]> {
  if (!dataRootHandle) return [];
  const list = await readJsonFile<CombinationDrugModule[]>(
    dataRootHandle,
    'combo_modules.json'
  );
  return Array.isArray(list) ? list : [];
}

export async function writeComboModulesToFolder(
  mods: CombinationDrugModule[]
): Promise<void> {
  if (!dataRootHandle) return;
  await writeJsonFile(dataRootHandle, 'combo_modules.json', mods);
}

export async function syncAllDataToConnectedFolder(bundle: {
  records: RegimenRecord[];
  versions: Record<string, RegimenVersionRecord[]>;
  policyBatches: PolicyBatchRecord[];
  comboModules: CombinationDrugModule[];
}): Promise<number> {
  if (!dataRootHandle) throw new Error('共有フォルダが接続されていません。');
  await ensureStructure(dataRootHandle);
  const histDir = await dataRootHandle.getDirectoryHandle('history', {
    create: true,
  });

  for (const rec of bundle.records) {
    await writeRegimenToFolder(rec, { force: true });
    const vers = bundle.versions[rec.id];
    if (vers && vers.length > 0) {
      await writeJsonFile(histDir, `${sanitizeFilePart(rec.id)}.json`, vers.slice(0, 30));
    }
  }
  await writePolicyBatchesToFolder(bundle.policyBatches);
  await writeComboModulesToFolder(bundle.comboModules);
  lastSyncedAt = new Date().toISOString();
  return bundle.records.length;
}

/* ==================== Single-File Backup & Folder Import Fallback ==================== */
export function downloadFullBackupJson(bundle: FullBackupBundle): void {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json',
  });
  downloadBlob(
    blob,
    `regimen-studio-backup-${ymd}_${bundle.records.length}件.json`
  );
}

export async function parseImportedBackupOrFolder(
  files: FileList
): Promise<FullBackupBundle> {
  const fileArr = Array.from(files).filter((f) =>
    f.name.toLowerCase().endsWith('.json')
  );
  if (fileArr.length === 0) {
    throw new Error('JSONファイルが見つかりませんでした。');
  }

  // Single full backup file
  if (fileArr.length === 1) {
    const parsed = JSON.parse(await readFileAsText(fileArr[0]));
    if (
      parsed &&
      parsed.schemaVersion === 'regimen-studio-backup-1.0' &&
      Array.isArray(parsed.records)
    ) {
      return {
        schemaVersion: 'regimen-studio-backup-1.0',
        exportedAt: parsed.exportedAt ?? new Date().toISOString(),
        source: parsed.source ?? 'local-browser',
        records: parsed.records,
        versions: parsed.versions ?? {},
        policyBatches: Array.isArray(parsed.policyBatches)
          ? parsed.policyBatches
          : [],
        comboModules: Array.isArray(parsed.comboModules)
          ? parsed.comboModules
          : [],
      };
    }
    const single = coerceToRegimenRecord(parsed, fileArr[0].name);
    if (single) {
      return {
        schemaVersion: 'regimen-studio-backup-1.0',
        exportedAt: new Date().toISOString(),
        source: 'local-browser',
        records: [single],
        versions: {},
        policyBatches: [],
        comboModules: [],
      };
    }
    throw new Error('対応していないJSON形式です。');
  }

  // Multi-file folder import (supports kit layout: regimens/*.json, history/*.json, policy_batches.json, combo_modules.json)
  const records: RegimenRecord[] = [];
  const versions: Record<string, RegimenVersionRecord[]> = {};
  let policyBatches: PolicyBatchRecord[] = [];
  let comboModules: CombinationDrugModule[] = [];

  for (const file of fileArr) {
    const rel = (
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      file.name
    ).replace(/\\/g, '/');
    if (file.name === '_manifest.json') continue;
    try {
      const parsed = JSON.parse(await readFileAsText(file));
      if (file.name === 'policy_batches.json' && Array.isArray(parsed)) {
        policyBatches = parsed;
        continue;
      }
      if (file.name === 'combo_modules.json' && Array.isArray(parsed)) {
        comboModules = parsed;
        continue;
      }
      if (rel.includes('/history/') && Array.isArray(parsed)) {
        const regId = file.name.replace(/\.json$/i, '');
        versions[regId] = parsed;
        continue;
      }
      if (
        parsed?.schemaVersion === 'regimen-studio-backup-1.0' &&
        Array.isArray(parsed.records)
      ) {
        records.push(...parsed.records);
        continue;
      }
      const rec = coerceToRegimenRecord(parsed, file.name);
      if (rec) records.push(rec);
    } catch {
      // Skip malformed files
    }
  }

  if (records.length === 0) {
    throw new Error('選択フォルダ内に有効なレジメンJSONが見つかりませんでした。');
  }

  // Deduplicate by id
  const byId = new Map<string, RegimenRecord>();
  for (const r of records) byId.set(r.id, r);

  return {
    schemaVersion: 'regimen-studio-backup-1.0',
    exportedAt: new Date().toISOString(),
    source: 'local-folder',
    records: Array.from(byId.values()).sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || '')
    ),
    versions,
    policyBatches,
    comboModules,
  };
}
