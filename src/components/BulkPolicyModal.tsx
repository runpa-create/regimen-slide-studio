import React, { useEffect, useMemo, useState } from 'react';
import {
  SLIDE_TEMPLATES,
  type DesignTheme,
  type SlideKind,
} from '../types/regimen';
import {
  executeBulkPolicyRevision,
  listPolicyBatches,
  REGIMEN_CATEGORIES,
  rollbackPolicyBatch,
  STATUS_META,
  type PolicyBatchRecord,
  type RegimenCategory,
  type RegimenRecord,
  type RegimenStatus,
  type UserRole,
} from '../services/regimenRepository';
import {
  HOSPITAL_BULK_POLICY_PRESETS,
  previewCalloutSyncPolicy,
  previewTextReplacePolicy,
  previewThemeSyncPolicy,
  type CalloutSyncRule,
  type PolicyFilterScope,
  type PolicyRuleType,
  type TextReplaceRule,
} from '../utils/bulkPolicyEngine';

interface BulkPolicyModalProps {
  records: RegimenRecord[];
  currentTheme: DesignTheme;
  isCloud: boolean;
  userRole: UserRole;
  initialFamilyParent?: RegimenRecord | null;
  onClose: () => void;
  onCompleted: (message: string) => Promise<void>;
}

export const BulkPolicyModal: React.FC<BulkPolicyModalProps> = ({
  records,
  currentTheme,
  isCloud,
  userRole,
  initialFamilyParent = null,
  onClose,
  onCompleted,
}) => {
  const [tab, setTab] = useState<'run' | 'history'>('run');
  const [ruleType, setRuleType] = useState<PolicyRuleType>('text_replace');
  const [familyParent, setFamilyParent] = useState<RegimenRecord | null>(
    initialFamilyParent
  );
  const [scope, setScope] = useState<PolicyFilterScope>({
    category: 'all',
    status: 'all',
    slideKind: 'all',
    excludeKeyword: '',
    familyParentId: initialFamilyParent?.id,
  });
  const [textRule, setTextRule] = useState<TextReplaceRule>({
    findText: '',
    replaceText: '',
    useRegex: false,
  });
  const [calloutRule, setCalloutRule] = useState<CalloutSyncRule>({
    updateTopCallout: false,
    topCalloutValue: '◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。',
    updateBottomCallout: true,
    bottomCalloutValue: '◆終了時は必ずルートキープ輸液でフラッシュをすること。',
    onlyIfExisting: true,
  });
  const [changeSummary, setChangeSummary] = useState('');
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Batch History
  const [batches, setBatches] = useState<PolicyBatchRecord[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);

  const canExecute = !isCloud || userRole === 'admin';

  useEffect(() => {
    if (tab === 'history') {
      setLoadingBatches(true);
      listPolicyBatches()
        .then(setBatches)
        .catch((err) =>
          setError(err instanceof Error ? err.message : '履歴取得エラー')
        )
        .finally(() => setLoadingBatches(false));
    }
  }, [tab]);

  const dryRunItems = useMemo(() => {
    if (ruleType === 'text_replace') {
      return previewTextReplacePolicy(records, scope, textRule);
    }
    if (ruleType === 'callout_sync') {
      return previewCalloutSyncPolicy(records, scope, calloutRule);
    }
    return previewThemeSyncPolicy(records, scope, currentTheme);
  }, [records, scope, ruleType, textRule, calloutRule, currentTheme]);

  // Reset manual exclusions whenever rule changes
  useEffect(() => {
    setExcludedIds(new Set());
  }, [ruleType, textRule, calloutRule, scope]);

  const selectedItems = useMemo(
    () => dryRunItems.filter((item) => !excludedIds.has(item.record.id)),
    [dryRunItems, excludedIds]
  );

  const totalMatches = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.matchCount, 0),
    [selectedItems]
  );

  const toggleItem = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyPreset = (presetId: string) => {
    const p = HOSPITAL_BULK_POLICY_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setRuleType(p.ruleType);
    if (p.textRule) setTextRule(p.textRule);
    if (p.calloutRule) setCalloutRule(p.calloutRule);
    if (p.slideKind) setScope((s) => ({ ...s, slideKind: p.slideKind! }));
    setChangeSummary(p.suggestedNote);
    setError(null);
  };

  const handleExecute = async () => {
    if (!canExecute || selectedItems.length === 0) return;
    const summary =
      changeSummary.trim() ||
      (ruleType === 'text_replace'
        ? `「${textRule.findText}」→「${textRule.replaceText}」一括置換`
        : ruleType === 'callout_sync'
        ? 'ルートキープ・フラッシュ帯一括統一'
        : `デザインテーマ「${currentTheme.name}」一括適用`);

    const confirmed = window.confirm(
      `${selectedItems.length} 件のレジメン（計 ${totalMatches} 箇所）を一括改訂します。\n\n改訂メモ: ${summary}\n\n※ 全件バージョンアップ＋改訂前スナップショットが保存されるため、後から一括ロールバック可能です。実行してよろしいですか？`
    );
    if (!confirmed) return;

    setExecuting(true);
    setError(null);
    try {
      await executeBulkPolicyRevision({
        ruleType,
        summary,
        rulePayload:
          ruleType === 'text_replace'
            ? { ...textRule, scope }
            : ruleType === 'callout_sync'
            ? { ...calloutRule, scope }
            : { themeName: currentTheme.name, aspectRatio: currentTheme.aspectRatio, scope },
        items: selectedItems.map((it) => ({
          record: it.record,
          nextDeck: it.nextDeck,
        })),
      });
      await onCompleted(
        `${selectedItems.length} 件のレジメンを一括改訂しました（履歴からロールバック可能）`
      );
      setTab('history');
    } catch (err) {
      setError(err instanceof Error ? err.message : '一括改訂に失敗しました');
    } finally {
      setExecuting(false);
    }
  };

  const handleRollback = async (batch: PolicyBatchRecord) => {
    if (!canExecute || batch.rolledBackAt) return;
    const confirmed = window.confirm(
      `一括改訂「${batch.summary}」（${batch.affectedCount}件）を改訂前の状態へ一括ロールバックしますか？`
    );
    if (!confirmed) return;

    setExecuting(true);
    setError(null);
    try {
      const count = await rollbackPolicyBatch(batch, records);
      await onCompleted(`${count} 件のレジメンを一括ロールバックしました`);
      const nextList = await listPolicyBatches();
      setBatches(nextList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ロールバックに失敗しました');
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2>全レジメン一括改訂・院内規定同期（管理者専用）</h2>
            <p className="bulk-modal-sub">
              院内採用薬の変更・制吐剤改訂・ルートキープ規定変更を全レジメンへ安全に一括適用（Dry-Run差分確認＆一括ロールバック対応）
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            閉じる
          </button>
        </div>

        {!canExecute && (
          <div className="json-error" style={{ marginBottom: 12 }}>
            一括改訂・ロールバックの実行は <strong>レジメン管理者（admin）</strong> ロール限定です（プレビュー閲覧のみ可能）。
          </div>
        )}

        <div className="segmented-control" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={tab === 'run' ? 'active' : ''}
            onClick={() => setTab('run')}
          >
            一括改訂ルール作成・Dry-Run 差分確認
          </button>
          <button
            type="button"
            className={tab === 'history' ? 'active' : ''}
            onClick={() => setTab('history')}
          >
            一括改訂履歴・ロールバック
          </button>
        </div>

        {tab === 'run' ? (
          <div className="bulk-grid">
            {/* Left column: Rule Configuration */}
            <div className="bulk-config-col">
              <div className="bulk-card">
                <div className="field-label" style={{ marginBottom: 6 }}>
                  院内よくある改訂プリセット（1クリック入力）
                </div>
                <div className="badge-preset-row">
                  {HOSPITAL_BULK_POLICY_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="badge-chip"
                      title={p.desc}
                      onClick={() => applyPreset(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bulk-card">
                <div className="field-label" style={{ marginBottom: 6 }}>
                  1. 改訂モード
                </div>
                <div className="segmented-control" style={{ marginBottom: 10 }}>
                  <button
                    type="button"
                    className={ruleType === 'text_replace' ? 'active' : ''}
                    onClick={() => setRuleType('text_replace')}
                  >
                    文言・薬剤置換
                  </button>
                  <button
                    type="button"
                    className={ruleType === 'callout_sync' ? 'active' : ''}
                    onClick={() => setRuleType('callout_sync')}
                  >
                    ルートキープ帯統一
                  </button>
                  <button
                    type="button"
                    className={ruleType === 'theme_sync' ? 'active' : ''}
                    onClick={() => setRuleType('theme_sync')}
                  >
                    デザイン統一
                  </button>
                </div>

                {ruleType === 'text_replace' && (
                  <>
                    <div className="field-row">
                      <label className="field-label">置換前の文言・薬剤名</label>
                      <input
                        className="text-input"
                        placeholder="例: イメンド / 生理食塩液250mLでルートキープ"
                        value={textRule.findText}
                        onChange={(e) =>
                          setTextRule((r) => ({ ...r, findText: e.target.value }))
                        }
                      />
                    </div>
                    <div className="field-row">
                      <label className="field-label">置換後の文言・薬剤名</label>
                      <input
                        className="text-input"
                        placeholder="例: アプレピタント / 生理食塩液100mLでルートキープ"
                        value={textRule.replaceText}
                        onChange={(e) =>
                          setTextRule((r) => ({
                            ...r,
                            replaceText: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <label className="toggle-item">
                      <input
                        type="checkbox"
                        checked={textRule.useRegex}
                        onChange={(e) =>
                          setTextRule((r) => ({
                            ...r,
                            useRegex: e.target.checked,
                          }))
                        }
                      />
                      <span>正規表現（RegExp）で高度なパターン置換を使う</span>
                    </label>
                  </>
                )}

                {ruleType === 'callout_sync' && (
                  <>
                    <label className="toggle-item" style={{ marginBottom: 6 }}>
                      <input
                        type="checkbox"
                        checked={calloutRule.updateTopCallout}
                        onChange={(e) =>
                          setCalloutRule((r) => ({
                            ...r,
                            updateTopCallout: e.target.checked,
                          }))
                        }
                      />
                      <span>上部ルートキープ帯を一括更新</span>
                    </label>
                    {calloutRule.updateTopCallout && (
                      <input
                        className="text-input"
                        style={{ marginBottom: 8 }}
                        value={calloutRule.topCalloutValue}
                        onChange={(e) =>
                          setCalloutRule((r) => ({
                            ...r,
                            topCalloutValue: e.target.value,
                          }))
                        }
                      />
                    )}
                    <label className="toggle-item" style={{ marginBottom: 6 }}>
                      <input
                        type="checkbox"
                        checked={calloutRule.updateBottomCallout}
                        onChange={(e) =>
                          setCalloutRule((r) => ({
                            ...r,
                            updateBottomCallout: e.target.checked,
                          }))
                        }
                      />
                      <span>下部フラッシュ帯を一括更新</span>
                    </label>
                    {calloutRule.updateBottomCallout && (
                      <input
                        className="text-input"
                        style={{ marginBottom: 8 }}
                        value={calloutRule.bottomCalloutValue}
                        onChange={(e) =>
                          setCalloutRule((r) => ({
                            ...r,
                            bottomCalloutValue: e.target.value,
                          }))
                        }
                      />
                    )}
                    <label className="toggle-item">
                      <input
                        type="checkbox"
                        checked={calloutRule.onlyIfExisting}
                        onChange={(e) =>
                          setCalloutRule((r) => ({
                            ...r,
                            onlyIfExisting: e.target.checked,
                          }))
                        }
                      />
                      <span>既に該当帯がある点滴スライドのみ上書き（CDDP入院型等を保護）</span>
                    </label>
                  </>
                )}

                {ruleType === 'theme_sync' && (
                  <div className="json-panel-info">
                    現在エディタで設定中のデザインテーマ
                    <strong>
                      「{currentTheme.name}」（{currentTheme.aspectRatio} /{' '}
                      {currentTheme.fontFamily}）
                    </strong>
                    を、下のフィルタ対象レジメンすべてに一括適用します。
                  </div>
                )}
              </div>

              <div className="bulk-card">
                <div className="field-label" style={{ marginBottom: 6 }}>
                  2. 適用対象フィルタ
                </div>
                {familyParent && (
                  <div className="combo-family-scope-banner">
                    <span>
                      ファミリー限定：親 <strong>No.{familyParent.protocolNumber}</strong>（
                      {familyParent.regimenName}）＋ 派生レジメン
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setFamilyParent(null);
                        setScope((s) => ({ ...s, familyParentId: undefined }));
                      }}
                    >
                      全件へ解除
                    </button>
                  </div>
                )}
                <div className="bulk-filter-grid">
                  <select
                    className="select-input"
                    value={scope.category}
                    onChange={(e) =>
                      setScope((s) => ({
                        ...s,
                        category: e.target.value as 'all' | RegimenCategory,
                      }))
                    }
                  >
                    <option value="all">全診療科（{records.length}件）</option>
                    {REGIMEN_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}のみ
                      </option>
                    ))}
                  </select>
                  <select
                    className="select-input"
                    value={scope.status}
                    onChange={(e) =>
                      setScope((s) => ({
                        ...s,
                        status: e.target.value as 'all' | RegimenStatus,
                      }))
                    }
                  >
                    <option value="all">全ステータス</option>
                    {(Object.keys(STATUS_META) as RegimenStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_META[st].label}のみ
                      </option>
                    ))}
                  </select>
                </div>
                {ruleType === 'text_replace' && (
                  <div className="field-row" style={{ marginTop: 8 }}>
                    <label className="field-label">対象スライド種別</label>
                    <select
                      className="select-input"
                      value={scope.slideKind}
                      onChange={(e) =>
                        setScope((s) => ({
                          ...s,
                          slideKind: e.target.value as 'all' | SlideKind,
                        }))
                      }
                    >
                      <option value="all">全スライド</option>
                      {SLIDE_TEMPLATES.map((t) => (
                        <option key={t.kind} value={t.kind}>
                          {t.label} のみ
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="field-row" style={{ marginTop: 8, marginBottom: 0 }}>
                  <label className="field-label">
                    除外キーワード（例: ニボルマブ / オプジーボ）
                  </label>
                  <input
                    className="text-input"
                    placeholder="該当文字列を含むレジメンを対象から自動除外"
                    value={scope.excludeKeyword ?? ''}
                    onChange={(e) =>
                      setScope((s) => ({ ...s, excludeKeyword: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="bulk-card">
                <div className="field-row" style={{ marginBottom: 8 }}>
                  <label className="field-label">
                    3. 改訂理由・監査メモ（全対象レジメンの履歴に記録）
                  </label>
                  <input
                    className="text-input"
                    placeholder="例: 2026年院内制吐剤ガイドライン改訂・後発品統一"
                    value={changeSummary}
                    onChange={(e) => setChangeSummary(e.target.value)}
                  />
                </div>
                {error && (
                  <div className="json-error" style={{ marginBottom: 8 }}>
                    {error}
                  </div>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', height: 38 }}
                  disabled={!canExecute || executing || selectedItems.length === 0}
                  onClick={handleExecute}
                >
                  {executing
                    ? '一括改訂を実行中...'
                    : `選択した ${selectedItems.length} 件を一括改訂（計 ${totalMatches} 箇所）`}
                </button>
              </div>
            </div>

            {/* Right column: Dry-Run Live Diff Preview */}
            <div className="bulk-preview-col">
              <div className="bulk-preview-header">
                <strong>
                  Dry-Run 差分プレビュー：{selectedItems.length} / {dryRunItems.length} 件選択中（全 {records.length} 件から検出）
                </strong>
              </div>

              <div className="bulk-preview-list">
                {dryRunItems.length === 0 ? (
                  <div className="library-empty">
                    条件に一致する変更箇所はまだありません。左のプリセットを選ぶか、置換語句を入力すると変更される箇所がリアルタイムで一覧表示されます。
                  </div>
                ) : (
                  dryRunItems.map((item) => {
                    const checked = !excludedIds.has(item.record.id);
                    return (
                      <div
                        key={item.record.id}
                        className={`bulk-diff-card ${checked ? '' : 'bulk-diff-unchecked'}`}
                      >
                        <label className="bulk-diff-head">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleItem(item.record.id)}
                          />
                          <span className="library-proto-no">
                            No.{item.record.protocolNumber}
                          </span>
                          <span className="bulk-diff-name">
                            {item.record.regimenName}
                          </span>
                          <span className="bulk-diff-count">
                            {item.matchCount}箇所
                          </span>
                        </label>
                        <div className="bulk-diff-snippets">
                          {item.snippets.slice(0, 4).map((sn, si) => (
                            <div key={si} className="bulk-diff-row">
                              <div className="bulk-diff-slide">
                                {sn.slideIndex > 0
                                  ? `Slide ${sn.slideIndex} (${sn.slideTitle})`
                                  : sn.slideTitle}
                              </div>
                              <div className="bulk-diff-before">− {sn.before}</div>
                              <div className="bulk-diff-after">+ {sn.after}</div>
                            </div>
                          ))}
                          {item.snippets.length > 4 && (
                            <div className="bulk-diff-more">
                              ほか {item.snippets.length - 4} 箇所...
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="bulk-history-wrap">
            {loadingBatches ? (
              <div className="library-empty">一括改訂履歴を読み込み中...</div>
            ) : batches.length === 0 ? (
              <div className="library-empty">
                まだ一括改訂の実行履歴はありません。
              </div>
            ) : (
              <div className="version-list">
                {batches.map((b) => (
                  <div key={b.id} className="version-item">
                    <div className="version-item-main">
                      <div className="version-item-top">
                        <strong>{b.summary}</strong>
                        <span className="category-tag">{b.affectedCount}件更新</span>
                        {b.rolledBackAt && (
                          <span
                            className="status-badge"
                            style={{ color: '#b45309', backgroundColor: '#fef3c7' }}
                          >
                            ロールバック済
                          </span>
                        )}
                      </div>
                      <div className="version-note">
                        実行日時: {new Date(b.executedAt).toLocaleString('ja-JP')}
                        {b.rolledBackAt
                          ? ` ／ ロールバック: ${new Date(b.rolledBackAt).toLocaleString('ja-JP')}`
                          : ''}
                      </div>
                    </div>
                    {canExecute && !b.rolledBackAt && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={executing}
                        onClick={() => handleRollback(b)}
                      >
                        一括ロールバック
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
