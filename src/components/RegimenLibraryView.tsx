import React, { useMemo, useState } from 'react';
import {
  REGIMEN_CATEGORIES,
  STATUS_META,
  type RegimenCategory,
  type RegimenRecord,
  type RegimenStatus,
  type UserProfile,
} from '../services/regimenRepository';
import type { LocalFolderState } from '../services/localFolderStorage';
import { SAMPLE_DECK_LIBRARY } from '../data/hospitalStandards';
import { auditAllRegimensLayout } from '../utils/layoutAudit';
import { IconCopy, IconEdit, IconPlus, IconTrash } from './Icons';

interface RegimenLibraryViewProps {
  records: RegimenRecord[];
  activeRecordId: string | null;
  loading: boolean;
  isCloud: boolean;
  profile: UserProfile | null;
  onOpenRecord: (rec: RegimenRecord) => void;
  onCreateFromTemplate: (templateId: string) => void;
  onDuplicateRecord: (rec: RegimenRecord) => void;
  onDeleteRecord: (rec: RegimenRecord) => void;
  onOpenHistory: (rec: RegimenRecord) => void;
  onOpenBulkPolicy: (familyParent?: RegimenRecord | null) => void;
  onOpenLayoutAudit: () => void;
  onOpenCombinationWizard: (baseRec: RegimenRecord | null, tab?: 'wizard' | 'ai_diff' | 'modules') => void;
  onRefresh: () => void;
  folderState: LocalFolderState;
  folderBusy: boolean;
  onConnectFolder: () => void;
  onReconnectFolder: () => void;
  onDisconnectFolder: () => void;
  onPushAllToFolder: () => void;
  onExportFullBackup: () => void;
  onImportBackupFiles: (files: FileList | null) => void;
}

export const RegimenLibraryView: React.FC<RegimenLibraryViewProps> = ({
  records,
  activeRecordId,
  loading,
  isCloud,
  profile,
  onOpenRecord,
  onCreateFromTemplate,
  onDuplicateRecord,
  onDeleteRecord,
  onOpenHistory,
  onOpenBulkPolicy,
  onOpenLayoutAudit,
  onOpenCombinationWizard,
  onRefresh,
  folderState,
  folderBusy,
  onConnectFolder,
  onReconnectFolder,
  onDisconnectFolder,
  onPushAllToFolder,
  onExportFullBackup,
  onImportBackupFiles,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | RegimenCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RegimenStatus>('all');
  const [showNewMenu, setShowNewMenu] = useState(false);

  const canEdit = !isCloud || profile?.role === 'admin' || profile?.role === 'editor';
  const canDelete = !isCloud || profile?.role === 'admin';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.protocolNumber.toLowerCase().includes(q) ||
        r.regimenName.toLowerCase().includes(q) ||
        r.cancerType.toLowerCase().includes(q) ||
        r.sourceDocument.toLowerCase().includes(q)
      );
    });
  }, [records, search, categoryFilter, statusFilter]);

  const counts = useMemo(() => {
    return {
      total: records.length,
      approved: records.filter((r) => r.status === 'approved').length,
      review: records.filter((r) => r.status === 'review').length,
      draft: records.filter((r) => r.status === 'draft').length,
    };
  }, [records]);

  const childCountByParentId = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      if (r.parentRegimenId) {
        map.set(r.parentRegimenId, (map.get(r.parentRegimenId) ?? 0) + 1);
      }
    }
    return map;
  }, [records]);

  const layoutAuditCount = useMemo(
    () => auditAllRegimensLayout(records).issues.length,
    [records]
  );

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(
        d.getDate()
      ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
      ).padStart(2, '0')}`;
    } catch {
      return iso;
    }
  };

  return (
    <div className="library-shell">
      <div className="library-container">
        {/* Top summary cards */}
        <div className="library-header-row">
          <div>
            <h1 className="library-title">院内レジメン管理一覧</h1>
            <p className="library-subtitle">
              {isCloud
                ? 'Supabase（PostgreSQL + RLS）でチーム共有・バージョン管理中'
                : folderState.connected
                ? `完全オフライン・院内共有フォルダ直接保存モード（接続先: ${folderState.folderName}）`
                : '完全オフライン・ローカルモード（下のバーから院内共有フォルダを接続するとJSONファイルへ直接保存できます）'}
            </p>
          </div>

          <div className="library-head-actions">
            {isCloud && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onExportFullBackup}
                disabled={folderBusy}
                title="ローカル版（単一HTML）へそのまま取り込める全件バックアップJSONをダウンロード"
              >
                <span>ローカル移行用出力</span>
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onOpenCombinationWizard(null, 'modules')}
                title="併用療法ビルダーで使う院内カスタム薬剤モジュールを管理"
              >
                <span>併用モジュール管理</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onOpenLayoutAudit}
              title="全レジメンのスライドはみ出し・高密度テーブルを一括診断して修正"
            >
              <span>レイアウト診断</span>
              {layoutAuditCount > 0 && (
                <span className="audit-nav-pill">{layoutAuditCount}</span>
              )}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onOpenBulkPolicy(null)}
              title="院内規定変更に伴う全レジメン一括置換・デザイン統一・ロールバック"
            >
              <span>全レジメン一括改訂</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onRefresh}
              disabled={loading}
            >
              {loading ? '読込中...' : '再読込'}
            </button>
            {canEdit && (
              <div className="new-regimen-dropdown-wrap">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowNewMenu((v) => !v)}
                >
                  <IconPlus size={15} />
                  <span>新規レジメン作成</span>
                </button>
                {showNewMenu && (
                  <div
                    className="new-regimen-menu"
                    onMouseLeave={() => setShowNewMenu(false)}
                  >
                    <div className="new-regimen-menu-title">
                      ベースにする院内テンプレートを選択
                    </div>
                    {SAMPLE_DECK_LIBRARY.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setShowNewMenu(false);
                          onCreateFromTemplate(tpl.id);
                        }}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Local Shared Folder Direct-Sync Bar (Offline Hospital Mode) */}
        {!isCloud && (
          <div
            className={`local-folder-bar ${
              folderState.connected ? 'connected' : ''
            }`}
          >
            <div className="local-folder-info">
              <div className="local-folder-title-row">
                <span
                  className={`folder-status-dot ${
                    folderState.connected ? 'on' : 'off'
                  }`}
                />
                <strong>
                  {folderState.connected
                    ? `院内共有フォルダ接続中：${folderState.folderName}`
                    : '院内共有フォルダ連携（外部通信ゼロ・サーバー不要）'}
                </strong>
                {folderState.connected && folderState.lastSyncedAt && (
                  <span className="local-folder-sync-time">
                    最終同期: {formatDate(folderState.lastSyncedAt)}
                  </span>
                )}
              </div>
              <p className="local-folder-desc">
                {folderState.connected
                  ? '保存・削除・改訂履歴・一括改訂が共有フォルダ内の JSON ファイルへ直接書き込まれます（別端末の更新を検知する上書き防止ガード有効）。'
                  : '共有フォルダ（data フォルダまたは配布キットフォルダ）を選ぶと、全レジメンJSONを直接読み書きできます。'}
              </p>
            </div>

            <div className="local-folder-actions">
              {folderState.supported ? (
                <>
                  {!folderState.connected && folderState.lastSavedFolderName && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={onReconnectFolder}
                      disabled={folderBusy}
                    >
                      前回のフォルダ（{folderState.lastSavedFolderName}）に再接続
                    </button>
                  )}
                  <button
                    type="button"
                    className={
                      folderState.connected
                        ? 'btn btn-secondary'
                        : 'btn btn-primary'
                    }
                    onClick={onConnectFolder}
                    disabled={folderBusy}
                  >
                    {folderBusy
                      ? '処理中...'
                      : folderState.connected
                      ? 'フォルダ変更'
                      : '共有フォルダを選択して接続'}
                  </button>
                  {folderState.connected && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={onPushAllToFolder}
                        disabled={folderBusy}
                        title="現在一覧に表示されている全レジメンを共有フォルダへ一括書き出し"
                      >
                        全件をフォルダへ書出
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={onDisconnectFolder}
                        disabled={folderBusy}
                      >
                        接続解除
                      </button>
                    </>
                  )}
                </>
              ) : (
                <span className="local-folder-compat-note">
                  ※このブラウザではフォルダ直接書込非対応のため、Edge / Chrome または下の読込・バックアップをご利用ください
                </span>
              )}

              <label
                className="btn btn-secondary"
                title="共有フォルダ内のJSONを一括読み込み（全ブラウザ対応）"
              >
                <span>フォルダ読込</span>
                <input
                  type="file"
                  multiple
                  hidden
                  {...({ webkitdirectory: '', directory: '' } as Record<
                    string,
                    string
                  >)}
                  onChange={(e) => {
                    onImportBackupFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              <label
                className="btn btn-secondary"
                title="バックアップJSON（regimen-studio-backup-*.json）から一括復元"
              >
                <span>バックアップ復元</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(e) => {
                    onImportBackupFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onExportFullBackup}
                disabled={folderBusy}
                title="全レジメン＋履歴を1つのJSONファイルにバックアップ保存"
              >
                全件バックアップ保存
              </button>
            </div>
          </div>
        )}

        {/* KPI summary */}
        <div className="library-kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">登録レジメン総数</span>
            <strong className="kpi-value">{counts.total}</strong>
          </div>
          <div className="kpi-card kpi-approved">
            <span className="kpi-label">承認済</span>
            <strong className="kpi-value">{counts.approved}</strong>
          </div>
          <div className="kpi-card kpi-review">
            <span className="kpi-label">確認中（レビュー）</span>
            <strong className="kpi-value">{counts.review}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">下書き</span>
            <strong className="kpi-value">{counts.draft}</strong>
          </div>
        </div>

        {/* Filter bar */}
        <div className="library-filter-bar">
          <input
            type="search"
            className="text-input library-search"
            placeholder="プロトコール番号・レジメン名・がん種で検索..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="select-input library-filter-select"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | RegimenCategory)
            }
          >
            <option value="all">全診療科・領域</option>
            {REGIMEN_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="select-input library-filter-select"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | RegimenStatus)
            }
          >
            <option value="all">全ステータス</option>
            {(Object.keys(STATUS_META) as RegimenStatus[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_META[st].label}
              </option>
            ))}
          </select>
        </div>

        {/* Regimen Table */}
        <div className="library-table-card">
          {filtered.length === 0 ? (
            <div className="library-empty">
              条件に一致するレジメンがありません。「新規レジメン作成」から登録してください。
            </div>
          ) : (
            <table className="library-table">
              <thead>
                <tr>
                  <th style={{ width: 110 }}>No.</th>
                  <th>レジメン名 / 対象がん種</th>
                  <th style={{ width: 92 }}>領域</th>
                  <th style={{ width: 96 }}>状態</th>
                  <th style={{ width: 76 }}>版 / 枚</th>
                  <th style={{ width: 145 }}>最終更新</th>
                  <th style={{ width: 290 }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((rec) => {
                  const st = STATUS_META[rec.status];
                  const isActive = rec.id === activeRecordId;
                  const childCount = childCountByParentId.get(rec.id) ?? 0;
                  return (
                    <tr
                      key={rec.id}
                      className={isActive ? 'library-row-active' : ''}
                    >
                      <td className="library-proto-no">
                        No.{rec.protocolNumber}
                      </td>
                      <td>
                        <div className="library-regimen-name">
                          <span>{rec.regimenName}</span>
                          {rec.parentProtocolNumber && (
                            <span className="family-badge parent-ref">
                              派生元: No.{rec.parentProtocolNumber}
                            </span>
                          )}
                          {childCount > 0 && (
                            <button
                              type="button"
                              className="family-badge child-ref"
                              title="この親レジメンと派生併用レジメンだけをまとめて一括改訂"
                              onClick={() => onOpenBulkPolicy(rec)}
                            >
                              派生 {childCount}件（連動改訂）
                            </button>
                          )}
                        </div>
                        <div className="library-regimen-sub">
                          {rec.cancerType || '対象がん種未設定'}
                          {rec.changeNote ? ` ／ ${rec.changeNote}` : ''}
                        </div>
                      </td>
                      <td>
                        <span className="category-tag">{rec.category}</span>
                      </td>
                      <td>
                        <span
                          className="status-badge"
                          style={{ color: st.color, backgroundColor: st.bg }}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="library-meta-cell">
                        v{rec.version} / {rec.deck.slides.length}枚
                      </td>
                      <td className="library-date-cell">
                        {formatDate(rec.updatedAt)}
                      </td>
                      <td>
                        <div className="library-row-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onOpenRecord(rec)}
                          >
                            <IconEdit size={12} />
                            <span>開く</span>
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              title="このレジメンをベースに薬剤を追加して新規併用レジメンを作成"
                              onClick={() => onOpenCombinationWizard(rec, 'wizard')}
                            >
                              ＋併用作成
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onOpenHistory(rec)}
                          >
                            履歴
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              className="icon-btn"
                              title="複製"
                              onClick={() => onDuplicateRecord(rec)}
                            >
                              <IconCopy size={14} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="削除"
                              onClick={() => onDeleteRecord(rec)}
                            >
                              <IconTrash size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
