import type { RegimenDeck } from '../types/regimen';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { SAMPLE_DECK_LIBRARY } from '../data/hospitalStandards';
import type { CombinationDrugModule } from '../utils/combinationEngine';
import { safeStorageGet, safeStorageSet } from '../utils/compat';
import {
  appendVersionToFolder,
  deleteRegimenFromFolder,
  downloadFullBackupJson,
  isLocalFolderConnected,
  readAllRegimensFromFolder,
  readComboModulesFromFolder,
  readPolicyBatchesFromFolder,
  readVersionsFromFolder,
  syncAllDataToConnectedFolder,
  writeComboModulesToFolder,
  writePolicyBatchesToFolder,
  writeRegimenToFolder,
  type FullBackupBundle,
} from './localFolderStorage';

export type UserRole = 'admin' | 'editor' | 'viewer';

export type RegimenStatus = 'draft' | 'review' | 'approved' | 'archived';

export type RegimenCategory =
  | '消化器'
  | '泌尿器'
  | '呼吸器'
  | '血液'
  | '乳腺'
  | '婦人科'
  | '頭頸部'
  | 'その他';

export const REGIMEN_CATEGORIES: RegimenCategory[] = [
  '消化器',
  '泌尿器',
  '呼吸器',
  '血液',
  '乳腺',
  '婦人科',
  '頭頸部',
  'その他',
];

export const STATUS_META: Record<
  RegimenStatus,
  { label: string; color: string; bg: string }
> = {
  draft: { label: '下書き', color: '#475569', bg: '#f1f5f9' },
  review: { label: '確認中', color: '#b45309', bg: '#fef3c7' },
  approved: { label: '承認済', color: '#047857', bg: '#d1fae5' },
  archived: { label: '旧版', color: '#6b7280', bg: '#e5e7eb' },
};

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  department: string;
  role: UserRole;
}

export interface RegimenRecord {
  id: string;
  protocolNumber: string;
  regimenName: string;
  cancerType: string;
  category: RegimenCategory;
  status: RegimenStatus;
  version: number;
  deck: RegimenDeck;
  sourceDocument: string;
  changeNote: string;
  parentRegimenId?: string | null;
  parentProtocolNumber?: string | null;
  updatedAt: string;
  createdAt: string;
  approvedAt?: string | null;
}

export interface RegimenVersionRecord {
  id: string;
  regimenId: string;
  version: number;
  status: RegimenStatus;
  changeNote: string;
  deck: RegimenDeck;
  savedAt: string;
}

export interface PolicyBatchRollbackItem {
  id: string;
  protocolNumber: string;
  regimenName: string;
  prevVersion: number;
  prevChangeNote: string;
  prevDeck: RegimenDeck;
}

export interface PolicyBatchRecord {
  id: string;
  ruleType: 'text_replace' | 'callout_sync' | 'theme_sync';
  summary: string;
  rulePayload: Record<string, unknown>;
  affectedCount: number;
  affectedRegimenIds: string[];
  rollbackSnapshots: PolicyBatchRollbackItem[];
  rolledBackAt: string | null;
  executedAt: string;
}

const LOCAL_LIBRARY_KEY = 'regimen-slide-studio-library-v1';
const LOCAL_VERSIONS_KEY = 'regimen-slide-studio-versions-v1';
const LOCAL_BATCHES_KEY = 'regimen-slide-studio-policy-batches-v1';
const LOCAL_COMBO_MODULES_KEY = 'regimen-slide-studio-combo-modules-v1';

function inferCategory(cancerType = '', protocolNumber = ''): RegimenCategory {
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

function seedLocalLibrary(): RegimenRecord[] {
  const now = new Date().toISOString();
  return SAMPLE_DECK_LIBRARY.map((item, idx) => {
    const deck = item.build();
    return {
      id: `local-${item.id}`,
      protocolNumber: deck.metadata.protocolNumber,
      regimenName: deck.metadata.regimenName,
      cancerType: deck.metadata.cancerType ?? '',
      category: inferCategory(deck.metadata.cancerType, deck.metadata.protocolNumber),
      status: idx === 0 ? 'approved' : idx === 3 ? 'draft' : 'review',
      version: 1,
      deck,
      sourceDocument: deck.metadata.sourceDocument ?? '',
      changeNote: '初期テンプレート登録',
      createdAt: now,
      updatedAt: now,
      approvedAt: idx === 0 ? now : null,
    };
  });
}

function readLocalRecords(): RegimenRecord[] {
  try {
    const raw = safeStorageGet(LOCAL_LIBRARY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore
  }
  const seeded = seedLocalLibrary();
  writeLocalRecords(seeded);
  return seeded;
}

function writeLocalRecords(records: RegimenRecord[]) {
  try {
    safeStorageSet(LOCAL_LIBRARY_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota
  }
}

function readLocalVersions(): Record<string, RegimenVersionRecord[]> {
  try {
    const raw = safeStorageGet(LOCAL_VERSIONS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore
  }
  return {};
}

function writeLocalVersions(map: Record<string, RegimenVersionRecord[]>) {
  try {
    safeStorageSet(LOCAL_VERSIONS_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

/* ==================== Supabase Row Mapping ==================== */
interface SupabaseRegimenRow {
  id: string;
  protocol_number: string;
  regimen_name: string;
  cancer_type: string;
  category: RegimenCategory;
  status: RegimenStatus;
  version: number;
  deck_json: RegimenDeck;
  source_document: string;
  change_note: string;
  parent_regimen_id?: string | null;
  parent_protocol_number?: string | null;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
}

function mapSupabaseRow(row: SupabaseRegimenRow): RegimenRecord {
  return {
    id: row.id,
    protocolNumber: row.protocol_number,
    regimenName: row.regimen_name,
    cancerType: row.cancer_type ?? '',
    category: row.category ?? 'その他',
    status: row.status,
    version: row.version,
    deck: row.deck_json,
    sourceDocument: row.source_document ?? '',
    changeNote: row.change_note ?? '',
    parentRegimenId: row.parent_regimen_id ?? null,
    parentProtocolNumber: row.parent_protocol_number ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    approvedAt: row.approved_at,
  };
}

/* ==================== Unified Repository API ==================== */
export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, display_name, department, role')
    .eq('id', userId)
    .single();
  if (error || !data) return null;
  return {
    id: data.id,
    email: data.email,
    displayName: data.display_name || data.email,
    department: data.department || '薬剤部',
    role: data.role as UserRole,
  };
}

export async function listRegimens(): Promise<RegimenRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    if (isLocalFolderConnected()) {
      const fromFolder = await readAllRegimensFromFolder();
      writeLocalRecords(fromFolder);
      return fromFolder;
    }
    return readLocalRecords();
  }
  const { data, error } = await supabase
    .from('regimens')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as SupabaseRegimenRow[]).map(mapSupabaseRow);
}

export async function saveRegimen(input: {
  id?: string;
  deck: RegimenDeck;
  category: RegimenCategory;
  status: RegimenStatus;
  changeNote: string;
  currentVersion?: number;
  parentRegimenId?: string | null;
  parentProtocolNumber?: string | null;
  forceOverwrite?: boolean;
}): Promise<RegimenRecord> {
  const now = new Date().toISOString();
  const nextVersion = input.id ? (input.currentVersion ?? 1) + 1 : 1;

  if (!isSupabaseConfigured || !supabase) {
    const records = readLocalRecords();
    const id =
      input.id ?? `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const existing = records.find((r) => r.id === id);
    const nextRecord: RegimenRecord = {
      id,
      protocolNumber: input.deck.metadata.protocolNumber || 'XXXXX',
      regimenName: input.deck.metadata.regimenName || '名称未設定レジメン',
      cancerType: input.deck.metadata.cancerType ?? '',
      category: input.category,
      status: input.status,
      version: nextVersion,
      deck: structuredClone(input.deck),
      sourceDocument: input.deck.metadata.sourceDocument ?? '',
      changeNote: input.changeNote,
      parentRegimenId:
        input.parentRegimenId !== undefined
          ? input.parentRegimenId
          : existing?.parentRegimenId ?? null,
      parentProtocolNumber:
        input.parentProtocolNumber !== undefined
          ? input.parentProtocolNumber
          : existing?.parentProtocolNumber ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      approvedAt:
        input.status === 'approved'
          ? existing?.approvedAt ?? now
          : existing?.approvedAt ?? null,
    };

    const versionSnapshot: RegimenVersionRecord = {
      id: `ver-${Date.now()}`,
      regimenId: id,
      version: nextVersion,
      status: input.status,
      changeNote: input.changeNote,
      deck: structuredClone(input.deck),
      savedAt: now,
    };

    // If a shared folder is connected, write to disk FIRST (with overwrite conflict guard)
    if (isLocalFolderConnected()) {
      await writeRegimenToFolder(nextRecord, {
        expectedVersion: input.id ? input.currentVersion : undefined,
        force: input.forceOverwrite,
      });
      await appendVersionToFolder(id, versionSnapshot);
    }

    const updatedList = existing
      ? records.map((r) => (r.id === id ? nextRecord : r))
      : [nextRecord, ...records];
    writeLocalRecords(updatedList);

    // Record local version snapshot cache
    const versions = readLocalVersions();
    const history = versions[id] ?? [];
    history.unshift(versionSnapshot);
    versions[id] = history.slice(0, 30);
    writeLocalVersions(versions);

    return nextRecord;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const payload = {
    protocol_number: input.deck.metadata.protocolNumber || 'XXXXX',
    regimen_name: input.deck.metadata.regimenName || '名称未設定レジメン',
    cancer_type: input.deck.metadata.cancerType ?? '',
    category: input.category,
    status: input.status,
    version: nextVersion,
    deck_json: input.deck,
    source_document: input.deck.metadata.sourceDocument ?? '',
    change_note: input.changeNote,
    ...(input.parentRegimenId !== undefined
      ? { parent_regimen_id: input.parentRegimenId }
      : {}),
    ...(input.parentProtocolNumber !== undefined
      ? { parent_protocol_number: input.parentProtocolNumber }
      : {}),
    updated_by: user?.id ?? null,
    ...(input.status === 'approved'
      ? { approved_by: user?.id ?? null, approved_at: now }
      : {}),
  };

  if (input.id && !input.id.startsWith('local-')) {
    const { data, error } = await supabase
      .from('regimens')
      .update(payload)
      .eq('id', input.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseRow(data as SupabaseRegimenRow);
  }

  const { data, error } = await supabase
    .from('regimens')
    .insert({ ...payload, created_by: user?.id ?? null })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return mapSupabaseRow(data as SupabaseRegimenRow);
}

export async function deleteRegimen(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    if (isLocalFolderConnected()) {
      await deleteRegimenFromFolder(id);
    }
    const records = readLocalRecords().filter((r) => r.id !== id);
    writeLocalRecords(records);
    return;
  }
  const { error } = await supabase.from('regimens').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function listRegimenVersions(
  regimenId: string
): Promise<RegimenVersionRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    if (isLocalFolderConnected()) {
      const fromFolder = await readVersionsFromFolder(regimenId);
      if (fromFolder.length > 0) return fromFolder;
    }
    const map = readLocalVersions();
    return map[regimenId] ?? [];
  }
  const { data, error } = await supabase
    .from('regimen_versions')
    .select('*')
    .eq('regimen_id', regimenId)
    .order('version', { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    regimenId: row.regimen_id,
    version: row.version,
    status: row.status as RegimenStatus,
    changeNote: row.change_note ?? '',
    deck: row.deck_json as RegimenDeck,
    savedAt: row.saved_at,
  }));
}

/* ==================== Bulk Hospital Policy Revision & Rollback ==================== */
function readLocalBatches(): PolicyBatchRecord[] {
  try {
    const raw = safeStorageGet(LOCAL_BATCHES_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore
  }
  return [];
}

function writeLocalBatches(batches: PolicyBatchRecord[]) {
  try {
    safeStorageSet(LOCAL_BATCHES_KEY, JSON.stringify(batches.slice(0, 25)));
  } catch {
    // Ignore
  }
}

export async function listPolicyBatches(): Promise<PolicyBatchRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    if (isLocalFolderConnected()) {
      const fromFolder = await readPolicyBatchesFromFolder();
      writeLocalBatches(fromFolder);
      return fromFolder;
    }
    return readLocalBatches();
  }
  const { data, error } = await supabase
    .from('policy_change_batches')
    .select('*')
    .order('executed_at', { ascending: false })
    .limit(25);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    ruleType: row.rule_type,
    summary: row.summary,
    rulePayload: row.rule_payload ?? {},
    affectedCount: row.affected_count ?? 0,
    affectedRegimenIds: row.affected_regimen_ids ?? [],
    rollbackSnapshots: (row.rollback_snapshots ?? []) as PolicyBatchRollbackItem[],
    rolledBackAt: row.rolled_back_at ?? null,
    executedAt: row.executed_at,
  }));
}

export async function executeBulkPolicyRevision(input: {
  ruleType: 'text_replace' | 'callout_sync' | 'theme_sync';
  summary: string;
  rulePayload: Record<string, unknown>;
  items: { record: RegimenRecord; nextDeck: RegimenDeck }[];
}): Promise<PolicyBatchRecord> {
  const now = new Date().toISOString();
  const rollbackSnapshots: PolicyBatchRollbackItem[] = input.items.map(
    ({ record }) => ({
      id: record.id,
      protocolNumber: record.protocolNumber,
      regimenName: record.regimenName,
      prevVersion: record.version,
      prevChangeNote: record.changeNote,
      prevDeck: structuredClone(record.deck),
    })
  );

  // Update every selected regimen (auto-bumping version & saving audit trail)
  for (const { record, nextDeck } of input.items) {
    await saveRegimen({
      id: record.id,
      deck: nextDeck,
      category: record.category,
      status: record.status,
      changeNote: `[一括改訂] ${input.summary}`,
      currentVersion: record.version,
      forceOverwrite: true,
    });
  }

  const affectedIds = input.items.map((i) => i.record.id);

  if (!isSupabaseConfigured || !supabase) {
    const batch: PolicyBatchRecord = {
      id: `batch-${Date.now()}`,
      ruleType: input.ruleType,
      summary: input.summary,
      rulePayload: input.rulePayload,
      affectedCount: input.items.length,
      affectedRegimenIds: affectedIds,
      rollbackSnapshots,
      rolledBackAt: null,
      executedAt: now,
    };
    const prev = isLocalFolderConnected()
      ? await readPolicyBatchesFromFolder()
      : readLocalBatches();
    const nextBatches = [batch, ...prev];
    if (isLocalFolderConnected()) {
      await writePolicyBatchesToFolder(nextBatches);
    }
    writeLocalBatches(nextBatches);
    return batch;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from('policy_change_batches')
    .insert({
      rule_type: input.ruleType,
      summary: input.summary,
      rule_payload: input.rulePayload,
      affected_count: input.items.length,
      affected_regimen_ids: affectedIds,
      rollback_snapshots: rollbackSnapshots,
      executed_by: user?.id ?? null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);

  return {
    id: data.id,
    ruleType: data.rule_type,
    summary: data.summary,
    rulePayload: data.rule_payload ?? {},
    affectedCount: data.affected_count ?? 0,
    affectedRegimenIds: data.affected_regimen_ids ?? [],
    rollbackSnapshots: (data.rollback_snapshots ?? []) as PolicyBatchRollbackItem[],
    rolledBackAt: data.rolled_back_at ?? null,
    executedAt: data.executed_at,
  };
}

export async function rollbackPolicyBatch(
  batch: PolicyBatchRecord,
  currentRecords: RegimenRecord[]
): Promise<number> {
  const byId = new Map(currentRecords.map((r) => [r.id, r]));
  let restoredCount = 0;

  for (const snap of batch.rollbackSnapshots) {
    const cur = byId.get(snap.id);
    if (!cur) continue;
    await saveRegimen({
      id: cur.id,
      deck: snap.prevDeck,
      category: cur.category,
      status: cur.status,
      changeNote: `[一括ロールバック] ${batch.summary} を v${snap.prevVersion} 相当へ復元`,
      currentVersion: cur.version,
      forceOverwrite: true,
    });
    restoredCount += 1;
  }

  const now = new Date().toISOString();
  if (!isSupabaseConfigured || !supabase) {
    const prev = isLocalFolderConnected()
      ? await readPolicyBatchesFromFolder()
      : readLocalBatches();
    const updated = prev.map((b) =>
      b.id === batch.id ? { ...b, rolledBackAt: now } : b
    );
    if (isLocalFolderConnected()) {
      await writePolicyBatchesToFolder(updated);
    }
    writeLocalBatches(updated);
    return restoredCount;
  }

  const { error } = await supabase
    .from('policy_change_batches')
    .update({ rolled_back_at: now })
    .eq('id', batch.id);
  if (error) throw new Error(error.message);
  return restoredCount;
}

/* ==================== Custom Combination Drug Modules (Phase 3) ==================== */
function readLocalCustomModules(): CombinationDrugModule[] {
  try {
    const raw = safeStorageGet(LOCAL_COMBO_MODULES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore
  }
  return [];
}

function writeLocalCustomModules(mods: CombinationDrugModule[]) {
  try {
    safeStorageSet(LOCAL_COMBO_MODULES_KEY, JSON.stringify(mods));
  } catch {
    // Ignore quota
  }
}

interface SupabaseComboModuleRow {
  id: string;
  module_key: string;
  name: string;
  drug_name: string;
  category: CombinationDrugModule['category'];
  config_json: Partial<CombinationDrugModule>;
  is_active: boolean;
  updated_at: string;
}

function mapSupabaseComboModule(row: SupabaseComboModuleRow): CombinationDrugModule {
  const cfg = row.config_json ?? {};
  return {
    id: row.id,
    moduleKey: row.module_key,
    isBuiltIn: false,
    name: row.name,
    drugName: row.drug_name,
    shortName: cfg.shortName || row.drug_name,
    category: row.category,
    description: cfg.description ?? '',
    dose: cfg.dose ?? '',
    duration: cfg.duration ?? '60 分',
    route: cfg.route ?? '点滴静注',
    dayLabel: cfg.dayLabel ?? 'day 1',
    diluent: cfg.diluent ?? '生理食塩液 100mL',
    insertPosition: cfg.insertPosition ?? 'end',
    namePosition: cfg.namePosition ?? 'suffix',
    filterRule: cfg.filterRule ?? 'none',
    needsFlush: cfg.needsFlush ?? true,
    premedAddition: cfg.premedAddition,
    sideNotes: Array.isArray(cfg.sideNotes) ? cfg.sideNotes : [],
    oralBarLabel: cfg.oralBarLabel,
    oralRestLabel: cfg.oralRestLabel,
    oralInstruction: cfg.oralInstruction,
    sideTable: cfg.sideTable,
    extraSlideKeys: Array.isArray(cfg.extraSlideKeys) ? cfg.extraSlideKeys : [],
    eligibilityHints: Array.isArray(cfg.eligibilityHints) ? cfg.eligibilityHints : [],
    exclusionHints: Array.isArray(cfg.exclusionHints) ? cfg.exclusionHints : [],
    isActive: row.is_active,
    updatedAt: row.updated_at,
  };
}

export async function listCustomCombinationModules(): Promise<CombinationDrugModule[]> {
  if (!isSupabaseConfigured || !supabase) {
    if (isLocalFolderConnected()) {
      const fromFolder = await readComboModulesFromFolder();
      writeLocalCustomModules(fromFolder);
      return fromFolder;
    }
    return readLocalCustomModules();
  }
  const { data, error } = await supabase
    .from('combination_drug_modules')
    .select('*')
    .eq('is_active', true)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as SupabaseComboModuleRow[]).map(mapSupabaseComboModule);
}

export async function saveCustomCombinationModule(
  mod: CombinationDrugModule
): Promise<CombinationDrugModule> {
  const now = new Date().toISOString();
  const isUpdate = Boolean(mod.id && !mod.id.startsWith('new-') && !mod.isBuiltIn);
  const cleanKey =
    mod.moduleKey?.trim() ||
    `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (!isSupabaseConfigured || !supabase) {
    const list = isLocalFolderConnected()
      ? await readComboModulesFromFolder()
      : readLocalCustomModules();
    const id = isUpdate ? mod.id : `local-mod-${Date.now()}`;
    const saved: CombinationDrugModule = {
      ...mod,
      id,
      moduleKey: cleanKey,
      isBuiltIn: false,
      isActive: true,
      updatedAt: now,
    };
    const next = list.some((m) => m.id === id)
      ? list.map((m) => (m.id === id ? saved : m))
      : [saved, ...list];
    if (isLocalFolderConnected()) {
      await writeComboModulesToFolder(next);
    }
    writeLocalCustomModules(next);
    return saved;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const payload = {
    module_key: cleanKey,
    name: mod.name.trim() || mod.drugName.trim(),
    drug_name: mod.drugName.trim(),
    category: mod.category,
    config_json: {
      shortName: mod.shortName,
      description: mod.description,
      dose: mod.dose,
      duration: mod.duration,
      route: mod.route,
      dayLabel: mod.dayLabel,
      diluent: mod.diluent,
      insertPosition: mod.insertPosition,
      namePosition: mod.namePosition,
      filterRule: mod.filterRule,
      needsFlush: mod.needsFlush,
      premedAddition: mod.premedAddition,
      sideNotes: mod.sideNotes,
      oralBarLabel: mod.oralBarLabel,
      oralRestLabel: mod.oralRestLabel,
      oralInstruction: mod.oralInstruction,
      sideTable: mod.sideTable,
      extraSlideKeys: mod.extraSlideKeys,
      eligibilityHints: mod.eligibilityHints,
      exclusionHints: mod.exclusionHints,
    },
    is_active: true,
    updated_by: user?.id ?? null,
    updated_at: now,
  };

  if (isUpdate) {
    const { data, error } = await supabase
      .from('combination_drug_modules')
      .update(payload)
      .eq('id', mod.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseComboModule(data as SupabaseComboModuleRow);
  }

  const { data, error } = await supabase
    .from('combination_drug_modules')
    .insert({ ...payload, created_by: user?.id ?? null })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return mapSupabaseComboModule(data as SupabaseComboModuleRow);
}

export async function deleteCustomCombinationModule(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const list = isLocalFolderConnected()
      ? await readComboModulesFromFolder()
      : readLocalCustomModules();
    const next = list.filter((m) => m.id !== id);
    if (isLocalFolderConnected()) {
      await writeComboModulesToFolder(next);
    }
    writeLocalCustomModules(next);
    return;
  }
  const { error } = await supabase
    .from('combination_drug_modules')
    .delete()
    .eq('id', id);
  if (error) throw new Error(error.message);
}

/* ==================== Backup & Shared-Folder Bulk Sync Helpers ==================== */
export async function exportFullBackup(): Promise<number> {
  const records = await listRegimens();
  const policyBatches = await listPolicyBatches();
  const comboModules = await listCustomCombinationModules();

  const versions: Record<string, RegimenVersionRecord[]> = {};
  if (!isSupabaseConfigured || !supabase) {
    if (isLocalFolderConnected()) {
      for (const r of records) {
        const list = await readVersionsFromFolder(r.id);
        if (list.length > 0) versions[r.id] = list;
      }
    } else {
      Object.assign(versions, readLocalVersions());
    }
  }

  const bundle: FullBackupBundle = {
    schemaVersion: 'regimen-studio-backup-1.0',
    exportedAt: new Date().toISOString(),
    source: isSupabaseConfigured
      ? 'cloud'
      : isLocalFolderConnected()
      ? 'local-folder'
      : 'local-browser',
    records,
    versions,
    policyBatches,
    comboModules,
  };
  downloadFullBackupJson(bundle);
  return records.length;
}

export async function importBackupIntoLocal(
  bundle: FullBackupBundle,
  mode: 'replace' | 'merge' = 'replace'
): Promise<number> {
  const current = mode === 'merge' ? await listRegimens() : [];
  const byId = new Map<string, RegimenRecord>();
  for (const r of current) byId.set(r.id, r);
  for (const r of bundle.records) byId.set(r.id, r);
  const mergedRecords = Array.from(byId.values()).sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );

  const mergedVersions: Record<string, RegimenVersionRecord[]> =
    mode === 'merge'
      ? { ...readLocalVersions(), ...bundle.versions }
      : { ...bundle.versions };
  const mergedBatches =
    mode === 'merge'
      ? [...bundle.policyBatches, ...readLocalBatches()].slice(0, 30)
      : bundle.policyBatches;
  const mergedModules =
    mode === 'merge'
      ? [
          ...bundle.comboModules,
          ...readLocalCustomModules().filter(
            (m) => !bundle.comboModules.some((b) => b.id === m.id)
          ),
        ]
      : bundle.comboModules;

  writeLocalRecords(mergedRecords);
  writeLocalVersions(mergedVersions);
  writeLocalBatches(mergedBatches);
  writeLocalCustomModules(mergedModules);

  if (isLocalFolderConnected()) {
    await syncAllDataToConnectedFolder({
      records: mergedRecords,
      versions: mergedVersions,
      policyBatches: mergedBatches,
      comboModules: mergedModules,
    });
  }
  return mergedRecords.length;
}

export async function pushLocalCacheToConnectedFolder(): Promise<number> {
  const records = readLocalRecords();
  const versions = readLocalVersions();
  const policyBatches = readLocalBatches();
  const comboModules = readLocalCustomModules();
  return syncAllDataToConnectedFolder({
    records,
    versions,
    policyBatches,
    comboModules,
  });
}
