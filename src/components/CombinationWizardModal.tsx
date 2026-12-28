import React, { useEffect, useMemo, useState } from 'react';
import type { RegimenDeck } from '../types/regimen';
import {
  deleteCustomCombinationModule,
  listCustomCombinationModules,
  REGIMEN_CATEGORIES,
  saveCustomCombinationModule,
  saveRegimen,
  type RegimenCategory,
  type RegimenRecord,
  type UserRole,
} from '../services/regimenRepository';
import {
  buildCombinedDeck,
  BUILTIN_COMBINATION_MODULES,
  COMBINATION_CATEGORY_META,
  EXTRA_SLIDE_PRESET_LABELS,
  generateCombinationAiPrompt,
  suggestCombinedRegimenName,
  suggestNextProtocolNumber,
  type CombinationDrugModule,
  type CombinationModuleCategory,
  type ExtraSlidePresetKey,
} from '../utils/combinationEngine';
import { validateDeckJson } from '../utils/exportPptx';
import { copyTextToClipboard } from '../utils/compat';

export type CombinationModalInitialTab = 'wizard' | 'ai_diff' | 'modules';

interface CombinationWizardModalProps {
  records: RegimenRecord[];
  initialBaseRecord: RegimenRecord | null;
  initialTab?: CombinationModalInitialTab;
  isCloud: boolean;
  userRole: UserRole;
  onClose: () => void;
  onCreated: (created: RegimenRecord, message: string) => Promise<void>;
}

const createEmptyCustomModule = (): CombinationDrugModule => ({
  id: `new-${Date.now()}`,
  moduleKey: '',
  isBuiltIn: false,
  name: '',
  drugName: '',
  shortName: '',
  category: 'other',
  description: '',
  dose: '',
  duration: '60 分',
  route: '点滴静注',
  dayLabel: 'day 1',
  diluent: '生理食塩液 100mL',
  insertPosition: 'end',
  namePosition: 'suffix',
  filterRule: 'none',
  needsFlush: true,
  premedAddition: '',
  sideNotes: [],
  oralBarLabel: '',
  oralRestLabel: '',
  oralInstruction: '',
  extraSlideKeys: [],
  eligibilityHints: [],
  exclusionHints: [],
});

export const CombinationWizardModal: React.FC<CombinationWizardModalProps> = ({
  records,
  initialBaseRecord,
  initialTab = 'wizard',
  isCloud,
  userRole,
  onClose,
  onCreated,
}) => {
  const [tab, setTab] = useState<CombinationModalInitialTab>(initialTab);
  const [baseId, setBaseId] = useState<string>(
    initialBaseRecord?.id ?? records[0]?.id ?? ''
  );
  const [customModules, setCustomModules] = useState<CombinationDrugModule[]>([]);
  const [loadingModules, setLoadingModules] = useState(false);

  // Wizard state (Phase 1)
  const [categoryFilter, setCategoryFilter] = useState<'all' | CombinationModuleCategory>('all');
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    BUILTIN_COMBINATION_MODULES[0].id
  );
  const [newProtocolNumber, setNewProtocolNumber] = useState('');
  const [newRegimenName, setNewRegimenName] = useState('');
  const [newCancerType, setNewCancerType] = useState('');
  const [newCategory, setNewCategory] = useState<RegimenCategory>('消化器');
  const [overrideDose, setOverrideDose] = useState('');
  const [overrideDuration, setOverrideDuration] = useState('');
  const [overrideDayLabel, setOverrideDayLabel] = useState('');
  const [overridePosition, setOverridePosition] = useState<
    'start' | 'after_premed' | 'end' | 'oral_only'
  >('end');
  const [splitDaySchedule, setSplitDaySchedule] = useState(false);
  const [appendCriteriaHints, setAppendCriteriaHints] = useState(true);
  const [includeExtraSlides, setIncludeExtraSlides] = useState(true);
  const [upgradeRouteKeepTo250, setUpgradeRouteKeepTo250] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Phase 2: AI diff prompt state
  const [aiDrugName, setAiDrugName] = useState('');
  const [aiProtocolNumber, setAiProtocolNumber] = useState('');
  const [aiRegimenName, setAiRegimenName] = useState('');
  const [aiExtraNote, setAiExtraNote] = useState('');
  const [aiPastedJson, setAiPastedJson] = useState('');
  const [aiCopied, setAiCopied] = useState(false);

  // Phase 3: Custom module editor state
  const [editingMod, setEditingMod] = useState<CombinationDrugModule>(createEmptyCustomModule());
  const [sideNoteDraft, setSideNoteDraft] = useState('');
  const [eligDraft, setEligDraft] = useState('');
  const [exclDraft, setExclDraft] = useState('');
  const [savingMod, setSavingMod] = useState(false);

  const canManageModules = !isCloud || userRole === 'admin' || userRole === 'editor';
  const canDeleteModules = !isCloud || userRole === 'admin';

  const baseRecord = useMemo(
    () => records.find((r) => r.id === baseId) ?? records[0] ?? null,
    [records, baseId]
  );

  const allModules = useMemo(
    () => [...customModules, ...BUILTIN_COMBINATION_MODULES],
    [customModules]
  );

  const selectedModule = useMemo(
    () => allModules.find((m) => m.id === selectedModuleId) ?? BUILTIN_COMBINATION_MODULES[0],
    [allModules, selectedModuleId]
  );

  const filteredModules = useMemo(
    () =>
      allModules.filter(
        (m) => categoryFilter === 'all' || m.category === categoryFilter
      ),
    [allModules, categoryFilter]
  );

  const refreshCustomModules = async () => {
    setLoadingModules(true);
    try {
      const list = await listCustomCombinationModules();
      setCustomModules(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : '併用モジュールの読込に失敗しました');
    } finally {
      setLoadingModules(false);
    }
  };

  useEffect(() => {
    refreshCustomModules();
  }, []);

  // Auto-sync defaults whenever baseRecord or selectedModule changes
  useEffect(() => {
    if (!baseRecord) return;
    const nextNo = suggestNextProtocolNumber(baseRecord.protocolNumber, records);
    setNewProtocolNumber(nextNo);
    setNewCancerType(baseRecord.cancerType);
    setNewCategory(baseRecord.category);
    setAiProtocolNumber(nextNo);
    setAiRegimenName(
      aiDrugName
        ? suggestCombinedRegimenName(baseRecord.regimenName, aiDrugName, 'suffix')
        : `${baseRecord.regimenName}（併用案）`
    );
  }, [baseRecord?.id]);

  useEffect(() => {
    if (!baseRecord || !selectedModule) return;
    setNewRegimenName(
      suggestCombinedRegimenName(
        baseRecord.regimenName,
        selectedModule.shortName || selectedModule.drugName,
        selectedModule.namePosition
      )
    );
    setOverrideDose(selectedModule.dose);
    setOverrideDuration(selectedModule.duration);
    setOverrideDayLabel(selectedModule.dayLabel);
    setOverridePosition(selectedModule.insertPosition);
  }, [baseRecord?.id, selectedModule?.id]);

  // Real-time preview of combined deck
  const preview = useMemo(() => {
    if (!baseRecord || !selectedModule) return null;
    return buildCombinedDeck({
      baseRecord,
      module: selectedModule,
      newProtocolNumber,
      newRegimenName,
      newCancerType,
      overrideDose,
      overrideDuration,
      overrideDayLabel,
      overridePosition,
      splitDaySchedule,
      appendCriteriaHints,
      includeExtraSlides,
      upgradeRouteKeepTo250,
    });
  }, [
    baseRecord,
    selectedModule,
    newProtocolNumber,
    newRegimenName,
    newCancerType,
    overrideDose,
    overrideDuration,
    overrideDayLabel,
    overridePosition,
    splitDaySchedule,
    appendCriteriaHints,
    includeExtraSlides,
    upgradeRouteKeepTo250,
  ]);

  // Phase 2 AI Prompt text
  const aiPromptText = useMemo(() => {
    if (!baseRecord) return '';
    return generateCombinationAiPrompt({
      baseRecord,
      newDrugName: aiDrugName.trim() || '（追加する新薬名を入力）',
      newProtocolNumber: aiProtocolNumber.trim() || 'XXXXX',
      newRegimenName: aiRegimenName.trim() || `${baseRecord.regimenName}＋新薬`,
      newCancerType: newCancerType || baseRecord.cancerType,
      additionalInstruction: aiExtraNote.trim(),
    });
  }, [baseRecord, aiDrugName, aiProtocolNumber, aiRegimenName, newCancerType, aiExtraNote]);

  const handleCreateCombined = async () => {
    if (!baseRecord || !preview) return;
    if (!newProtocolNumber.trim() || !newRegimenName.trim()) {
      setError('新プロトコール番号と新レジメン名を入力してください。');
      return;
    }
    const hasDanger = preview.safetyAlerts.some((a) => a.level === 'danger');
    if (
      hasDanger &&
      !window.confirm(
        '【安全警告】フィルター競合などの重要な警告が検出されています。点滴スケジュールを手動確認することを前提に下書き作成しますか？'
      )
    ) {
      return;
    }

    setCreating(true);
    setError(null);
    try {
      const created = await saveRegimen({
        deck: preview.deck,
        category: newCategory,
        status: 'draft',
        changeNote: `[併用派生] No.${baseRecord.protocolNumber}（${baseRecord.regimenName}）へ ${selectedModule.drugName} を併用追加`,
        parentRegimenId: baseRecord.id,
        parentProtocolNumber: baseRecord.protocolNumber,
      });
      await onCreated(
        created,
        `併用レジメン No.${created.protocolNumber}「${created.regimenName}」を下書き作成しました（全${created.deck.slides.length}枚）`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '併用レジメンの保存に失敗しました');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyAiPrompt = async () => {
    try {
      await copyTextToClipboard(aiPromptText);
      setAiCopied(true);
      setTimeout(() => setAiCopied(false), 2000);
    } catch {
      setError('クリップボードへのコピーに失敗しました。手動で選択してコピーしてください。');
    }
  };

  const handleImportAiJson = async () => {
    if (!baseRecord) return;
    if (!aiPastedJson.trim()) {
      setError('AIが出力したJSONを貼り付けてください。');
      return;
    }
    setError(null);
    // Extract json block if wrapped in markdown fences
    const fenceMatch = aiPastedJson.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const rawText = (fenceMatch ? fenceMatch[1] : aiPastedJson).trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      setError('JSONの構文解析に失敗しました。コードブロック全体が欠けずにコピーされているか確認してください。');
      return;
    }
    let validDeck: RegimenDeck;
    try {
      validDeck = validateDeckJson(parsed);
    } catch (err) {
      setError(`JSON検証エラー：${err instanceof Error ? err.message : '形式不正'}`);
      return;
    }

    const deck: RegimenDeck = {
      ...validDeck,
      theme: validDeck.theme ?? baseRecord.deck.theme,
      metadata: {
        ...validDeck.metadata,
        protocolNumber: aiProtocolNumber.trim() || validDeck.metadata.protocolNumber,
        regimenName: aiRegimenName.trim() || validDeck.metadata.regimenName,
      },
    };

    setCreating(true);
    try {
      const created = await saveRegimen({
        deck,
        category: newCategory,
        status: 'draft',
        changeNote: `[AI併用派生] No.${baseRecord.protocolNumber} ベースへ ${aiDrugName || '新薬'} を追加`,
        parentRegimenId: baseRecord.id,
        parentProtocolNumber: baseRecord.protocolNumber,
      });
      await onCreated(
        created,
        `AI生成の併用レジメン No.${created.protocolNumber}「${created.regimenName}」を下書き登録しました`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存に失敗しました');
    } finally {
      setCreating(false);
    }
  };

  /* ---------- Phase 3: Custom Module Editor Handlers ---------- */
  const loadModuleIntoEditor = (mod: CombinationDrugModule, asClone = false) => {
    const target: CombinationDrugModule = asClone
      ? {
          ...structuredClone(mod),
          id: `new-${Date.now()}`,
          moduleKey: `${mod.moduleKey}-custom-${Date.now().toString(36).slice(-3)}`,
          isBuiltIn: false,
          name: `${mod.name}（院内カスタム）`,
        }
      : structuredClone(mod);
    setEditingMod(target);
    setSideNoteDraft(target.sideNotes.map((s) => s.text).join('\n'));
    setEligDraft(target.eligibilityHints.join('\n'));
    setExclDraft(target.exclusionHints.join('\n'));
  };

  const handleSaveCustomModule = async () => {
    if (!editingMod.drugName.trim()) {
      setError('薬剤名を入力してください。');
      return;
    }
    setSavingMod(true);
    setError(null);
    try {
      const toSave: CombinationDrugModule = {
        ...editingMod,
        name: editingMod.name.trim() || `${editingMod.drugName.trim()}（${editingMod.dose}）`,
        shortName: editingMod.shortName.trim() || editingMod.drugName.trim(),
        sideNotes: sideNoteDraft
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .map((text) => ({ text, tone: 'default' as const })),
        eligibilityHints: eligDraft
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        exclusionHints: exclDraft
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      };
      const saved = await saveCustomCombinationModule(toSave);
      await refreshCustomModules();
      setSelectedModuleId(saved.id);
      setEditingMod(createEmptyCustomModule());
      setSideNoteDraft('');
      setEligDraft('');
      setExclDraft('');
      setToastMsg(`カスタム併用モジュール「${saved.name}」を保存しました`);
      setTimeout(() => setToastMsg(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'モジュールの保存に失敗しました');
    } finally {
      setSavingMod(false);
    }
  };

  const handleDeleteCustomModule = async (mod: CombinationDrugModule) => {
    if (!window.confirm(`カスタム併用モジュール「${mod.name}」を削除しますか？`)) return;
    try {
      await deleteCustomCombinationModule(mod.id);
      await refreshCustomModules();
      if (selectedModuleId === mod.id) {
        setSelectedModuleId(BUILTIN_COMBINATION_MODULES[0].id);
      }
      setToastMsg(`「${mod.name}」を削除しました`);
      setTimeout(() => setToastMsg(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : '削除に失敗しました');
    }
  };

  const toggleExtraSlideKey = (key: ExtraSlidePresetKey) => {
    setEditingMod((prev) => {
      const exists = prev.extraSlideKeys.includes(key);
      return {
        ...prev,
        extraSlideKeys: exists
          ? prev.extraSlideKeys.filter((k) => k !== key)
          : [...prev.extraSlideKeys, key],
      };
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card bulk-policy-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div>
            <h2>併用療法ビルダー（既存レジメン＋薬剤追加）</h2>
            <p className="modal-subtitle">
              登録済みベースレジメンへ併用薬を安全に組み込み（フィルター・配合変化チェック・必須スライド自動追加・親子紐づけ・AI差分連携）
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            閉じる
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="bulk-tabs">
          <button
            type="button"
            className={`bulk-tab ${tab === 'wizard' ? 'active' : ''}`}
            onClick={() => setTab('wizard')}
          >
            1. 併用モジュールで作成
          </button>
          <button
            type="button"
            className={`bulk-tab ${tab === 'ai_diff' ? 'active' : ''}`}
            onClick={() => setTab('ai_diff')}
          >
            2. AI併用差分プロンプト（新薬/論文）
          </button>
          <button
            type="button"
            className={`bulk-tab ${tab === 'modules' ? 'active' : ''}`}
            onClick={() => setTab('modules')}
          >
            3. カスタム併用モジュール管理（{customModules.length}件）
          </button>
        </div>

        {error && <div className="auth-error">{error}</div>}
        {toastMsg && (
          <div className="combo-inline-toast">{toastMsg}</div>
        )}

        {/* Base Regimen selector strip (shared across Tab 1 & 2) */}
        {(tab === 'wizard' || tab === 'ai_diff') && (
          <div className="combo-base-bar">
            <label className="field-label" style={{ margin: 0, whiteSpace: 'nowrap' }}>
              ベース（親）レジメン：
            </label>
            <select
              className="select-input"
              value={baseId}
              onChange={(e) => setBaseId(e.target.value)}
            >
              {records.map((r) => (
                <option key={r.id} value={r.id}>
                  No.{r.protocolNumber} {r.regimenName}（{r.category} / {r.deck.slides.length}枚）
                </option>
              ))}
            </select>
          </div>
        )}

        {/* ==================== TAB 1: COMBINATION WIZARD ==================== */}
        {tab === 'wizard' && baseRecord && preview && (
          <div className="bulk-grid">
            {/* Left config column */}
            <div className="bulk-left">
              <div className="bulk-card">
                <div className="bulk-card-title">Step 1. 追加する併用薬剤モジュールを選択</div>
                <div className="combo-cat-chips">
                  <button
                    type="button"
                    className={`combo-chip ${categoryFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setCategoryFilter('all')}
                  >
                    すべて（{allModules.length}）
                  </button>
                  {(Object.keys(COMBINATION_CATEGORY_META) as CombinationModuleCategory[]).map(
                    (cat) => {
                      const cnt = allModules.filter((m) => m.category === cat).length;
                      if (cnt === 0) return null;
                      return (
                        <button
                          key={cat}
                          type="button"
                          className={`combo-chip ${categoryFilter === cat ? 'active' : ''}`}
                          onClick={() => setCategoryFilter(cat)}
                        >
                          {COMBINATION_CATEGORY_META[cat].label}（{cnt}）
                        </button>
                      );
                    }
                  )}
                </div>

                <div className="combo-module-list">
                  {filteredModules.map((mod) => {
                    const meta = COMBINATION_CATEGORY_META[mod.category];
                    const isSel = mod.id === selectedModule.id;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        className={`combo-module-item ${isSel ? 'selected' : ''}`}
                        onClick={() => setSelectedModuleId(mod.id)}
                      >
                        <div className="combo-module-top">
                          <span
                            className="combo-cat-badge"
                            style={{ color: meta.color, background: meta.bg }}
                          >
                            {meta.label}
                          </span>
                          {!mod.isBuiltIn && (
                            <span className="combo-custom-badge">院内カスタム</span>
                          )}
                          {mod.filterRule === 'required' && (
                            <span className="combo-safety-tag req">フィルター必須</span>
                          )}
                          {mod.filterRule === 'prohibited' && (
                            <span className="combo-safety-tag proh">フィルター禁止</span>
                          )}
                        </div>
                        <div className="combo-module-name">{mod.name}</div>
                        <div className="combo-module-desc">{mod.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bulk-card">
                <div className="bulk-card-title">Step 2. 新規プロトコール情報・投与設定</div>
                <div className="combo-form-grid">
                  <div>
                    <label className="field-label">新プロトコール番号（枝番自動提案）</label>
                    <input
                      type="text"
                      className="text-input"
                      value={newProtocolNumber}
                      onChange={(e) => setNewProtocolNumber(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label">診療科・領域</label>
                    <select
                      className="select-input"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as RegimenCategory)}
                    >
                      {REGIMEN_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <label className="field-label">新レジメン名</label>
                <input
                  type="text"
                  className="text-input"
                  value={newRegimenName}
                  onChange={(e) => setNewRegimenName(e.target.value)}
                />
                <label className="field-label">対象がん種</label>
                <input
                  type="text"
                  className="text-input"
                  value={newCancerType}
                  onChange={(e) => setNewCancerType(e.target.value)}
                />

                <div className="combo-form-grid" style={{ marginTop: 8 }}>
                  <div>
                    <label className="field-label">追加薬 用量</label>
                    <input
                      type="text"
                      className="text-input"
                      value={overrideDose}
                      onChange={(e) => setOverrideDose(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label">投与日</label>
                    <input
                      type="text"
                      className="text-input"
                      value={overrideDayLabel}
                      onChange={(e) => setOverrideDayLabel(e.target.value)}
                    />
                  </div>
                </div>

                <div className="combo-form-grid" style={{ marginTop: 6 }}>
                  <div>
                    <label className="field-label">投与時間</label>
                    <input
                      type="text"
                      className="text-input"
                      value={overrideDuration}
                      onChange={(e) => setOverrideDuration(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label">点滴スケジュール挿入位置</label>
                    <select
                      className="select-input"
                      value={overridePosition}
                      onChange={(e) =>
                        setOverridePosition(
                          e.target.value as 'start' | 'after_premed' | 'end' | 'oral_only'
                        )
                      }
                    >
                      <option value="start">先頭（ICI標準）</option>
                      <option value="after_premed">前投薬の直後（サイラムザ/抗EGFR）</option>
                      <option value="end">末尾（アバスチン標準）</option>
                      <option value="oral_only">経口のみ追加（点滴枠なし）</option>
                    </select>
                  </div>
                </div>

                <div className="combo-check-group">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={includeExtraSlides}
                      onChange={(e) => setIncludeExtraSlides(e.target.checked)}
                    />
                    <span>必須スライド（尿蛋白/高血圧・irAE・ICI対処法等）を自動挿入</span>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={appendCriteriaHints}
                      onChange={(e) => setAppendCriteriaHints(e.target.checked)}
                    />
                    <span>適格基準・除外基準へ併用薬の確認項目を青字追記</span>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={upgradeRouteKeepTo250}
                      onChange={(e) => setUpgradeRouteKeepTo250(e.target.checked)}
                    />
                    <span>単剤100mLルートキープ時は併用標準（生食250mL）へ自動補正</span>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={splitDaySchedule}
                      onChange={(e) => setSplitDaySchedule(e.target.checked)}
                    />
                    <span>点滴スケジュールを投与日別の2枚（〔day 1〕/〔day 8, 15〕）へ分割</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Right preview column */}
            <div className="bulk-right">
              {/* Safety alerts */}
              {preview.safetyAlerts.length > 0 && (
                <div className="combo-safety-box">
                  <div className="bulk-card-title">医療安全チェック（院内103件規定）</div>
                  {preview.safetyAlerts.map((al, i) => (
                    <div key={i} className={`combo-alert combo-alert-${al.level}`}>
                      <strong>{al.title}</strong>
                      <div>{al.detail}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="bulk-preview-header">
                <strong>
                  生成プレビュー：No.{preview.deck.metadata.protocolNumber}{' '}
                  {preview.deck.metadata.regimenName}
                </strong>
                <span>
                  {baseRecord.deck.slides.length}枚 →{' '}
                  <strong>{preview.deck.slides.length}枚</strong>
                </span>
              </div>

              <div className="combo-preview-scroll">
                <div className="combo-preview-section">
                  <div className="combo-section-label">自動適用される変更内容</div>
                  <ul className="combo-changelog">
                    {preview.changeLog.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div className="combo-preview-section">
                  <div className="combo-section-label">生成後のスライド構成一覧</div>
                  <ol className="combo-slide-outline">
                    {preview.deck.slides.map((sl, idx) => {
                      const isNew = !baseRecord.deck.slides.some(
                        (orig) => orig.title === sl.title && orig.kind === sl.kind
                      );
                      return (
                        <li key={sl.id}>
                          <span className="combo-slide-idx">{idx + 1}.</span>
                          <span className="combo-slide-title">
                            【{sl.title}】{sl.courseBadge ? ` ${sl.courseBadge}` : ''}
                          </span>
                          {isNew && <span className="combo-new-pill">追加/更新</span>}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>

              <div style={{ padding: '12px 14px', borderTop: '1px solid #e2e8f0', background: '#fff' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={creating}
                  onClick={handleCreateCombined}
                >
                  {creating
                    ? '併用レジメンを作成中...'
                    : `No.${newProtocolNumber} を下書き作成してエディタで開く（親 No.${baseRecord.protocolNumber} と紐づけ）`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: AI COMBINATION DIFF PROMPT (Phase 2) ==================== */}
        {tab === 'ai_diff' && baseRecord && (
          <div className="bulk-grid">
            <div className="bulk-left">
              <div className="bulk-card">
                <div className="bulk-card-title">Step 1. 追加する新薬の条件を入力</div>
                <p className="field-hint">
                  院内モジュールに未登録の新薬（最新ADC・二重特異性抗体・臨床試験論文等）を既存レジメンへ併用追加する専用プロンプトを自動生成します。
                </p>
                <label className="field-label">追加する新薬名</label>
                <input
                  type="text"
                  className="text-input"
                  placeholder="例：エンハーツ / アテゾリズマブ / ゾルベツキシマブ"
                  value={aiDrugName}
                  onChange={(e) => {
                    const v = e.target.value;
                    setAiDrugName(v);
                    if (baseRecord && v.trim()) {
                      setAiRegimenName(
                        suggestCombinedRegimenName(baseRecord.regimenName, v.trim(), 'suffix')
                      );
                    }
                  }}
                />
                <div className="combo-form-grid" style={{ marginTop: 6 }}>
                  <div>
                    <label className="field-label">新プロトコール番号</label>
                    <input
                      type="text"
                      className="text-input"
                      value={aiProtocolNumber}
                      onChange={(e) => setAiProtocolNumber(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label">診療科</label>
                    <select
                      className="select-input"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as RegimenCategory)}
                    >
                      {REGIMEN_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <label className="field-label">新レジメン名</label>
                <input
                  type="text"
                  className="text-input"
                  value={aiRegimenName}
                  onChange={(e) => setAiRegimenName(e.target.value)}
                />
                <label className="field-label">AIへの追加指示（任意）</label>
                <textarea
                  className="textarea-input"
                  rows={3}
                  placeholder="例：初回のみ90分・2回目以降30分。1コース目と2コース目でスケジュールが異なるためスライド分割すること。"
                  value={aiExtraNote}
                  onChange={(e) => setAiExtraNote(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%', marginTop: 10 }}
                  onClick={handleCopyAiPrompt}
                >
                  {aiCopied
                    ? '✓ 併用差分プロンプトをコピーしました！'
                    : 'ベースJSON込みのAI併用プロンプトをコピー'}
                </button>
              </div>

              <div className="bulk-card">
                <div className="bulk-card-title">生成されたAIプロンプト（プレビュー）</div>
                <textarea
                  className="textarea-input combo-code-area"
                  rows={8}
                  readOnly
                  value={aiPromptText}
                />
              </div>
            </div>

            <div className="bulk-right">
              <div className="bulk-preview-header">
                <strong>Step 2. AIが出力した併用レジメンJSONを貼り付けて登録</strong>
                <span>親 No.{baseRecord.protocolNumber} へ自動紐づけ</span>
              </div>
              <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                <p className="field-hint" style={{ margin: 0 }}>
                  1. 左のボタンでプロンプトをコピーし、ChatGPT / Gemini / Claude に<strong>新薬の適正使用ガイドPDFや論文と一緒に送信</strong>します。<br />
                  2. 出力された JSON（```json 〜 ``` そのまま可）を下の欄に貼り付けて登録すると、親レジメンに紐づいた下書きが即座に作成されます。
                </p>
                <textarea
                  className="textarea-input combo-code-area"
                  style={{ flex: 1, minHeight: 280 }}
                  placeholder='ここに AI が出力した RegimenDeck JSON（{ "schemaVersion": "1.0", ... }）を貼り付け...'
                  value={aiPastedJson}
                  onChange={(e) => setAiPastedJson(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={creating || !aiPastedJson.trim()}
                  onClick={handleImportAiJson}
                >
                  {creating
                    ? '検証・登録中...'
                    : 'AI生成JSONを検証して併用レジメンを下書き登録'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: CUSTOM MODULE MANAGER (Phase 3) ==================== */}
        {tab === 'modules' && (
          <div className="bulk-grid">
            {/* Left: List of custom + built-in modules */}
            <div className="bulk-left">
              <div className="bulk-card">
                <div className="bulk-card-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>院内カスタム併用モジュール（{customModules.length}件）</span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setEditingMod(createEmptyCustomModule());
                      setSideNoteDraft('');
                      setEligDraft('');
                      setExclDraft('');
                    }}
                  >
                    ＋ 新規作成
                  </button>
                </div>
                {loadingModules ? (
                  <div className="bulk-empty">読込中...</div>
                ) : customModules.length === 0 ? (
                  <p className="field-hint">
                    まだカスタムモジュールはありません。右のフォームで新薬（ADC・抗体薬・経口薬等）を登録するか、下の標準モジュールを複製してカスタマイズできます。
                  </p>
                ) : (
                  <div className="combo-module-list" style={{ maxHeight: 220 }}>
                    {customModules.map((mod) => (
                      <div key={mod.id} className="combo-mgr-row">
                        <div>
                          <div className="combo-module-name">{mod.name}</div>
                          <div className="combo-module-desc">
                            {mod.drugName} {mod.dose} ／ {mod.route} ／ {mod.dayLabel}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {canManageModules && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => loadModuleIntoEditor(mod, false)}
                            >
                              編集
                            </button>
                          )}
                          {canDeleteModules && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleDeleteCustomModule(mod)}
                            >
                              削除
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bulk-card">
                <div className="bulk-card-title">
                  院内標準モジュール（{BUILTIN_COMBINATION_MODULES.length}件・複製してカスタマイズ可）
                </div>
                <div className="combo-module-list" style={{ maxHeight: 240 }}>
                  {BUILTIN_COMBINATION_MODULES.map((mod) => (
                    <div key={mod.id} className="combo-mgr-row">
                      <div>
                        <div className="combo-module-name">{mod.name}</div>
                        <div className="combo-module-desc">{mod.dose} ／ {mod.dayLabel}</div>
                      </div>
                      {canManageModules && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => loadModuleIntoEditor(mod, true)}
                        >
                          複製編集
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Create/Edit Form */}
            <div className="bulk-right">
              <div className="bulk-preview-header">
                <strong>
                  {editingMod.id.startsWith('new-')
                    ? 'カスタム併用モジュール新規登録'
                    : `カスタムモジュール編集：${editingMod.name}`}
                </strong>
                <span>{isCloud ? 'Supabase チーム共有保存' : 'ローカル保存'}</span>
              </div>
              <div className="combo-preview-scroll">
                <div className="combo-form-grid">
                  <div>
                    <label className="field-label">薬剤名（必須）</label>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="例：トラスツズマブ"
                      value={editingMod.drugName}
                      onChange={(e) =>
                        setEditingMod({ ...editingMod, drugName: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label">カテゴリ</label>
                    <select
                      className="select-input"
                      value={editingMod.category}
                      onChange={(e) =>
                        setEditingMod({
                          ...editingMod,
                          category: e.target.value as CombinationModuleCategory,
                        })
                      }
                    >
                      {(Object.keys(COMBINATION_CATEGORY_META) as CombinationModuleCategory[]).map(
                        (cat) => (
                          <option key={cat} value={cat}>
                            {COMBINATION_CATEGORY_META[cat].label}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                <label className="field-label">モジュール表示名</label>
                <input
                  type="text"
                  className="text-input"
                  placeholder="例：ハーセプチン（トラスツズマブ）初回8mg/kg・2回目以降6mg/kg"
                  value={editingMod.name}
                  onChange={(e) => setEditingMod({ ...editingMod, name: e.target.value })}
                />

                <label className="field-label">説明メモ</label>
                <input
                  type="text"
                  className="text-input"
                  placeholder="例：HER2陽性胃癌・乳癌併用標準（心機能LVEF確認必須）"
                  value={editingMod.description}
                  onChange={(e) =>
                    setEditingMod({ ...editingMod, description: e.target.value })
                  }
                />

                <div className="combo-form-grid" style={{ marginTop: 6 }}>
                  <div>
                    <label className="field-label">標準用量</label>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="例：初回8mg/kg / 2回目以降6mg/kg"
                      value={editingMod.dose}
                      onChange={(e) => setEditingMod({ ...editingMod, dose: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">投与時間</label>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="例：初回90分 / 2回目以降30分"
                      value={editingMod.duration}
                      onChange={(e) =>
                        setEditingMod({ ...editingMod, duration: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="combo-form-grid" style={{ marginTop: 6 }}>
                  <div>
                    <label className="field-label">投与経路</label>
                    <select
                      className="select-input"
                      value={editingMod.route}
                      onChange={(e) =>
                        setEditingMod({
                          ...editingMod,
                          route: e.target.value as CombinationDrugModule['route'],
                        })
                      }
                    >
                      <option value="点滴静注">点滴静注</option>
                      <option value="内服">内服</option>
                      <option value="皮下注">皮下注</option>
                      <option value="筋注">筋注</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">投与日</label>
                    <input
                      type="text"
                      className="text-input"
                      value={editingMod.dayLabel}
                      onChange={(e) =>
                        setEditingMod({ ...editingMod, dayLabel: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="combo-form-grid" style={{ marginTop: 6 }}>
                  <div>
                    <label className="field-label">溶解液（点滴時）</label>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="例：生理食塩液 250mL"
                      value={editingMod.diluent}
                      onChange={(e) =>
                        setEditingMod({ ...editingMod, diluent: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label">フィルター規定</label>
                    <select
                      className="select-input"
                      value={editingMod.filterRule}
                      onChange={(e) =>
                        setEditingMod({
                          ...editingMod,
                          filterRule: e.target.value as CombinationDrugModule['filterRule'],
                        })
                      }
                    >
                      <option value="none">指定なし</option>
                      <option value="required">フィルター必須（0.22μm赤字）</option>
                      <option value="prohibited">フィルター使用禁止（警告）</option>
                    </select>
                  </div>
                </div>

                <div className="combo-form-grid" style={{ marginTop: 6 }}>
                  <div>
                    <label className="field-label">既定の挿入位置</label>
                    <select
                      className="select-input"
                      value={editingMod.insertPosition}
                      onChange={(e) =>
                        setEditingMod({
                          ...editingMod,
                          insertPosition: e.target
                            .value as CombinationDrugModule['insertPosition'],
                        })
                      }
                    >
                      <option value="start">先頭（ICI標準）</option>
                      <option value="after_premed">前投薬の直後</option>
                      <option value="end">末尾</option>
                      <option value="oral_only">経口のみ</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">前投薬への追加薬（任意）</label>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="例：ポララミン 5mg（1A）"
                      value={editingMod.premedAddition ?? ''}
                      onChange={(e) =>
                        setEditingMod({ ...editingMod, premedAddition: e.target.value })
                      }
                    />
                  </div>
                </div>

                <label className="checkbox-row" style={{ marginTop: 8 }}>
                  <input
                    type="checkbox"
                    checked={editingMod.needsFlush}
                    onChange={(e) =>
                      setEditingMod({ ...editingMod, needsFlush: e.target.checked })
                    }
                  />
                  <span>薬剤間に「生理食塩液 50mL（フラッシュ用）」を自動挿入する</span>
                </label>

                <div style={{ marginTop: 10 }}>
                  <label className="field-label">自動挿入する必須スライド</label>
                  <div className="combo-extra-grid">
                    {(Object.keys(EXTRA_SLIDE_PRESET_LABELS) as ExtraSlidePresetKey[]).map(
                      (k) => (
                        <label key={k} className="checkbox-row">
                          <input
                            type="checkbox"
                            checked={editingMod.extraSlideKeys.includes(k)}
                            onChange={() => toggleExtraSlideKey(k)}
                          />
                          <span>{EXTRA_SLIDE_PRESET_LABELS[k]}</span>
                        </label>
                      )
                    )}
                  </div>
                </div>

                <label className="field-label" style={{ marginTop: 8 }}>
                  点滴スケジュール右側注記（1行1件）
                </label>
                <textarea
                  className="textarea-input"
                  rows={2}
                  value={sideNoteDraft}
                  onChange={(e) => setSideNoteDraft(e.target.value)}
                />

                <div className="combo-form-grid" style={{ marginTop: 6 }}>
                  <div>
                    <label className="field-label">適格基準の追記ヒント（1行1件）</label>
                    <textarea
                      className="textarea-input"
                      rows={2}
                      value={eligDraft}
                      onChange={(e) => setEligDraft(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label">除外基準の追記ヒント（1行1件）</label>
                    <textarea
                      className="textarea-input"
                      rows={2}
                      value={exclDraft}
                      onChange={(e) => setExclDraft(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div style={{ padding: '12px 14px', borderTop: '1px solid #e2e8f0', background: '#fff' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={!canManageModules || savingMod}
                  onClick={handleSaveCustomModule}
                >
                  {savingMod
                    ? '保存中...'
                    : 'このカスタム併用モジュールを保存（全レジメンで再利用可能）'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
