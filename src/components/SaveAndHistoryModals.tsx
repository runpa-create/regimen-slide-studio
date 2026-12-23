import React, { useState } from 'react';
import {
  REGIMEN_CATEGORIES,
  STATUS_META,
  type RegimenCategory,
  type RegimenStatus,
  type RegimenVersionRecord,
  type UserRole,
} from '../services/regimenRepository';

interface SaveRegimenModalProps {
  protocolNumber: string;
  regimenName: string;
  initialCategory: RegimenCategory;
  initialStatus: RegimenStatus;
  currentVersion: number;
  isCloud: boolean;
  userRole: UserRole;
  saving: boolean;
  onClose: () => void;
  onConfirm: (opts: {
    category: RegimenCategory;
    status: RegimenStatus;
    changeNote: string;
  }) => void;
}

export const SaveRegimenModal: React.FC<SaveRegimenModalProps> = ({
  protocolNumber,
  regimenName,
  initialCategory,
  initialStatus,
  currentVersion,
  isCloud,
  userRole,
  saving,
  onClose,
  onConfirm,
}) => {
  const [category, setCategory] = useState<RegimenCategory>(initialCategory);
  const [status, setStatus] = useState<RegimenStatus>(initialStatus);
  const [changeNote, setChangeNote] = useState('');

  const canApprove = !isCloud || userRole === 'admin';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>
            {isCloud ? 'Supabase へレジメンを保存' : 'レジメンを保存（ローカル管理）'}
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            閉じる
          </button>
        </div>

        <div className="json-panel-info" style={{ marginBottom: 14 }}>
          <strong>
            No.{protocolNumber} {regimenName}
          </strong>
          （保存すると <strong>v{currentVersion + 1}</strong> として改訂履歴が自動記録されます）
        </div>

        <div className="field-row">
          <label className="field-label">診療科・領域</label>
          <select
            className="select-input"
            value={category}
            onChange={(e) => setCategory(e.target.value as RegimenCategory)}
          >
            {REGIMEN_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="field-row">
          <label className="field-label">承認ステータス</label>
          <select
            className="select-input"
            value={status}
            onChange={(e) => setStatus(e.target.value as RegimenStatus)}
          >
            <option value="draft">下書き（編集中）</option>
            <option value="review">確認中（レビュー依頼）</option>
            <option value="approved" disabled={!canApprove}>
              承認済{!canApprove ? '（管理者のみ）' : ''}
            </option>
            <option value="archived" disabled={!canApprove}>
              旧版・アーカイブ{!canApprove ? '（管理者のみ）' : ''}
            </option>
          </select>
        </div>

        <div className="field-row">
          <label className="field-label">改訂メモ（変更理由・参照ガイド版など）</label>
          <input
            className="text-input"
            placeholder="例: 適正使用ガイド2026年改訂版を反映・前投薬見直し"
            value={changeNote}
            onChange={(e) => setChangeNote(e.target.value)}
          />
        </div>

        <div className="json-actions" style={{ marginTop: 14 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            キャンセル
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={() => onConfirm({ category, status, changeNote })}
          >
            {saving ? '保存中...' : isCloud ? 'クラウドへ保存' : '保存する'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface VersionHistoryModalProps {
  title: string;
  versions: RegimenVersionRecord[];
  loading: boolean;
  onClose: () => void;
  onRestore: (ver: RegimenVersionRecord) => void;
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  title,
  versions,
  loading,
  onClose,
  onRestore,
}) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 600 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>改訂履歴 — {title}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            閉じる
          </button>
        </div>

        {loading ? (
          <div className="library-empty">履歴を読み込み中...</div>
        ) : versions.length === 0 ? (
          <div className="library-empty">
            まだ改訂履歴がありません。「保存」を実行すると自動でバージョン履歴が記録されます。
          </div>
        ) : (
          <div className="version-list">
            {versions.map((v) => {
              const st = STATUS_META[v.status] ?? STATUS_META.draft;
              return (
                <div key={v.id} className="version-item">
                  <div className="version-item-main">
                    <div className="version-item-top">
                      <strong>v{v.version}</strong>
                      <span
                        className="status-badge"
                        style={{ color: st.color, backgroundColor: st.bg }}
                      >
                        {st.label}
                      </span>
                      <span className="version-date">
                        {new Date(v.savedAt).toLocaleString('ja-JP')}
                      </span>
                    </div>
                    <div className="version-note">
                      {v.changeNote || '改訂メモなし'}（{v.deck.slides.length}枚）
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onRestore(v)}
                  >
                    この版を復元
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
