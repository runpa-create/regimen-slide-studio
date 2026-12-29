import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import type {
  DeckMetadata,
  DesignTheme,
  RegimenDeck,
  RegimenSlide,
  SlideKind,
} from './types/regimen';
import { createBlankSlide, SLIDE_TEMPLATES } from './types/regimen';
import { SAMPLE_DECK } from './data/sampleDeck';
import {
  HOSPITAL_RULES_SUMMARY,
  HOSPITAL_SLIDE_PRESETS,
  SAMPLE_DECK_LIBRARY,
} from './data/hospitalStandards';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  deleteRegimen,
  exportFullBackup,
  fetchUserProfile,
  importBackupIntoLocal,
  listRegimens,
  listRegimenVersions,
  pushLocalCacheToConnectedFolder,
  saveRegimen,
  STATUS_META,
  type RegimenCategory,
  type RegimenRecord,
  type RegimenStatus,
  type RegimenVersionRecord,
  type UserProfile,
} from './services/regimenRepository';
import {
  connectSharedFolder,
  disconnectSharedFolder,
  FolderConflictError,
  getLocalFolderState,
  inspectSavedFolderHandle,
  parseImportedBackupOrFolder,
  reconnectLastSharedFolder,
  type LocalFolderState,
} from './services/localFolderStorage';
import {
  getLogicalDimensions,
  SlideCanvas,
  type SlideFitMetrics,
} from './components/slides/SlideCanvas';
import { SlideEditorPanel } from './components/SlideEditorPanel';
import { DesignPanel } from './components/DesignPanel';
import { JsonSchemaPanel } from './components/JsonSchemaPanel';
import { AuthGate } from './components/AuthGate';
import { RegimenLibraryView } from './components/RegimenLibraryView';
import {
  SaveRegimenModal,
  VersionHistoryModal,
} from './components/SaveAndHistoryModals';
import { BulkPolicyModal } from './components/BulkPolicyModal';
import { LayoutAuditModal } from './components/LayoutAuditModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  CombinationWizardModal,
  type CombinationModalInitialTab,
} from './components/CombinationWizardModal';
import {
  exportDeckToPptx,
  getSlidePreviewLabel,
  validateDeckJson,
} from './utils/exportPptx';
import {
  downloadBlob,
  safeStorageGet,
  safeStorageSet,
  syncIe11SlideThemeStyle,
} from './utils/compat';
import {
  IconArrowDown,
  IconArrowUp,
  IconChevronLeft,
  IconChevronRight,
  IconCode,
  IconCopy,
  IconDownload,
  IconEdit,
  IconGrid,
  IconPalette,
  IconPlus,
  IconPrinter,
  IconTrash,
  IconUpload,
} from './components/Icons';

const STORAGE_KEY = 'regimen-slide-studio-deck-v2';

type InspectorTab = 'edit' | 'design' | 'json';
type AppView = 'studio' | 'library';

function loadInitialDeck(): RegimenDeck {
  try {
    const saved = safeStorageGet(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.slides) && parsed.slides.length > 0) {
        return {
          ...SAMPLE_DECK,
          ...parsed,
          theme: { ...SAMPLE_DECK.theme, ...(parsed.theme ?? {}) },
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return structuredClone(SAMPLE_DECK);
}

export default function App() {
  // Supabase Auth state (only enforced when VITE_SUPABASE_URL & KEY are configured)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // View & Regimen Library state
  const [view, setView] = useState<AppView>('studio');
  const [records, setRecords] = useState<RegimenRecord[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<RegimenCategory>('消化器');
  const [activeStatus, setActiveStatus] = useState<RegimenStatus>('draft');
  const [activeVersion, setActiveVersion] = useState<number>(1);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Slide Editor state
  const [deck, setDeck] = useState<RegimenDeck>(loadInitialDeck);
  const [activeIndex, setActiveIndex] = useState(0);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('edit');
  const [showGuides, setShowGuides] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showLayoutAudit, setShowLayoutAudit] = useState(false);
  const [slideFitMetrics, setSlideFitMetrics] = useState<SlideFitMetrics>({
    scale: 1,
    rawOverflowPx: 0,
    autoFitted: false,
  });
  const [bulkFamilyParent, setBulkFamilyParent] = useState<RegimenRecord | null>(null);
  const [comboModal, setComboModal] = useState<{
    open: boolean;
    baseRecord: RegimenRecord | null;
    initialTab: CombinationModalInitialTab;
  }>({ open: false, baseRecord: null, initialTab: 'wizard' });
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Version History Modal state
  const [historyTarget, setHistoryTarget] = useState<RegimenRecord | null>(null);
  const [historyVersions, setHistoryVersions] = useState<RegimenVersionRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Local Shared Folder state (File System Access API — offline hospital mode)
  const [folderState, setFolderState] = useState<LocalFolderState>(() =>
    getLocalFolderState()
  );
  const [folderBusy, setFolderBusy] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const [stageScale, setStageScale] = useState(0.8);

  const safeIndex = Math.min(activeIndex, Math.max(deck.slides.length - 1, 0));
  const activeSlide = deck.slides[safeIndex];
  const logical = getLogicalDimensions(deck.theme.aspectRatio);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }, []);

  const handleFitMetrics = useCallback((next: SlideFitMetrics) => {
    setSlideFitMetrics((prev) =>
      prev.scale === next.scale &&
      prev.rawOverflowPx === next.rawOverflowPx &&
      prev.autoFitted === next.autoFitted
        ? prev
        : next
    );
  }, []);

  // Initialize Supabase Auth listener
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        const p = await fetchUserProfile(data.session.user.id);
        if (mounted) setProfile(p);
      }
      setAuthReady(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        if (nextSession?.user) {
          const p = await fetchUserProfile(nextSession.user.id);
          if (mounted) setProfile(p);
        } else {
          setProfile(null);
        }
      }
    );

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Load regimen library
  const refreshLibrary = useCallback(async () => {
    if (isSupabaseConfigured && !session) return;
    setLibraryLoading(true);
    try {
      const list = await listRegimens();
      setRecords(list);
      // Link active deck to first local record if none linked yet
      if (!activeRecordId && list.length > 0 && !isSupabaseConfigured) {
        const first = list[0];
        setActiveRecordId(first.id);
        setActiveCategory(first.category);
        setActiveStatus(first.status);
        setActiveVersion(first.version);
      }
    } catch (err) {
      showToast(
        `一覧取得エラー: ${err instanceof Error ? err.message : '不明なエラー'}`
      );
    } finally {
      setLibraryLoading(false);
    }
  }, [session, activeRecordId, showToast]);

  useEffect(() => {
    if (authReady && (!isSupabaseConfigured || session)) {
      refreshLibrary();
    }
  }, [authReady, session, refreshLibrary]);

  // Check if a previously connected shared folder handle exists in IndexedDB (local mode)
  useEffect(() => {
    if (isSupabaseConfigured) return;
    inspectSavedFolderHandle().then(() => {
      setFolderState(getLocalFolderState());
    });
  }, []);

  // Persist working draft to localStorage (with IE11 file:// fallback)
  useEffect(() => {
    try {
      safeStorageSet(STORAGE_KEY, JSON.stringify(deck));
    } catch {
      // Ignore quota errors
    }
  }, [deck]);

  // Keep dynamic slide theme colors/sizes synced on browsers without CSS variables (IE11)
  useEffect(() => {
    syncIe11SlideThemeStyle(deck.theme);
  }, [deck.theme]);

  // Auto-scale stage canvas cleanly (with window resize fallback for IE11)
  useEffect(() => {
    const el = stageRef.current;
    if (!el || view !== 'studio') return;
    const updateScale = () => {
      const padX = 48;
      const padY = 64;
      const availW = Math.max(240, el.clientWidth - padX);
      const availH = Math.max(200, el.clientHeight - padY);
      const scale = Math.min(availW / logical.width, availH / logical.height, 1.05);
      setStageScale(Math.max(0.25, scale));
    };
    updateScale();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateScale);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [logical.width, logical.height, view]);

  // Keyboard shortcuts (Arrow navigation + Ctrl+S save)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setShowSaveModal(true);
        return;
      }
      if (view !== 'studio') return;
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isEditing) return;

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(deck.slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deck.slides.length, view]);

  const mutateDeck = (updater: (prev: RegimenDeck) => RegimenDeck) => {
    setDeck(updater);
    setHasUnsavedChanges(true);
  };

  const handleUpdateSlide = (updated: RegimenSlide) => {
    mutateDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) => (i === safeIndex ? updated : s)),
    }));
  };

  const handleUpdateTheme = (theme: DesignTheme) => {
    mutateDeck((prev) => ({ ...prev, theme }));
  };

  const handleUpdateMetadata = (metadata: DeckMetadata) => {
    mutateDeck((prev) => ({ ...prev, metadata }));
  };

  const handleAddSlide = (kind: SlideKind) => {
    const nextSlide = createBlankSlide(kind);
    const insertAt = safeIndex + 1;
    mutateDeck((prev) => {
      const slides = [...prev.slides];
      slides.splice(insertAt, 0, nextSlide);
      return { ...prev, slides };
    });
    setActiveIndex(insertAt);
    setShowAddModal(false);
    showToast('スライドを追加しました');
  };

  const handleAddCustomSlide = (nextSlide: RegimenSlide, label: string) => {
    const insertAt = safeIndex + 1;
    mutateDeck((prev) => {
      const slides = [...prev.slides];
      slides.splice(insertAt, 0, nextSlide);
      return { ...prev, slides };
    });
    setActiveIndex(insertAt);
    setShowAddModal(false);
    showToast(`「${label}」を追加しました`);
  };

  const handleDuplicateSlide = (idx: number) => {
    const copy: RegimenSlide = {
      ...structuredClone(deck.slides[idx]),
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    mutateDeck((prev) => {
      const slides = [...prev.slides];
      slides.splice(idx + 1, 0, copy);
      return { ...prev, slides };
    });
    setActiveIndex(idx + 1);
    showToast('スライドを複製しました');
  };

  const handleDuplicateForNextCourse = () => {
    const current = deck.slides[safeIndex];
    const currentBadge = current.courseBadge ?? '';
    const updatedCurrentBadge = currentBadge || '1コース目';
    const nextBadge =
      updatedCurrentBadge === '1コース目'
        ? '2コース目以降'
        : updatedCurrentBadge === '2コース目'
        ? '3コース目以降'
        : '次コース以降';

    const copy: RegimenSlide = {
      ...structuredClone(current),
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      courseBadge: nextBadge,
    };

    mutateDeck((prev) => {
      const slides = prev.slides.map((s, i) =>
        i === safeIndex ? { ...s, courseBadge: updatedCurrentBadge } : s
      );
      slides.splice(safeIndex + 1, 0, copy);
      return { ...prev, slides };
    });
    setActiveIndex(safeIndex + 1);
    showToast(`「${nextBadge}」用スライドを作成しました`);
  };

  const handleDeleteSlide = (idx: number) => {
    if (deck.slides.length <= 1) return;
    mutateDeck((prev) => ({
      ...prev,
      slides: prev.slides.filter((_, i) => i !== idx),
    }));
    setActiveIndex((cur) => Math.max(0, Math.min(cur, deck.slides.length - 2)));
  };

  const handleMoveSlide = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= deck.slides.length) return;
    mutateDeck((prev) => {
      const slides = [...prev.slides];
      const [item] = slides.splice(idx, 1);
      slides.splice(target, 0, item);
      return { ...prev, slides };
    });
    setActiveIndex(target);
  };

  // Regimen Manager actions
  const handleOpenRecord = (rec: RegimenRecord) => {
    setDeck(structuredClone(rec.deck));
    setActiveRecordId(rec.id);
    setActiveCategory(rec.category);
    setActiveStatus(rec.status);
    setActiveVersion(rec.version);
    setHasUnsavedChanges(false);
    setActiveIndex(0);
    setView('studio');
    showToast(`No.${rec.protocolNumber} ${rec.regimenName} を開きました`);
  };

  const handleCreateFromTemplate = (templateId: string) => {
    const entry = SAMPLE_DECK_LIBRARY.find((s) => s.id === templateId);
    if (!entry) return;
    const nextDeck = entry.build();
    setDeck(nextDeck);
    setActiveRecordId(null);
    setActiveStatus('draft');
    setActiveVersion(0);
    setHasUnsavedChanges(true);
    setActiveIndex(0);
    setView('studio');
    showToast(`新規作成：「${entry.label}」をベースに編集開始`);
  };

  const handleSaveRecord = async (opts: {
    category: RegimenCategory;
    status: RegimenStatus;
    changeNote: string;
  }) => {
    setSaving(true);
    try {
      let saved: RegimenRecord;
      try {
        saved = await saveRegimen({
          id: activeRecordId ?? undefined,
          deck,
          category: opts.category,
          status: opts.status,
          changeNote: opts.changeNote,
          currentVersion: activeRecordId ? activeVersion : 0,
        });
      } catch (innerErr) {
        if (innerErr instanceof FolderConflictError) {
          const force = window.confirm(
            `${innerErr.message}\n\n[OK] 現在の内容で共有フォルダへ上書き保存する\n[キャンセル] 保存を中止し、共有フォルダから最新版を再読込する`
          );
          if (!force) {
            setShowSaveModal(false);
            await refreshLibrary();
            setFolderState(getLocalFolderState());
            showToast('保存を中止し、共有フォルダから最新版を再読込しました');
            return;
          }
          saved = await saveRegimen({
            id: activeRecordId ?? undefined,
            deck,
            category: opts.category,
            status: opts.status,
            changeNote: opts.changeNote,
            currentVersion: innerErr.diskVersion,
            forceOverwrite: true,
          });
        } else {
          throw innerErr;
        }
      }
      setActiveRecordId(saved.id);
      setActiveCategory(saved.category);
      setActiveStatus(saved.status);
      setActiveVersion(saved.version);
      setHasUnsavedChanges(false);
      setShowSaveModal(false);
      await refreshLibrary();
      setFolderState(getLocalFolderState());
      showToast(
        isSupabaseConfigured
          ? `Supabase へ保存しました（v${saved.version}）`
          : folderState.connected
          ? `共有フォルダ「${folderState.folderName}」へ保存しました（v${saved.version}）`
          : `レジメン一覧へ保存しました（v${saved.version}）`
      );
    } catch (err) {
      showToast(
        `保存エラー: ${err instanceof Error ? err.message : '権限または接続を確認してください'}`
      );
    } finally {
      setSaving(false);
    }
  };

  // Shared Folder & Backup handlers (Option 1: Offline Hospital Shared Folder)
  const handleConnectFolder = async () => {
    setFolderBusy(true);
    try {
      const res = await connectSharedFolder();
      setFolderState(getLocalFolderState());
      if (res.regimenCount === 0 && records.length > 0) {
        const shouldInit = window.confirm(
          `選択したフォルダ「${res.folderName}」にはまだレジメンJSONがありません。\n現在アプリに表示されている ${records.length} 件をこの共有フォルダへ初期書き出ししますか？`
        );
        if (shouldInit) {
          const pushed = await pushLocalCacheToConnectedFolder();
          setFolderState(getLocalFolderState());
          await refreshLibrary();
          showToast(`共有フォルダ「${res.folderName}」へ ${pushed} 件を書き出して接続しました`);
          return;
        }
      }
      await refreshLibrary();
      showToast(
        `共有フォルダ「${res.folderName}」に接続しました（${res.regimenCount}件読込）`
      );
    } catch (err) {
      if (
        err &&
        typeof err === 'object' &&
        (err as { name?: string }).name === 'AbortError'
      ) {
        return;
      }
      showToast(
        `フォルダ接続エラー: ${err instanceof Error ? err.message : '失敗'}`
      );
    } finally {
      setFolderBusy(false);
    }
  };

  const handleReconnectFolder = async () => {
    setFolderBusy(true);
    try {
      const res = await reconnectLastSharedFolder();
      setFolderState(getLocalFolderState());
      await refreshLibrary();
      showToast(
        `前回の共有フォルダ「${res.folderName}」に再接続しました（${res.regimenCount}件）`
      );
    } catch (err) {
      if (
        err &&
        typeof err === 'object' &&
        (err as { name?: string }).name === 'AbortError'
      ) {
        return;
      }
      showToast(
        `再接続エラー: ${err instanceof Error ? err.message : 'フォルダを選び直してください'}`
      );
    } finally {
      setFolderBusy(false);
    }
  };

  const handleDisconnectFolder = () => {
    disconnectSharedFolder();
    setFolderState(getLocalFolderState());
    showToast('共有フォルダの接続を解除しました（ブラウザ内キャッシュで継続）');
  };

  const handlePushAllToFolder = async () => {
    setFolderBusy(true);
    try {
      const count = await pushLocalCacheToConnectedFolder();
      setFolderState(getLocalFolderState());
      await refreshLibrary();
      showToast(`現在の一覧 ${count} 件を共有フォルダへ一括書き出ししました`);
    } catch (err) {
      showToast(
        `一括書き出しエラー: ${err instanceof Error ? err.message : '失敗'}`
      );
    } finally {
      setFolderBusy(false);
    }
  };

  const handleExportFullBackup = async () => {
    setFolderBusy(true);
    try {
      const count = await exportFullBackup();
      showToast(`全 ${count} 件のバックアップJSONをダウンロードしました`);
    } catch (err) {
      showToast(
        `バックアップ出力エラー: ${err instanceof Error ? err.message : '失敗'}`
      );
    } finally {
      setFolderBusy(false);
    }
  };

  const handleImportBackupFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFolderBusy(true);
    try {
      const bundle = await parseImportedBackupOrFolder(files);
      const mode: 'replace' | 'merge' =
        records.length > 0 &&
        window.confirm(
          `${bundle.records.length} 件のレジメンを読み込みます。\n\n[OK] 既存一覧にマージ（追加・更新）する\n[キャンセル] 読み込んだデータで一覧を置き換える`
        )
          ? 'merge'
          : 'replace';
      const total = await importBackupIntoLocal(bundle, mode);
      setFolderState(getLocalFolderState());
      await refreshLibrary();
      showToast(
        folderState.connected
          ? `${bundle.records.length} 件を取り込み、共有フォルダへ同期しました（合計 ${total} 件）`
          : `${bundle.records.length} 件をローカル一覧へ取り込みました（合計 ${total} 件）`
      );
    } catch (err) {
      showToast(
        `読込エラー: ${err instanceof Error ? err.message : 'JSON形式を確認してください'}`
      );
    } finally {
      setFolderBusy(false);
    }
  };

  const handleDuplicateRecord = async (rec: RegimenRecord) => {
    try {
      const copyDeck = structuredClone(rec.deck);
      copyDeck.metadata.regimenName = `${rec.regimenName}（コピー）`;
      const saved = await saveRegimen({
        deck: copyDeck,
        category: rec.category,
        status: 'draft',
        changeNote: `No.${rec.protocolNumber} より複製`,
        currentVersion: 0,
      });
      await refreshLibrary();
      showToast(`「${saved.regimenName}」を複製しました`);
    } catch (err) {
      showToast(`複製エラー: ${err instanceof Error ? err.message : '失敗'}`);
    }
  };

  const handleDeleteRecord = async (rec: RegimenRecord) => {
    const ok = window.confirm(
      `「No.${rec.protocolNumber} ${rec.regimenName}」を削除しますか？\n（この操作は元に戻せません）`
    );
    if (!ok) return;
    try {
      await deleteRegimen(rec.id);
      if (activeRecordId === rec.id) {
        setActiveRecordId(null);
      }
      await refreshLibrary();
      showToast('レジメンを削除しました');
    } catch (err) {
      showToast(`削除エラー: ${err instanceof Error ? err.message : '失敗'}`);
    }
  };

  const handleOpenHistory = async (rec: RegimenRecord) => {
    setHistoryTarget(rec);
    setHistoryLoading(true);
    try {
      const list = await listRegimenVersions(rec.id);
      setHistoryVersions(list);
    } catch (err) {
      showToast(`履歴取得エラー: ${err instanceof Error ? err.message : '失敗'}`);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleRestoreVersion = (ver: RegimenVersionRecord) => {
    setDeck(structuredClone(ver.deck));
    if (historyTarget) {
      setActiveRecordId(historyTarget.id);
      setActiveCategory(historyTarget.category);
      setActiveStatus(historyTarget.status);
      setActiveVersion(historyTarget.version);
    }
    setHasUnsavedChanges(true);
    setHistoryTarget(null);
    setActiveIndex(0);
    setView('studio');
    showToast(`v${ver.version} の内容をエディタへ復元しました（「保存」で確定）`);
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  };

  const handleExportPptx = async () => {
    setExporting(true);
    try {
      await exportDeckToPptx(deck);
      showToast('PowerPoint (.pptx) をダウンロードしました');
    } catch (err) {
      showToast(
        `書き出しエラー: ${err instanceof Error ? err.message : '不明なエラー'}`
      );
    } finally {
      setExporting(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(deck, null, 2)], {
      type: 'application/json',
    });
    downloadBlob(
      blob,
      `protocol_${deck.metadata.protocolNumber || 'deck'}.json`
    );
    showToast('JSONファイルを保存しました');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = validateDeckJson(JSON.parse(String(reader.result ?? '')));
        setDeck({
          ...deck,
          ...parsed,
          theme: { ...deck.theme, ...(parsed.theme ?? {}) },
        });
        setHasUnsavedChanges(true);
        setActiveIndex(0);
        setView('studio');
        showToast(`${parsed.slides.length}枚のスライドをJSONから読み込みました`);
      } catch (err) {
        showToast(
          `JSON読込エラー: ${err instanceof Error ? err.message : '形式不正'}`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Gate cloud deployment behind Supabase Auth
  if (!authReady) {
    return (
      <div className="auth-shell">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          認証状態を確認しています...
        </div>
      </div>
    );
  }

  if (isSupabaseConfigured && !session) {
    return <AuthGate onAuthenticated={refreshLibrary} />;
  }

  const thumbScale = deck.theme.aspectRatio === '16:9' ? 0.145 : 0.19;
  const activeStatusMeta = STATUS_META[activeStatus];

  return (
    <div className="studio-shell">
      {/* Top Header Toolbar */}
      <header className="studio-topbar">
        <div className="topbar-left">
          <div className="brand-badge">Rx</div>
          <div className="brand-text">
            <div className="brand-title-row">
              <span className="brand-title">Regimen Slide Studio</span>
              <span
                className={`env-pill ${
                  isSupabaseConfigured
                    ? 'env-cloud'
                    : folderState.connected
                    ? 'env-folder'
                    : 'env-local'
                }`}
                onClick={() => {
                  if (!isSupabaseConfigured) {
                    setView('library');
                  }
                }}
                style={!isSupabaseConfigured ? { cursor: 'pointer' } : undefined}
                title={
                  isSupabaseConfigured
                    ? `Supabase接続中 (${profile?.email ?? session?.user.email ?? ''})`
                    : folderState.connected
                    ? `院内共有フォルダ接続中: ${folderState.folderName}（クリックで管理画面へ）`
                    : 'クリックして院内共有フォルダを接続（完全オフライン保存）'
                }
              >
                {isSupabaseConfigured
                  ? `Cloud · ${profile?.role ?? 'user'}`
                  : folderState.connected
                  ? `共有フォルダ: ${folderState.folderName}`
                  : 'ローカル（フォルダ未接続）'}
              </span>
            </div>
            <div className="brand-sub">
              {deck.theme.headerPrefix}
              {deck.metadata.protocolNumber} — {deck.metadata.regimenName}（
              {deck.slides.length}枚）
            </div>
          </div>
        </div>

        <div className="topbar-center">
          <button
            type="button"
            className={`btn btn-secondary ${view === 'library' ? 'btn-active-nav' : ''}`}
            onClick={() => setView((v) => (v === 'library' ? 'studio' : 'library'))}
          >
            <span>{view === 'library' ? '← エディタへ' : `レジメン管理 (${records.length})`}</span>
          </button>

          {view === 'studio' && (
            <>
              <div className="ratio-pill">
                <button
                  type="button"
                  className={deck.theme.aspectRatio === '4:3' ? 'active' : ''}
                  onClick={() =>
                    handleUpdateTheme({ ...deck.theme, aspectRatio: '4:3' })
                  }
                >
                  4:3
                </button>
                <button
                  type="button"
                  className={deck.theme.aspectRatio === '16:9' ? 'active' : ''}
                  onClick={() =>
                    handleUpdateTheme({ ...deck.theme, aspectRatio: '16:9' })
                  }
                >
                  16:9
                </button>
              </div>
              <button
                type="button"
                className={`btn btn-ghost ${showGuides ? 'active' : ''}`}
                onClick={() => setShowGuides((v) => !v)}
                title="余白ガイドを表示"
              >
                <IconGrid size={15} />
                <span>ガイド</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setShowRulesModal(true)}
            title="全65プロトコールから体系化した院内規定を表示"
          >
            <span>院内規定</span>
          </button>
        </div>

        <div className="topbar-right">
          {view === 'studio' && (
            <>
              <button
                type="button"
                className={`btn ${hasUnsavedChanges ? 'btn-save-dirty' : 'btn-secondary'}`}
                onClick={() => setShowSaveModal(true)}
                title="レジメンを保存（Ctrl+S）"
              >
                <span>
                  {isSupabaseConfigured ? 'クラウド保存' : '保存'}
                  {hasUnsavedChanges ? ' *' : ''}
                </span>
              </button>
              <label className="btn btn-secondary" title="共通JSONを読み込む">
                <IconUpload size={14} />
                <span>JSON読込</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={handleImportJson}
                />
              </label>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleExportJson}
                title="JSONファイルを書き出し"
              >
                <IconCode size={14} />
                <span>JSON保存</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => window.print()}
                title="ブラウザ印刷からPDF保存"
              >
                <IconPrinter size={14} />
                <span>PDF</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleExportPptx}
                disabled={exporting}
              >
                <IconDownload size={14} />
                <span>{exporting ? '生成中...' : 'PPTX出力'}</span>
              </button>
            </>
          )}
          {isSupabaseConfigured && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleSignOut}
              title="ログアウト"
            >
              ログアウト
            </button>
          )}
        </div>
      </header>

      {/* Main Content: Regimen Manager Dashboard OR Slide Studio */}
      {view === 'library' ? (
        <RegimenLibraryView
          records={records}
          activeRecordId={activeRecordId}
          loading={libraryLoading}
          isCloud={isSupabaseConfigured}
          profile={profile}
          onOpenRecord={handleOpenRecord}
          onCreateFromTemplate={handleCreateFromTemplate}
          onDuplicateRecord={handleDuplicateRecord}
          onDeleteRecord={handleDeleteRecord}
          onOpenHistory={handleOpenHistory}
          onOpenBulkPolicy={(familyParent = null) => {
            setBulkFamilyParent(familyParent ?? null);
            setShowBulkModal(true);
          }}
          onOpenLayoutAudit={() => setShowLayoutAudit(true)}
          onOpenCombinationWizard={(baseRec, initialTab = 'wizard') => {
            setComboModal({ open: true, baseRecord: baseRec, initialTab });
          }}
          onRefresh={refreshLibrary}
          folderState={folderState}
          folderBusy={folderBusy}
          onConnectFolder={handleConnectFolder}
          onReconnectFolder={handleReconnectFolder}
          onDisconnectFolder={handleDisconnectFolder}
          onPushAllToFolder={handlePushAllToFolder}
          onExportFullBackup={handleExportFullBackup}
          onImportBackupFiles={handleImportBackupFiles}
        />
      ) : (
        <div className="studio-workspace">
          {/* Left Sidebar: Slide Rail */}
          <aside className="slide-rail">
            <div className="rail-header">
              <span className="rail-title">スライド ({deck.slides.length})</span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowAddModal(true)}
              >
                <IconPlus size={14} />
                <span>追加</span>
              </button>
            </div>

            <div className="rail-list">
              {deck.slides.map((s, idx) => (
                <div
                  key={s.id}
                  className={`thumb-card ${idx === safeIndex ? 'active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                >
                  <div className="thumb-meta">
                    <span className="thumb-index">{idx + 1}</span>
                    <span
                      className="thumb-label"
                      title={getSlidePreviewLabel(s)}
                    >
                      {getSlidePreviewLabel(s)}
                    </span>
                  </div>

                  <div
                    className="thumb-preview-box"
                    style={{
                      width: `${Math.round(logical.width * thumbScale)}px`,
                      height: `${Math.round(logical.height * thumbScale)}px`,
                    }}
                  >
                    <div
                      className="thumb-scale-inner"
                      style={{
                        transform: `scale(${thumbScale})`,
                        width: `${logical.width}px`,
                        height: `${logical.height}px`,
                      }}
                    >
                      <SlideCanvas
                        slide={s}
                        metadata={deck.metadata}
                        theme={deck.theme}
                        slideIndex={idx}
                        totalSlides={deck.slides.length}
                      />
                    </div>
                  </div>

                  <div
                    className="thumb-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="icon-btn"
                      title="上へ"
                      disabled={idx === 0}
                      onClick={() => handleMoveSlide(idx, -1)}
                    >
                      <IconArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="下へ"
                      disabled={idx === deck.slides.length - 1}
                      onClick={() => handleMoveSlide(idx, 1)}
                    >
                      <IconArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="複製"
                      onClick={() => handleDuplicateSlide(idx)}
                    >
                      <IconCopy size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="削除"
                      disabled={deck.slides.length <= 1}
                      onClick={() => handleDeleteSlide(idx)}
                    >
                      <IconTrash size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* Center Stage: Live Slide Preview */}
          <main className="stage-area" ref={stageRef}>
            <div
              className="stage-frame-shell"
              style={{
                width: `${Math.round(logical.width * stageScale)}px`,
                height: `${Math.round(logical.height * stageScale)}px`,
              }}
            >
              <div
                className="stage-scale-inner"
                style={{
                  transform: `scale(${stageScale})`,
                  width: `${logical.width}px`,
                  height: `${logical.height}px`,
                }}
              >
                <SlideCanvas
                  slide={activeSlide}
                  metadata={deck.metadata}
                  theme={deck.theme}
                  slideIndex={safeIndex}
                  totalSlides={deck.slides.length}
                  showGuides={showGuides}
                  onFitMetrics={handleFitMetrics}
                />
              </div>
            </div>

            <div className="stage-footer">
              <button
                type="button"
                className="icon-btn"
                disabled={safeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              >
                <IconChevronLeft size={16} />
              </button>
              <span className="stage-counter">
                スライド <strong>{safeIndex + 1}</strong> / {deck.slides.length}
              </span>
              <button
                type="button"
                className="icon-btn"
                disabled={safeIndex === deck.slides.length - 1}
                onClick={() =>
                  setActiveIndex((i) => Math.min(deck.slides.length - 1, i + 1))
                }
              >
                <IconChevronRight size={16} />
              </button>
              <span className="stage-dim-tag">
                {deck.theme.aspectRatio} · v{activeVersion}
              </span>
              {slideFitMetrics.autoFitted ? (
                <span
                  className="stage-fit-pill fitted"
                  title={`元サイズで +${slideFitMetrics.rawOverflowPx}px 超過していたため ${Math.round(
                    slideFitMetrics.scale * 100
                  )}% に自動収容しています`}
                >
                  自動フィット {Math.round(slideFitMetrics.scale * 100)}%
                </span>
              ) : typeof activeSlide.fontScale === 'number' ? (
                <span className="stage-fit-pill manual">
                  倍率 {Math.round(activeSlide.fontScale * 100)}%
                </span>
              ) : null}
              <span
                className="status-badge"
                style={{
                  color: activeStatusMeta.color,
                  backgroundColor: activeStatusMeta.bg,
                }}
              >
                {activeStatusMeta.label}
              </span>
            </div>
          </main>

          {/* Right Inspector Panel */}
          <aside className="inspector-pane">
            <div className="inspector-tabs">
              <button
                type="button"
                className={inspectorTab === 'edit' ? 'active' : ''}
                onClick={() => setInspectorTab('edit')}
              >
                <IconEdit size={14} />
                <span>内容編集</span>
              </button>
              <button
                type="button"
                className={inspectorTab === 'design' ? 'active' : ''}
                onClick={() => setInspectorTab('design')}
              >
                <IconPalette size={14} />
                <span>デザイン</span>
              </button>
              <button
                type="button"
                className={inspectorTab === 'json' ? 'active' : ''}
                onClick={() => setInspectorTab('json')}
              >
                <IconCode size={14} />
                <span>JSON / AI連携</span>
              </button>
            </div>

            <ErrorBoundary key={inspectorTab} label="右パネル">
              {inspectorTab === 'edit' && (
                <SlideEditorPanel
                  slide={activeSlide}
                  onChange={handleUpdateSlide}
                  onDuplicateForNextCourse={handleDuplicateForNextCourse}
                />
              )}
              {inspectorTab === 'design' && (
                <DesignPanel
                  metadata={deck.metadata}
                  theme={deck.theme}
                  onChangeMetadata={handleUpdateMetadata}
                  onChangeTheme={handleUpdateTheme}
                />
              )}
              {inspectorTab === 'json' && (
                <JsonSchemaPanel
                  deck={deck}
                  activeSlide={activeSlide}
                  onApplySlide={(updated) => {
                    handleUpdateSlide(updated);
                    showToast('スライドJSONを反映しました');
                  }}
                  onApplyDeck={(nextDeck) => {
                    setDeck(nextDeck);
                    setHasUnsavedChanges(true);
                    setActiveIndex(0);
                    showToast('デッキJSON全体を反映しました');
                  }}
                />
              )}
            </ErrorBoundary>
          </aside>
        </div>
      )}

      {/* Add Slide Template Picker Modal */}
      {showAddModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowAddModal(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>スライドテンプレートを追加</h2>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowAddModal(false)}
              >
                閉じる
              </button>
            </div>
            <div className="modal-section-label">
              院内定型スライド（103件実績ベース・ワンクリック追加）
            </div>
            <div className="template-grid" style={{ marginBottom: 16 }}>
              {HOSPITAL_SLIDE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="template-option template-option-hospital"
                  onClick={() =>
                    handleAddCustomSlide(preset.create(), preset.label)
                  }
                >
                  <div className="template-option-top">
                    <span className="template-option-title">{preset.label}</span>
                    <span className="template-option-ref">院内定型</span>
                  </div>
                  <p className="template-option-desc">{preset.desc}</p>
                </button>
              ))}
            </div>

            <div className="modal-section-label">基本テンプレート（9種）</div>
            <div className="template-grid">
              {SLIDE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.kind}
                  type="button"
                  className="template-option"
                  onClick={() => handleAddSlide(tpl.kind)}
                >
                  <div className="template-option-top">
                    <span className="template-option-title">{tpl.label}</span>
                    <span className="template-option-ref">{tpl.sampleRef}</span>
                  </div>
                  <p className="template-option-desc">{tpl.shortDesc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Save Regimen Modal */}
      {showSaveModal && (
        <SaveRegimenModal
          protocolNumber={deck.metadata.protocolNumber}
          regimenName={deck.metadata.regimenName}
          initialCategory={activeCategory}
          initialStatus={activeStatus}
          currentVersion={activeRecordId ? activeVersion : 0}
          isCloud={isSupabaseConfigured}
          userRole={profile?.role ?? 'admin'}
          saving={saving}
          onClose={() => setShowSaveModal(false)}
          onConfirm={handleSaveRecord}
        />
      )}

      {/* Version History Modal */}
      {historyTarget && (
        <VersionHistoryModal
          title={`No.${historyTarget.protocolNumber} ${historyTarget.regimenName}`}
          versions={historyVersions}
          loading={historyLoading}
          onClose={() => setHistoryTarget(null)}
          onRestore={handleRestoreVersion}
        />
      )}

      {/* Hospital Protocol Rules Quick Reference Modal */}
      {showRulesModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            className="modal-card modal-card-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>院内抗がん剤プロトコール作成規定（既存103件解析ベース）</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setShowRulesModal(false);
                    setShowBulkModal(true);
                  }}
                >
                  全レジメン一括改訂を開く
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowRulesModal(false)}
                >
                  閉じる
                </button>
              </div>
            </div>
            <div className="rules-list">
              {HOSPITAL_RULES_SUMMARY.map((sec, idx) => (
                <div key={idx} className="rules-section">
                  <h3>{sec.category}</h3>
                  <ul>
                    {sec.items.map((item, ii) => (
                      <li key={ii}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Hospital Policy Revision Modal */}
      {showBulkModal && (
        <BulkPolicyModal
          records={records}
          currentTheme={deck.theme}
          isCloud={isSupabaseConfigured}
          userRole={profile?.role ?? 'admin'}
          initialFamilyParent={bulkFamilyParent}
          onClose={() => {
            setShowBulkModal(false);
            setBulkFamilyParent(null);
          }}
          onCompleted={async (msg) => {
            const list = await listRegimens();
            setRecords(list);
            if (activeRecordId) {
              const updatedActive = list.find((r) => r.id === activeRecordId);
              if (updatedActive) {
                setDeck(structuredClone(updatedActive.deck));
                setActiveVersion(updatedActive.version);
                setHasUnsavedChanges(false);
              }
            }
            showToast(msg);
          }}
        />
      )}

      {/* Layout Overflow Audit & Batch Optimization Modal */}
      {showLayoutAudit && (
        <LayoutAuditModal
          records={records}
          canEdit={
            !isSupabaseConfigured ||
            profile?.role === 'admin' ||
            profile?.role === 'editor'
          }
          onClose={() => setShowLayoutAudit(false)}
          onJumpToSlide={(rec, slideIndex) => {
            setDeck(structuredClone(rec.deck));
            setActiveRecordId(rec.id);
            setActiveCategory(rec.category);
            setActiveStatus(rec.status);
            setActiveVersion(rec.version);
            setHasUnsavedChanges(false);
            setActiveIndex(
              Math.max(0, Math.min(slideIndex, rec.deck.slides.length - 1))
            );
            setShowLayoutAudit(false);
            setView('studio');
            showToast(
              `No.${rec.protocolNumber} ${rec.regimenName}（スライド ${slideIndex + 1}）を開きました`
            );
          }}
          onBatchOptimize={async (updates) => {
            let savedRegs = 0;
            let savedSlides = 0;
            for (const u of updates) {
              await saveRegimen({
                id: u.record.id,
                deck: u.nextDeck,
                category: u.record.category,
                status: u.record.status,
                changeNote:
                  u.changeNote ??
                  `[レイアウト自動最適化] ${u.changedSlides}スライドにcompact/dense・推奨倍率を適用`,
                currentVersion: u.record.version,
                forceOverwrite: true,
              });
              savedRegs += 1;
              savedSlides += u.changedSlides;
            }
            const list = await listRegimens();
            setRecords(list);
            if (activeRecordId) {
              const updatedActive = list.find((r) => r.id === activeRecordId);
              if (updatedActive) {
                setDeck(structuredClone(updatedActive.deck));
                setActiveVersion(updatedActive.version);
                setHasUnsavedChanges(false);
              }
            }
            showToast(
              `${savedRegs} レジメン（${savedSlides} スライド）のレイアウト最適化を保存しました`
            );
          }}
        />
      )}

      {/* Combination Therapy Builder Modal (Phase 1-3) */}
      {comboModal.open && (
        <CombinationWizardModal
          records={records}
          initialBaseRecord={comboModal.baseRecord}
          initialTab={comboModal.initialTab}
          isCloud={isSupabaseConfigured}
          userRole={profile?.role ?? 'admin'}
          onClose={() => setComboModal((s) => ({ ...s, open: false }))}
          onCreated={async (created, msg) => {
            const list = await listRegimens();
            setRecords(list);
            setActiveRecordId(created.id);
            setActiveCategory(created.category);
            setActiveStatus(created.status);
            setActiveVersion(created.version);
            setDeck(structuredClone(created.deck));
            setActiveIndex(0);
            setHasUnsavedChanges(false);
            setView('studio');
            showToast(msg);
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && <div className="toast-banner">{toast}</div>}

      {/* Print-Only Full Deck View */}
      <div className="print-deck">
        {deck.slides.map((s, idx) => (
          <div key={s.id} className="print-slide-page">
            <SlideCanvas
              slide={s}
              metadata={deck.metadata}
              theme={deck.theme}
              slideIndex={idx}
              totalSlides={deck.slides.length}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
