import React, { useMemo, useState } from 'react';
import type { SlideKind } from '../types/regimen';
import type { RegimenRecord } from '../services/regimenRepository';
import {
  applyLayoutOptimizationToDeck,
  auditAllRegimensLayout,
  SLIDE_KIND_LABELS,
  type LayoutAuditIssue,
  type LayoutSeverity,
} from '../utils/layoutAudit';

interface LayoutAuditModalProps {
  records: RegimenRecord[];
  canEdit: boolean;
  onClose: () => void;
  onJumpToSlide: (record: RegimenRecord, slideIndex: number) => void;
  onBatchOptimize: (
    updates: {
      record: RegimenRecord;
      nextDeck: RegimenRecord['deck'];
      changedSlides: number;
      changeNote?: string;
    }[]
  ) => Promise<void>;
}

export const LayoutAuditModal: React.FC<LayoutAuditModalProps> = ({
  records,
  canEdit,
  onClose,
  onJumpToSlide,
  onBatchOptimize,
}) => {
  const [auditTab, setAuditTab] = useState<'overflow' | 'empty'>('overflow');
  const [severityFilter, setSeverityFilter] = useState<'all' | LayoutSeverity>('all');
  const [kindFilter, setKindFilter] = useState<'all' | SlideKind>('all');
  const [search, setSearch] = useState('');
  const [applying, setApplying] = useState(false);

  const summary = useMemo(() => auditAllRegimensLayout(records), [records]);

  const recordById = useMemo(
    () => new Map(records.map((r) => [r.id, r])),
    [records]
  );

  const filteredEmpty = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summary.emptySlides.filter((it) => {
      if (!q) return true;
      return (
        it.protocolNumber.toLowerCase().includes(q) ||
        it.regimenName.toLowerCase().includes(q) ||
        it.slideTitle.toLowerCase().includes(q) ||
        it.reason.toLowerCase().includes(q) ||
        it.previewText.toLowerCase().includes(q)
      );
    });
  }, [summary.emptySlides, search]);

  const handleBatchDeleteEmpty = async () => {
    const byRec = new Map<string, Set<number>>();
    for (const em of filteredEmpty) {
      const set = byRec.get(em.recordId) ?? new Set<number>();
      set.add(em.slideIndex);
      byRec.set(em.recordId, set);
    }
    const updates: {
      record: RegimenRecord;
      nextDeck: RegimenRecord['deck'];
      changedSlides: number;
      changeNote?: string;
    }[] = [];
    for (const [recId, idxSet] of byRec.entries()) {
      const rec = recordById.get(recId);
      if (!rec) continue;
      const kept = rec.deck.slides.filter((_, idx) => !idxSet.has(idx));
      if (kept.length === 0 || kept.length === rec.deck.slides.length) continue;
      const removed = rec.deck.slides.length - kept.length;
      updates.push({
        record: rec,
        nextDeck: { ...rec.deck, slides: kept },
        changedSlides: removed,
        changeNote: `[空スライド整理] 無意味・画像抜けスライド ${removed} 枚を削除`,
      });
    }
    if (updates.length === 0) return;
    const totalRemoved = updates.reduce((s, u) => s + u.changedSlides, 0);
    const ok = window.confirm(
      `検出された ${updates.length} レジメンの空・ダミースライド計 ${totalRemoved} 枚を削除して保存しますか？\n（改訂履歴に直前の版が残るため復元可能です）`
    );
    if (!ok) return;
    setApplying(true);
    try {
      await onBatchOptimize(updates);
    } finally {
      setApplying(false);
    }
  };

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summary.issues.filter((it) => {
      if (severityFilter !== 'all' && it.severity !== severityFilter) return false;
      if (kindFilter !== 'all' && it.slideKind !== kindFilter) return false;
      if (!q) return true;
      return (
        it.protocolNumber.toLowerCase().includes(q) ||
        it.regimenName.toLowerCase().includes(q) ||
        it.slideTitle.toLowerCase().includes(q) ||
        it.reason.toLowerCase().includes(q)
      );
    });
  }, [summary.issues, severityFilter, kindFilter, search]);

  const handleBatchOptimizeClick = async () => {
    const byRec = new Map<string, LayoutAuditIssue[]>();
    for (const issue of filteredIssues) {
      const list = byRec.get(issue.recordId) ?? [];
      list.push(issue);
      byRec.set(issue.recordId, list);
    }

    const updates: {
      record: RegimenRecord;
      nextDeck: RegimenRecord['deck'];
      changedSlides: number;
    }[] = [];

    for (const [recId, list] of byRec.entries()) {
      const rec = recordById.get(recId);
      if (!rec) continue;
      const idxSet = new Set(list.map((i) => i.slideIndex));
      const idxMap = new Map(list.map((i) => [i.slideIndex, i]));
      const { nextDeck, changedCount } = applyLayoutOptimizationToDeck(
        rec.deck,
        idxSet,
        idxMap
      );
      if (changedCount > 0) {
        updates.push({ record: rec, nextDeck, changedSlides: changedCount });
      }
    }

    if (updates.length === 0) {
      window.alert('表示中の対象スライドはすでに最適化済みです。');
      return;
    }

    const totalSlidesToUpdate = updates.reduce((s, u) => s + u.changedSlides, 0);
    const ok = window.confirm(
      `表示中の ${updates.length} レジメン（${totalSlidesToUpdate} スライド）に、compact / dense 切替および最適文字サイズ倍率を一括保存します。\n（各レジメンの改訂履歴にも自動保存されます）\n\n実行しますか？`
    );
    if (!ok) return;

    setApplying(true);
    try {
      await onBatchOptimize(updates);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-wide layout-audit-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2>全レジメン レイアウトはみ出し診断</h2>
            <p className="modal-subtitle">
              全 {summary.totalRegimens} レジメン（{summary.totalSlides} スライド）の情報量と収容率を自動点検します。エディタ表示・PPTX出力ともに自動フィット保護が有効です。
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="audit-kpi-strip">
          <div className="audit-kpi">
            <span>点検スライド総数</span>
            <strong>{summary.totalSlides} 枚</strong>
          </div>
          <div className="audit-kpi audit-kpi-high">
            <span>大幅超過（長文表・多行）</span>
            <strong>{summary.highCount} 枚</strong>
          </div>
          <div className="audit-kpi audit-kpi-med">
            <span>軽微超過（やや過密）</span>
            <strong>{summary.mediumCount} 枚</strong>
          </div>
          <div
            className={`audit-kpi ${
              summary.emptySlides.length > 0 ? 'audit-kpi-high' : 'audit-kpi-ok'
            }`}
            style={{ cursor: 'pointer' }}
            onClick={() => setAuditTab('empty')}
          >
            <span>空・画像抜けスライド</span>
            <strong>{summary.emptySlides.length} 枚</strong>
          </div>
        </div>

        {/* Mode Tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <button
            type="button"
            className={`btn btn-sm ${
              auditTab === 'overflow' ? 'btn-primary' : 'btn-secondary'
            }`}
            onClick={() => setAuditTab('overflow')}
          >
            はみ出し・過密診断 ({summary.issues.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${
              auditTab === 'empty' ? 'btn-primary' : 'btn-secondary'
            }`}
            onClick={() => setAuditTab('empty')}
          >
            空・画像抜け・ダミー検出 ({summary.emptySlides.length})
          </button>
        </div>

        {/* Filters */}
        <div className="audit-filter-row">
          <input
            type="search"
            className="text-input"
            placeholder="プロトコール番号・レジメン名・スライド名で絞り込み..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="select-input"
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as 'all' | LayoutSeverity)
            }
          >
            <option value="all">全レベル ({summary.issues.length})</option>
            <option value="high">大幅超過のみ ({summary.highCount})</option>
            <option value="medium">軽微超過のみ ({summary.mediumCount})</option>
          </select>
          <select
            className="select-input"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'all' | SlideKind)}
          >
            <option value="all">全テンプレート</option>
            {(Object.keys(SLIDE_KIND_LABELS) as SlideKind[]).map((k) => (
              <option key={k} value={k}>
                {SLIDE_KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        {/* Issue List */}
        <div className="audit-list-wrap">
          {auditTab === 'empty' ? (
            filteredEmpty.length === 0 ? (
              <div className="library-empty">
                空スライド・画像抜け・リンク用ダミースライドは 0 件です。すべて健全です！
              </div>
            ) : (
              <table className="library-table audit-table">
                <thead>
                  <tr>
                    <th style={{ width: 88 }}>No.</th>
                    <th>レジメン / 対象スライド</th>
                    <th style={{ width: 120 }}>テンプレート</th>
                    <th>検出理由・中身プレビュー</th>
                    <th style={{ width: 115 }}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmpty.map((em) => {
                    const rec = recordById.get(em.recordId);
                    return (
                      <tr key={em.key}>
                        <td className="mono-cell">{em.protocolNumber}</td>
                        <td>
                          <div className="audit-reg-name">{em.regimenName}</div>
                          <div className="audit-slide-sub">
                            スライド {em.slideIndex + 1}：{em.slideTitle}
                          </div>
                        </td>
                        <td>
                          <span className="audit-kind-tag">
                            {SLIDE_KIND_LABELS[em.slideKind]}
                          </span>
                        </td>
                        <td>
                          <div className="audit-reason">{em.reason}</div>
                          <div className="audit-slide-sub">
                            {em.previewText}
                          </div>
                        </td>
                        <td>
                          {rec && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => onJumpToSlide(rec, em.slideIndex)}
                            >
                              開いて確認
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          ) : filteredIssues.length === 0 ? (
            <div className="library-empty">
              条件に一致するはみ出し要注意スライドはありません。すべて収容良好です。
            </div>
          ) : (
            <table className="library-table audit-table">
              <thead>
                <tr>
                  <th style={{ width: 88 }}>No.</th>
                  <th>レジメン / 対象スライド</th>
                  <th style={{ width: 112 }}>テンプレート</th>
                  <th style={{ width: 120 }}>推定超過</th>
                  <th style={{ width: 185 }}>原因・推奨設定</th>
                  <th style={{ width: 115 }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredIssues.map((it) => {
                  const rec = recordById.get(it.recordId);
                  return (
                    <tr key={it.key}>
                      <td className="mono-cell">{it.protocolNumber}</td>
                      <td>
                        <div className="audit-reg-name">{it.regimenName}</div>
                        <div className="audit-slide-sub">
                          スライド {it.slideIndex + 1}：{it.slideTitle}
                        </div>
                      </td>
                      <td>
                        <span className="audit-kind-tag">
                          {SLIDE_KIND_LABELS[it.slideKind]}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`audit-sev-badge ${
                            it.severity === 'high' ? 'sev-high' : 'sev-med'
                          }`}
                        >
                          {it.severity === 'high' ? '大幅' : '軽微'} +{it.overflowPct}%
                        </span>
                      </td>
                      <td>
                        <div className="audit-reason">{it.reason}</div>
                        <div className="audit-rec">
                          推奨倍率: {Math.round(it.recommendedFontScale * 100)}%
                          {it.canEnableCompact ? ' / compact' : ''}
                          {it.canEnableDense ? ' / dense' : ''}
                        </div>
                      </td>
                      <td>
                        {rec && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onJumpToSlide(rec, it.slideIndex)}
                          >
                            開いて確認
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="modal-footer audit-footer">
          <div className="audit-footer-hint">
            ※ 画面表示・PPTX出力は自動フィット済みですが、一括最適化で各レジメンに最適倍率・compact/dense設定を保存しておくと編集時も安定します。
          </div>
          <div className="audit-footer-btns">
            {canEdit && auditTab === 'overflow' && filteredIssues.length > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleBatchOptimizeClick}
                disabled={applying}
              >
                {applying
                  ? '一括最適化を保存中...'
                  : `表示中の ${filteredIssues.length} 枚へ最適設定を一括保存`}
              </button>
            )}
            {canEdit && auditTab === 'empty' && filteredEmpty.length > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleBatchDeleteEmpty}
                disabled={applying}
              >
                {applying
                  ? '削除保存中...'
                  : `表示中の空スライド ${filteredEmpty.length} 枚を一括削除`}
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              閉じる
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
