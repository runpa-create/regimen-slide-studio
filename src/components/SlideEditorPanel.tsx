import React from 'react';
import type {
  AdverseEventTableSlide,
  BadgeTablesSlide,
  CriteriaListSlide,
  DoseMatrixSlide,
  FlowchartGuideSlide,
  InfoNoticeSlide,
  InfusionScheduleSlide,
  NotesAndTableSlide,
  RegimenOverviewSlide,
  RegimenSlide,
} from '../types/regimen';
import { SLIDE_TEMPLATES } from '../types/regimen';
import { HOSPITAL_SUPPORTIVE_PRESETS } from '../data/hospitalStandards';
import {
  IconArrowDown,
  IconArrowUp,
  IconPlus,
  IconTrash,
  IconUpload,
} from './Icons';

interface SlideEditorPanelProps {
  slide: RegimenSlide;
  onChange: (updated: RegimenSlide) => void;
  onDuplicateForNextCourse?: () => void;
}

const COURSE_BADGE_PRESETS = [
  { label: 'なし', value: '' },
  { label: '1コース目', value: '1コース目' },
  { label: '2コース目', value: '2コース目' },
  { label: '2コース目以降', value: '2コース目以降' },
  { label: '3コース目以降', value: '3コース目以降' },
  { label: 'day 1', value: '〔day 1〕' },
  { label: 'day 8', value: '〔day 8〕' },
  { label: 'アレルギー対策', value: '〔エルプラットアレルギー対策時〕' },
  { label: 'IR対策時', value: '〔Infusion reaction対策時〕' },
];

export const SlideEditorPanel: React.FC<SlideEditorPanelProps> = ({
  slide,
  onChange,
  onDuplicateForNextCourse,
}) => {
  const templateMeta = SLIDE_TEMPLATES.find((t) => t.kind === slide.kind);
  const isCourseSplittable =
    slide.kind === 'regimen_overview' || slide.kind === 'infusion_schedule';

  return (
    <div className="inspector-scroll">
      <section className="panel-section">
        <div className="template-pill">{templateMeta?.label ?? slide.kind}</div>
        <div className="field-row">
          <label className="field-label">スライドタイトル</label>
          <input
            type="text"
            className="text-input"
            value={slide.title}
            onChange={(e) => onChange({ ...slide, title: e.target.value })}
          />
        </div>
        <div className="field-row">
          <label className="field-label">タイトル補足（【 】の外側）</label>
          <input
            type="text"
            className="text-input"
            placeholder="例: （FOLFIRI 療法 ①）"
            value={slide.titleSuffix ?? ''}
            onChange={(e) =>
              onChange({ ...slide, titleSuffix: e.target.value })
            }
          />
        </div>
        <div className="field-row">
          <label className="field-label">コース区分バッジ（右上表示・任意）</label>
          <input
            type="text"
            className="text-input"
            placeholder="例: 1コース目 / 2コース目以降 / 3コース目以降"
            value={slide.courseBadge ?? ''}
            onChange={(e) =>
              onChange({
                ...slide,
                courseBadge: e.target.value || undefined,
              })
            }
          />
          <div className="badge-preset-row">
            {COURSE_BADGE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className={`badge-chip ${(slide.courseBadge ?? '') === p.value ? 'active' : ''}`}
                onClick={() =>
                  onChange({
                    ...slide,
                    courseBadge: p.value || undefined,
                  })
                }
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        {isCourseSplittable && onDuplicateForNextCourse && (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }}
            onClick={onDuplicateForNextCourse}
          >
            <IconPlus size={14} />
            <span>次コース用スライドを複製して作成</span>
          </button>
        )}
        <div className="field-row font-scale-box">
          <div className="font-scale-head">
            <label className="field-label" style={{ marginBottom: 0 }}>
              収容・文字サイズ倍率
            </label>
            <span className="font-scale-val">
              {typeof slide.fontScale === 'number'
                ? `手動 ${Math.round(slide.fontScale * 100)}%`
                : '自動フィット（はみ出し防止）'}
            </span>
          </div>
          <div className="font-scale-controls">
            <input
              type="range"
              min={55}
              max={115}
              step={5}
              value={Math.round((slide.fontScale ?? 1) * 100)}
              onChange={(e) =>
                onChange({
                  ...slide,
                  fontScale: Number(e.target.value) / 100,
                })
              }
            />
            {typeof slide.fontScale === 'number' && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onChange({ ...slide, fontScale: undefined })}
              >
                自動に戻す
              </button>
            )}
          </div>
        </div>
        <div className="markup-hint">
          強調タグ: <code>{'{red:赤}'}</code> <code>{'{blue:青}'}</code>{' '}
          <code>{'{green:緑}'}</code> <code>{'{u:下線}'}</code>{' '}
          <code>{'{blue-u:青下線}'}</code>
        </div>
      </section>

      {slide.kind === 'regimen_overview' && (
        <RegimenOverviewEditor slide={slide} onChange={onChange} />
      )}
      {slide.kind === 'infusion_schedule' && (
        <InfusionScheduleEditor slide={slide} onChange={onChange} />
      )}
      {slide.kind === 'criteria_list' && (
        <CriteriaListEditor slide={slide} onChange={onChange} />
      )}
      {slide.kind === 'badge_tables' && (
        <BadgeTablesEditor slide={slide} onChange={onChange} />
      )}
      {slide.kind === 'flowchart_guide' && (
        <FlowchartGuideEditor slide={slide} onChange={onChange} />
      )}
      {slide.kind === 'adverse_event_table' && (
        <AdverseEventTableEditor slide={slide} onChange={onChange} />
      )}
      {slide.kind === 'notes_and_table' && (
        <NotesAndTableEditor slide={slide} onChange={onChange} />
      )}
      {slide.kind === 'dose_matrix' && (
        <DoseMatrixEditor slide={slide} onChange={onChange} />
      )}
      {slide.kind === 'info_notice' && (
        <InfoNoticeEditor slide={slide} onChange={onChange} />
      )}
    </div>
  );
};

/* ---------- 1. Regimen Overview Editor ---------- */
const RegimenOverviewEditor: React.FC<{
  slide: RegimenOverviewSlide;
  onChange: (s: RegimenOverviewSlide) => void;
}> = ({ slide, onChange }) => {
  return (
    <>
      <section className="panel-section">
        <div className="section-head-row">
          <h3 className="panel-heading">投与薬剤グループ</h3>
          <button
            type="button"
            className="btn-mini"
            onClick={() =>
              onChange({
                ...slide,
                groups: [
                  ...slide.groups,
                  {
                    dayLabel: 'day 1',
                    showBrace: false,
                    drugs: [
                      {
                        name: '新規薬剤',
                        dose: '100mg/m²',
                        duration: '60 分',
                        route: '点滴静注',
                      },
                    ],
                  },
                ],
              })
            }
          >
            <IconPlus size={12} /> グループ追加
          </button>
        </div>

        {slide.groups.map((grp, gi) => (
          <div key={gi} className="subcard">
            <div className="subcard-head">
              <strong>グループ {gi + 1}</strong>
              <div className="subcard-actions">
                <input
                  type="text"
                  className="text-input input-xs"
                  value={grp.dayLabel}
                  onChange={(e) => {
                    const groups = slide.groups.map((g, i) =>
                      i === gi ? { ...g, dayLabel: e.target.value } : g
                    );
                    onChange({ ...slide, groups });
                  }}
                />
                {slide.groups.length > 1 && (
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() =>
                      onChange({
                        ...slide,
                        groups: slide.groups.filter((_, i) => i !== gi),
                      })
                    }
                  >
                    <IconTrash size={13} />
                  </button>
                )}
              </div>
            </div>

            {grp.drugs.map((drug, di) => (
              <div key={di} className="drug-edit-grid">
                <input
                  className="text-input"
                  placeholder="薬剤名"
                  value={drug.name}
                  onChange={(e) => {
                    const groups = slide.groups.map((g, i) =>
                      i === gi
                        ? {
                            ...g,
                            drugs: g.drugs.map((d, j) =>
                              j === di ? { ...d, name: e.target.value } : d
                            ),
                          }
                        : g
                    );
                    onChange({ ...slide, groups });
                  }}
                />
                <input
                  className="text-input"
                  placeholder="用量"
                  value={drug.dose}
                  onChange={(e) => {
                    const groups = slide.groups.map((g, i) =>
                      i === gi
                        ? {
                            ...g,
                            drugs: g.drugs.map((d, j) =>
                              j === di ? { ...d, dose: e.target.value } : d
                            ),
                          }
                        : g
                    );
                    onChange({ ...slide, groups });
                  }}
                />
                <input
                  className="text-input"
                  placeholder="投与時間"
                  value={drug.duration}
                  onChange={(e) => {
                    const groups = slide.groups.map((g, i) =>
                      i === gi
                        ? {
                            ...g,
                            drugs: g.drugs.map((d, j) =>
                              j === di ? { ...d, duration: e.target.value } : d
                            ),
                          }
                        : g
                    );
                    onChange({ ...slide, groups });
                  }}
                />
                <div className="drug-edit-route-row">
                  <input
                    className="text-input"
                    placeholder="経路"
                    value={drug.route}
                    onChange={(e) => {
                      const groups = slide.groups.map((g, i) =>
                        i === gi
                          ? {
                              ...g,
                              drugs: g.drugs.map((d, j) =>
                                j === di ? { ...d, route: e.target.value } : d
                              ),
                            }
                          : g
                      );
                      onChange({ ...slide, groups });
                    }}
                  />
                  {grp.drugs.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => {
                        const groups = slide.groups.map((g, i) =>
                          i === gi
                            ? {
                                ...g,
                                drugs: g.drugs.filter((_, j) => j !== di),
                              }
                            : g
                        );
                        onChange({ ...slide, groups });
                      }}
                    >
                      <IconTrash size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}

            <button
              type="button"
              className="btn-mini"
              onClick={() => {
                const groups = slide.groups.map((g, i) =>
                  i === gi
                    ? {
                        ...g,
                        drugs: [
                          ...g.drugs,
                          { name: '薬剤', dose: '', duration: '', route: '点滴静注' },
                        ],
                      }
                    : g
                );
                onChange({ ...slide, groups });
              }}
            >
              <IconPlus size={12} /> 薬剤行を追加
            </button>
          </div>
        ))}
      </section>

      <section className="panel-section">
        <div className="section-head-row">
          <h3 className="panel-heading">コース表・フッター</h3>
          <button
            type="button"
            className="btn-mini"
            onClick={() =>
              onChange({
                ...slide,
                scheduleRows: [
                  ...slide.scheduleRows,
                  {
                    label: '薬剤名',
                    marks: slide.scheduleDays.map((_, i) => (i === 0 ? '↓' : '')),
                  },
                ],
              })
            }
          >
            <IconPlus size={12} /> 投与行を追加
          </button>
        </div>
        <div className="field-row">
          <label className="field-label">
            日程列（カンマ区切り・多投与日例: 1, 8, 15, ・・・, 21）
          </label>
          <input
            className="text-input"
            value={slide.scheduleDays.join(', ')}
            onChange={(e) => {
              const nextDays = e.target.value.split(',').map((s) => s.trim());
              const nextRows = slide.scheduleRows.map((r) => ({
                ...r,
                marks: nextDays.map((_, i) => r.marks[i] ?? ''),
              }));
              onChange({
                ...slide,
                scheduleDays: nextDays,
                scheduleRows: nextRows,
              });
            }}
          />
        </div>
        {slide.scheduleRows.map((row, ri) => (
          <div key={ri} className="subcard">
            <div className="subcard-head">
              <input
                className="text-input"
                placeholder="薬剤・療法名"
                value={row.label}
                onChange={(e) => {
                  const scheduleRows = slide.scheduleRows.map((r, i) =>
                    i === ri ? { ...r, label: e.target.value } : r
                  );
                  onChange({ ...slide, scheduleRows });
                }}
              />
              {slide.scheduleRows.length > 1 && (
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() =>
                    onChange({
                      ...slide,
                      scheduleRows: slide.scheduleRows.filter(
                        (_, i) => i !== ri
                      ),
                    })
                  }
                >
                  <IconTrash size={13} />
                </button>
              )}
            </div>
            <div className="field-row" style={{ marginBottom: 0 }}>
              <label className="field-label">
                各日程のマーク（カンマ区切り、例: ↓(1mg), ↓(2mg), ↓(60mg), , ）
              </label>
              <input
                className="text-input"
                value={slide.scheduleDays
                  .map((_, ci) => row.marks[ci] ?? '')
                  .join(', ')}
                onChange={(e) => {
                  const vals = e.target.value.split(',').map((s) => s.trim());
                  const scheduleRows = slide.scheduleRows.map((r, i) =>
                    i === ri
                      ? {
                          ...r,
                          marks: slide.scheduleDays.map((_, ci) => vals[ci] ?? ''),
                        }
                      : r
                  );
                  onChange({ ...slide, scheduleRows });
                }}
              />
            </div>
          </div>
        ))}
        <div className="field-row">
          <label className="field-label">休薬ラベル（末尾の空列を自動結合）</label>
          <input
            className="text-input"
            value={slide.restLabel ?? ''}
            onChange={(e) => onChange({ ...slide, restLabel: e.target.value })}
          />
        </div>
        <div className="field-row">
          <label className="field-label">下部コース説明</label>
          <input
            className="text-input"
            value={slide.footerNote}
            onChange={(e) => onChange({ ...slide, footerNote: e.target.value })}
          />
        </div>
      </section>
    </>
  );
};

/* ---------- 2. Infusion Schedule Editor ---------- */
const InfusionScheduleEditor: React.FC<{
  slide: InfusionScheduleSlide;
  onChange: (s: InfusionScheduleSlide) => void;
}> = ({ slide, onChange }) => {
  const moveStep = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= slide.steps.length) return;
    const steps = [...slide.steps];
    const [item] = steps.splice(idx, 1);
    steps.splice(target, 0, item);
    onChange({ ...slide, steps });
  };

  const deleteStep = (idx: number) => {
    if (slide.steps.length <= 1) return;
    onChange({
      ...slide,
      steps: slide.steps.filter((_, i) => i !== idx),
    });
  };

  const addSingleStep = () => {
    onChange({
      ...slide,
      steps: [
        ...slide.steps,
        {
          type: 'single',
          box: { lines: ['生理食塩液 100mL', '新規薬剤　（30 分）'] },
        },
      ],
    });
  };

  const addParallelStep = () => {
    onChange({
      ...slide,
      steps: [
        ...slide.steps,
        {
          type: 'parallel',
          connectorLabel: '並列',
          rightHeaderNote: '2剤は並列投与',
          leftBoxes: [{ lines: ['輸液 250mL', '薬剤A　（60 分）'] }],
          rightBoxes: [{ lines: ['輸液 250mL', '薬剤B　（60 分）'] }],
        },
      ],
    });
  };

  return (
    <>
      {/* Layout mode & hospital supportive care presets */}
      <section className="panel-section">
        <h3 className="panel-heading">点滴レイアウト様式</h3>
        <div className="segmented-control" style={{ marginBottom: 10 }}>
          <button
            type="button"
            className={(slide.layoutMode ?? 'standard') === 'standard' ? 'active' : ''}
            onClick={() => onChange({ ...slide, layoutMode: 'standard' })}
          >
            標準（外来・並列）
          </button>
          <button
            type="button"
            className={slide.layoutMode === 'main_side' ? 'active' : ''}
            onClick={() =>
              onChange({
                ...slide,
                layoutMode: 'main_side',
                mainInfusion: slide.mainInfusion ?? {
                  label: 'メイン',
                  timeLabel: '10:00〜翌10:00',
                  lines: ['ソルデム 3A　1,000mL'],
                },
                sideTimeLabel: slide.sideTimeLabel ?? '10:00〜',
              })
            }
          >
            メイン／側管（入院）
          </button>
        </div>

        <label className="field-label">院内標準プリセットを適用</label>
        <div className="badge-preset-row" style={{ marginTop: 4 }}>
          {HOSPITAL_SUPPORTIVE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="badge-chip"
              onClick={() => onChange(preset.apply(slide))}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      {slide.layoutMode === 'main_side' && (
        <section className="panel-section">
          <h3 className="panel-heading">メイン輸液・開始時刻</h3>
          <div className="field-row">
            <label className="field-label">メイン開始時刻</label>
            <input
              className="text-input"
              value={slide.mainInfusion?.timeLabel ?? ''}
              onChange={(e) =>
                onChange({
                  ...slide,
                  mainInfusion: {
                    label: slide.mainInfusion?.label ?? 'メイン',
                    lines: slide.mainInfusion?.lines ?? ['ソルデム 3A　1,000mL'],
                    timeLabel: e.target.value,
                  },
                })
              }
            />
          </div>
          <div className="field-row">
            <label className="field-label">メイン輸液内容</label>
            <textarea
              className="textarea-input"
              rows={2}
              value={(slide.mainInfusion?.lines ?? []).join('\n')}
              onChange={(e) =>
                onChange({
                  ...slide,
                  mainInfusion: {
                    label: slide.mainInfusion?.label ?? 'メイン',
                    timeLabel: slide.mainInfusion?.timeLabel,
                    lines: e.target.value.split('\n'),
                  },
                })
              }
            />
          </div>
          <div className="field-row">
            <label className="field-label">側管開始時刻</label>
            <input
              className="text-input"
              value={slide.sideTimeLabel ?? ''}
              onChange={(e) =>
                onChange({ ...slide, sideTimeLabel: e.target.value })
              }
            />
          </div>
        </section>
      )}

      <section className="panel-section">
        <h3 className="panel-heading">強調帯・経口前投薬・内服指示</h3>
        {slide.layoutMode !== 'main_side' && (
          <div className="field-row">
            <label className="field-label">上部ルートキープ帯（薄緑）</label>
            <input
              className="text-input"
              value={slide.topCallout ?? ''}
              onChange={(e) => onChange({ ...slide, topCallout: e.target.value })}
            />
          </div>
        )}
        <div className="field-row">
          <label className="field-label">経口前投薬（イメンド／アプレピタント等・任意）</label>
          <textarea
            className="textarea-input"
            rows={2}
            placeholder="例: アプレピタントカプセル 125mg（1c）（経口）"
            value={slide.oralPremed ?? ''}
            onChange={(e) =>
              onChange({ ...slide, oralPremed: e.target.value || undefined })
            }
          />
        </div>
        <div className="field-row">
          <label className="field-label">経口抗がん剤 開始指示（薄黄枠・任意）</label>
          <input
            className="text-input"
            placeholder="例: 投与開始日の夕食後内服分から S-1 を 14 日間連続内服"
            value={slide.oralInstruction ?? ''}
            onChange={(e) =>
              onChange({
                ...slide,
                oralInstruction: e.target.value || undefined,
              })
            }
          />
        </div>
        <div className="field-row">
          <label className="field-label">右下フラッシュ帯（薄緑）</label>
          <input
            className="text-input"
            value={slide.bottomRightCallout ?? ''}
            onChange={(e) =>
              onChange({ ...slide, bottomRightCallout: e.target.value })
            }
          />
        </div>
        <div className="field-row">
          <label className="field-label">下部フッター注記（ハイドレーション等・任意）</label>
          <input
            className="text-input"
            value={slide.footerNote ?? ''}
            onChange={(e) =>
              onChange({ ...slide, footerNote: e.target.value || undefined })
            }
          />
        </div>
      </section>

      <section className="panel-section">
        <div className="section-head-row">
          <h3 className="panel-heading">点滴 Rp（{slide.steps.length}件）</h3>
          <div className="subcard-actions">
            <button
              type="button"
              className="btn-mini"
              onClick={addSingleStep}
              title="単独Rpを追加"
            >
              <IconPlus size={12} /> Rp追加
            </button>
            <button
              type="button"
              className="btn-mini"
              onClick={addParallelStep}
              title="並列投与Rpを追加"
            >
              <IconPlus size={12} /> 並列追加
            </button>
          </div>
        </div>

        {slide.steps.map((step, si) => {
          if (step.type === 'single') {
            return (
              <div key={si} className="subcard">
                <div className="subcard-head">
                  <strong>Rp {si + 1}（単独）</strong>
                  <div className="subcard-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="上へ移動"
                      disabled={si === 0}
                      onClick={() => moveStep(si, -1)}
                    >
                      <IconArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="下へ移動"
                      disabled={si === slide.steps.length - 1}
                      onClick={() => moveStep(si, 1)}
                    >
                      <IconArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="このRpを削除"
                      disabled={slide.steps.length <= 1}
                      onClick={() => deleteStep(si)}
                    >
                      <IconTrash size={13} />
                    </button>
                  </div>
                </div>
                <textarea
                  className="textarea-input"
                  rows={3}
                  value={step.box.lines.join('\n')}
                  onChange={(e) => {
                    const steps = slide.steps.map((s, idx) =>
                      idx === si
                        ? {
                            type: 'single' as const,
                            box: { lines: e.target.value.split('\n') },
                          }
                        : s
                    );
                    onChange({ ...slide, steps });
                  }}
                />
              </div>
            );
          }

          return (
            <div key={si} className="subcard">
              <div className="subcard-head">
                <strong>Rp {si + 1}（並列投与）</strong>
                <div className="subcard-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    title="上へ移動"
                    disabled={si === 0}
                    onClick={() => moveStep(si, -1)}
                  >
                    <IconArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="下へ移動"
                    disabled={si === slide.steps.length - 1}
                    onClick={() => moveStep(si, 1)}
                  >
                    <IconArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="この並列Rpを削除"
                    disabled={slide.steps.length <= 1}
                    onClick={() => deleteStep(si)}
                  >
                    <IconTrash size={13} />
                  </button>
                </div>
              </div>

              <div className="field-row">
                <label className="field-label">並列注記（緑）</label>
                <input
                  className="text-input"
                  value={step.rightHeaderNote ?? ''}
                  onChange={(e) => {
                    const steps = slide.steps.map((s, idx) =>
                      idx === si && s.type === 'parallel'
                        ? { ...s, rightHeaderNote: e.target.value }
                        : s
                    );
                    onChange({ ...slide, steps });
                  }}
                />
              </div>

              <div className="section-head-row">
                <label className="field-label">左側Rp（{step.leftBoxes.length}）</label>
                <button
                  type="button"
                  className="btn-mini"
                  onClick={() => {
                    const steps = slide.steps.map((s, idx) =>
                      idx === si && s.type === 'parallel'
                        ? {
                            ...s,
                            leftBoxes: [
                              ...s.leftBoxes,
                              { lines: ['生理食塩液 50mL', '追加Rp'] },
                            ],
                          }
                        : s
                    );
                    onChange({ ...slide, steps });
                  }}
                >
                  <IconPlus size={11} /> 左Rp追加
                </button>
              </div>
              {step.leftBoxes.map((lb, lbi) => (
                <div key={lbi} className="field-row">
                  <div className="subcard-head">
                    <span className="field-label">左Rp {lbi + 1}</span>
                    {step.leftBoxes.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => {
                          const steps = slide.steps.map((s, idx) =>
                            idx === si && s.type === 'parallel'
                              ? {
                                  ...s,
                                  leftBoxes: s.leftBoxes.filter(
                                    (_, j) => j !== lbi
                                  ),
                                }
                              : s
                          );
                          onChange({ ...slide, steps });
                        }}
                      >
                        <IconTrash size={12} />
                      </button>
                    )}
                  </div>
                  <textarea
                    className="textarea-input"
                    rows={2}
                    value={lb.lines.join('\n')}
                    onChange={(e) => {
                      const steps = slide.steps.map((s, idx) =>
                        idx === si && s.type === 'parallel'
                          ? {
                              ...s,
                              leftBoxes: s.leftBoxes.map((b, j) =>
                                j === lbi
                                  ? { lines: e.target.value.split('\n') }
                                  : b
                              ),
                            }
                          : s
                      );
                      onChange({ ...slide, steps });
                    }}
                  />
                </div>
              ))}

              <div className="section-head-row" style={{ marginTop: 4 }}>
                <label className="field-label">右側Rp（{step.rightBoxes.length}）</label>
                <button
                  type="button"
                  className="btn-mini"
                  onClick={() => {
                    const steps = slide.steps.map((s, idx) =>
                      idx === si && s.type === 'parallel'
                        ? {
                            ...s,
                            rightBoxes: [
                              ...s.rightBoxes,
                              { lines: ['生理食塩液 50mL', '追加Rp'] },
                            ],
                          }
                        : s
                    );
                    onChange({ ...slide, steps });
                  }}
                >
                  <IconPlus size={11} /> 右Rp追加
                </button>
              </div>
              {step.rightBoxes.map((rb, rbi) => (
                <div key={rbi} className="field-row">
                  <div className="subcard-head">
                    <span className="field-label">右Rp {rbi + 1}</span>
                    {step.rightBoxes.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => {
                          const steps = slide.steps.map((s, idx) =>
                            idx === si && s.type === 'parallel'
                              ? {
                                  ...s,
                                  rightBoxes: s.rightBoxes.filter(
                                    (_, j) => j !== rbi
                                  ),
                                }
                              : s
                          );
                          onChange({ ...slide, steps });
                        }}
                      >
                        <IconTrash size={12} />
                      </button>
                    )}
                  </div>
                  <textarea
                    className="textarea-input"
                    rows={2}
                    value={rb.lines.join('\n')}
                    onChange={(e) => {
                      const steps = slide.steps.map((s, idx) =>
                        idx === si && s.type === 'parallel'
                          ? {
                              ...s,
                              rightBoxes: s.rightBoxes.map((b, j) =>
                                j === rbi
                                  ? { lines: e.target.value.split('\n') }
                                  : b
                              ),
                            }
                          : s
                      );
                      onChange({ ...slide, steps });
                    }}
                  />
                </div>
              ))}
            </div>
          );
        })}
      </section>

      <section className="panel-section">
        <div className="section-head-row">
          <h3 className="panel-heading">右側コメント</h3>
          <button
            type="button"
            className="btn-mini"
            onClick={() =>
              onChange({
                ...slide,
                sideNotes: [
                  ...slide.sideNotes,
                  { text: '※ 補足事項', tone: 'default' },
                ],
              })
            }
          >
            <IconPlus size={12} /> 追加
          </button>
        </div>
        {slide.sideNotes.map((note, ni) => (
          <div key={ni} className="subcard">
            <div className="subcard-head">
              <select
                className="select-input input-xs"
                value={note.tone ?? 'default'}
                onChange={(e) => {
                  const sideNotes = slide.sideNotes.map((n, i) =>
                    i === ni
                      ? {
                          ...n,
                          tone: e.target.value as
                            | 'default'
                            | 'green'
                            | 'red'
                            | 'cyan'
                            | 'alert',
                        }
                      : n
                  );
                  onChange({ ...slide, sideNotes });
                }}
              >
                <option value="default">黒字</option>
                <option value="green">緑字</option>
                <option value="red">赤字</option>
                <option value="cyan">水色枠（後日内服等）</option>
                <option value="alert">黄赤警告枠</option>
              </select>
              <button
                type="button"
                className="icon-btn danger"
                onClick={() =>
                  onChange({
                    ...slide,
                    sideNotes: slide.sideNotes.filter((_, i) => i !== ni),
                  })
                }
              >
                <IconTrash size={13} />
              </button>
            </div>
            <textarea
              className="textarea-input"
              rows={2}
              value={note.text}
              onChange={(e) => {
                const sideNotes = slide.sideNotes.map((n, i) =>
                  i === ni ? { ...n, text: e.target.value } : n
                );
                onChange({ ...slide, sideNotes });
              }}
            />
          </div>
        ))}
      </section>
    </>
  );
};

/* ---------- 3. Criteria List Editor ---------- */
const CriteriaListEditor: React.FC<{
  slide: CriteriaListSlide;
  onChange: (s: CriteriaListSlide) => void;
}> = ({ slide, onChange }) => {
  return (
    <section className="panel-section">
      <div className="field-row">
        <label className="field-label">導入文（任意）</label>
        <input
          className="text-input"
          value={slide.intro ?? ''}
          onChange={(e) => onChange({ ...slide, intro: e.target.value })}
        />
      </div>
      <label className="toggle-item" style={{ marginBottom: 10 }}>
        <input
          type="checkbox"
          checked={Boolean(slide.compact)}
          onChange={(e) => onChange({ ...slide, compact: e.target.checked })}
        />
        <span>コンパクト表示（10項目以上の除外基準向け）</span>
      </label>

      <div className="section-head-row">
        <h3 className="panel-heading">基準項目</h3>
        <button
          type="button"
          className="btn-mini"
          onClick={() =>
            onChange({
              ...slide,
              items: [
                ...slide.items,
                { number: `${slide.items.length + 1}.`, text: '新規基準項目' },
              ],
            })
          }
        >
          <IconPlus size={12} /> 項目追加
        </button>
      </div>

      {slide.items.map((item, idx) => (
        <div key={idx} className="subcard">
          <div className="subcard-head">
            <input
              className="text-input input-num"
              value={item.number ?? `${idx + 1}.`}
              onChange={(e) => {
                const items = slide.items.map((it, i) =>
                  i === idx ? { ...it, number: e.target.value } : it
                );
                onChange({ ...slide, items });
              }}
            />
            <button
              type="button"
              className="icon-btn danger"
              onClick={() =>
                onChange({
                  ...slide,
                  items: slide.items.filter((_, i) => i !== idx),
                })
              }
            >
              <IconTrash size={13} />
            </button>
          </div>
          <textarea
            className="textarea-input"
            rows={2}
            value={item.text}
            onChange={(e) => {
              const items = slide.items.map((it, i) =>
                i === idx ? { ...it, text: e.target.value } : it
              );
              onChange({ ...slide, items });
            }}
          />
          {item.subCriteria && item.subCriteria.length > 0 && (
            <div className="subcriteria-editor">
              <div className="field-label">検査値・サブ基準</div>
              {item.subCriteria.map((sc, si) => (
                <div key={si} className="subcriteria-row">
                  <input
                    className="text-input"
                    value={sc.label}
                    onChange={(e) => {
                      const items = slide.items.map((it, i) =>
                        i === idx
                          ? {
                              ...it,
                              subCriteria: it.subCriteria?.map((s, j) =>
                                j === si ? { ...s, label: e.target.value } : s
                              ),
                            }
                          : it
                      );
                      onChange({ ...slide, items });
                    }}
                  />
                  <input
                    className="text-input"
                    value={sc.value}
                    onChange={(e) => {
                      const items = slide.items.map((it, i) =>
                        i === idx
                          ? {
                              ...it,
                              subCriteria: it.subCriteria?.map((s, j) =>
                                j === si ? { ...s, value: e.target.value } : s
                              ),
                            }
                          : it
                      );
                      onChange({ ...slide, items });
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </section>
  );
};

/* ---------- 4. Badge Tables Editor ---------- */
const BadgeTablesEditor: React.FC<{
  slide: BadgeTablesSlide;
  onChange: (s: BadgeTablesSlide) => void;
}> = ({ slide, onChange }) => {
  return (
    <section className="panel-section">
      <div className="section-head-row">
        <h3 className="panel-heading">薬剤セクション</h3>
        <button
          type="button"
          className="btn-mini"
          onClick={() =>
            onChange({
              ...slide,
              sections: [
                ...slide.sections,
                {
                  badgeLabel: '薬剤名',
                  columns: ['項目', '投与開始基準'],
                  colWidthsPct: [40, 60],
                  rows: [['新規項目', '基準']],
                },
              ],
            })
          }
        >
          <IconPlus size={12} /> セクション追加
        </button>
      </div>

      {slide.sections.map((sec, si) => (
        <div key={si} className="subcard">
          <div className="subcard-head">
            <input
              className="text-input"
              value={sec.badgeLabel}
              onChange={(e) => {
                const sections = slide.sections.map((s, i) =>
                  i === si ? { ...s, badgeLabel: e.target.value } : s
                );
                onChange({ ...slide, sections });
              }}
            />
            {slide.sections.length > 1 && (
              <button
                type="button"
                className="icon-btn danger"
                onClick={() =>
                  onChange({
                    ...slide,
                    sections: slide.sections.filter((_, i) => i !== si),
                  })
                }
              >
                <IconTrash size={13} />
              </button>
            )}
          </div>

          {sec.rows.map((row, ri) => (
            <div key={ri} className="table-pair-row">
              <input
                className="text-input"
                value={row[0] ?? ''}
                onChange={(e) => {
                  const sections = slide.sections.map((s, i) =>
                    i === si
                      ? {
                          ...s,
                          rows: s.rows.map((r, j) =>
                            j === ri ? [e.target.value, r[1] ?? ''] : r
                          ),
                        }
                      : s
                  );
                  onChange({ ...slide, sections });
                }}
              />
              <input
                className="text-input"
                value={row[1] ?? ''}
                onChange={(e) => {
                  const sections = slide.sections.map((s, i) =>
                    i === si
                      ? {
                          ...s,
                          rows: s.rows.map((r, j) =>
                            j === ri ? [r[0] ?? '', e.target.value] : r
                          ),
                        }
                      : s
                  );
                  onChange({ ...slide, sections });
                }}
              />
              <button
                type="button"
                className="icon-btn danger"
                onClick={() => {
                  const sections = slide.sections.map((s, i) =>
                    i === si
                      ? { ...s, rows: s.rows.filter((_, j) => j !== ri) }
                      : s
                  );
                  onChange({ ...slide, sections });
                }}
              >
                <IconTrash size={13} />
              </button>
            </div>
          ))}

          <button
            type="button"
            className="btn-mini"
            onClick={() => {
              const sections = slide.sections.map((s, i) =>
                i === si ? { ...s, rows: [...s.rows, ['項目', '基準']] } : s
              );
              onChange({ ...slide, sections });
            }}
          >
            <IconPlus size={12} /> 行を追加
          </button>
        </div>
      ))}
    </section>
  );
};

/* ---------- 5. Flowchart Guide Editor ---------- */
const FlowchartGuideEditor: React.FC<{
  slide: FlowchartGuideSlide;
  onChange: (s: FlowchartGuideSlide) => void;
}> = ({ slide, onChange }) => {
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChange({
        ...slide,
        mode: 'image',
        imageDataUrl: String(reader.result ?? ''),
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <section className="panel-section">
      <h3 className="panel-heading">表示モード</h3>
      <div className="segmented-control" style={{ marginBottom: 12 }}>
        <button
          type="button"
          className={slide.mode === 'structured' ? 'active' : ''}
          onClick={() => onChange({ ...slide, mode: 'structured' })}
        >
          構造化フロー図
        </button>
        <button
          type="button"
          className={slide.mode === 'image' ? 'active' : ''}
          onClick={() => onChange({ ...slide, mode: 'image' })}
        >
          ガイド図版（画像貼付）
        </button>
      </div>

      <div className="field-row">
        <label className="field-label">図タイトル</label>
        <input
          className="text-input"
          value={slide.diagramTitle}
          onChange={(e) => onChange({ ...slide, diagramTitle: e.target.value })}
        />
      </div>

      {slide.mode === 'image' ? (
        <>
          <div className="field-row">
            <label className="btn btn-secondary file-upload-btn">
              <IconUpload size={14} />
              <span>適正使用ガイドの図表画像を選択 (PNG/JPG)</span>
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={handleImageUpload}
              />
            </label>
          </div>
          <div className="field-row">
            <label className="field-label">キャプション（任意）</label>
            <input
              className="text-input"
              value={slide.imageCaption ?? ''}
              onChange={(e) =>
                onChange({ ...slide, imageCaption: e.target.value })
              }
            />
          </div>
        </>
      ) : (
        <>
          <div className="field-row">
            <label className="field-label">上部バー（一次検査）</label>
            <input
              className="text-input"
              value={slide.topBanner ?? ''}
              onChange={(e) => onChange({ ...slide, topBanner: e.target.value })}
            />
          </div>
          <div className="field-row">
            <label className="field-label">下部バー（定量・精査）</label>
            <input
              className="text-input"
              value={slide.quantitativeBanner ?? ''}
              onChange={(e) =>
                onChange({ ...slide, quantitativeBanner: e.target.value })
              }
            />
          </div>
          <div className="field-row">
            <label className="field-label">注意喚起メッセージ（赤）</label>
            <input
              className="text-input"
              value={slide.bottomAlert ?? ''}
              onChange={(e) =>
                onChange({ ...slide, bottomAlert: e.target.value })
              }
            />
          </div>
          <p className="field-helper">
            各分岐ノードや参考枠の詳細編集は「JSON / AI連携」タブからも一括編集できます。
          </p>
        </>
      )}
    </section>
  );
};

/* ---------- 6. Adverse Event Table Editor ---------- */
const AdverseEventTableEditor: React.FC<{
  slide: AdverseEventTableSlide;
  onChange: (s: AdverseEventTableSlide) => void;
}> = ({ slide, onChange }) => {
  return (
    <section className="panel-section">
      <label className="toggle-item" style={{ marginBottom: 10 }}>
        <input
          type="checkbox"
          checked={Boolean(slide.dense)}
          onChange={(e) => onChange({ ...slide, dense: e.target.checked })}
        />
        <span>高密度表示（長文の減量・中止基準表向け）</span>
      </label>

      {slide.sections.map((sec, si) => (
        <div key={si} className="subcard">
          <div className="field-row">
            <label className="field-label">セクション見出し帯 {si + 1}</label>
            <input
              className="text-input"
              value={sec.sectionTitle}
              onChange={(e) => {
                const sections = slide.sections.map((s, i) =>
                  i === si ? { ...s, sectionTitle: e.target.value } : s
                );
                onChange({ ...slide, sections });
              }}
            />
          </div>

          {sec.rows.map((row, ri) => (
            <div key={ri} className="ae-row-editor">
              <div className="ae-row-top">
                <input
                  className="text-input"
                  placeholder="Grade / 条件"
                  value={row.gradeOrCondition}
                  onChange={(e) => {
                    const sections = slide.sections.map((s, i) =>
                      i === si
                        ? {
                            ...s,
                            rows: s.rows.map((r, j) =>
                              j === ri
                                ? { ...r, gradeOrCondition: e.target.value }
                                : r
                            ),
                          }
                        : s
                    );
                    onChange({ ...slide, sections });
                  }}
                />
                {sec.hasSubConditionCol && (
                  <input
                    className="text-input"
                    placeholder="サブ条件"
                    value={row.subCondition ?? ''}
                    onChange={(e) => {
                      const sections = slide.sections.map((s, i) =>
                        i === si
                          ? {
                              ...s,
                              rows: s.rows.map((r, j) =>
                                j === ri
                                  ? { ...r, subCondition: e.target.value }
                                  : r
                              ),
                            }
                          : s
                      );
                      onChange({ ...slide, sections });
                    }}
                  />
                )}
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => {
                    const sections = slide.sections.map((s, i) =>
                      i === si
                        ? { ...s, rows: s.rows.filter((_, j) => j !== ri) }
                        : s
                    );
                    onChange({ ...slide, sections });
                  }}
                >
                  <IconTrash size={13} />
                </button>
              </div>
              <textarea
                className="textarea-input"
                rows={3}
                placeholder="対処・減量・中止内容"
                value={row.action}
                onChange={(e) => {
                  const sections = slide.sections.map((s, i) =>
                    i === si
                      ? {
                          ...s,
                          rows: s.rows.map((r, j) =>
                            j === ri ? { ...r, action: e.target.value } : r
                          ),
                        }
                      : s
                  );
                  onChange({ ...slide, sections });
                }}
              />
            </div>
          ))}

          <button
            type="button"
            className="btn-mini"
            onClick={() => {
              const sections = slide.sections.map((s, i) =>
                i === si
                  ? {
                      ...s,
                      rows: [
                        ...s.rows,
                        { gradeOrCondition: 'Grade', action: '対処内容' },
                      ],
                    }
                  : s
              );
              onChange({ ...slide, sections });
            }}
          >
            <IconPlus size={12} /> 行を追加
          </button>
        </div>
      ))}
    </section>
  );
};

/* ---------- 7. Notes & Table Editor ---------- */
const NotesAndTableEditor: React.FC<{
  slide: NotesAndTableSlide;
  onChange: (s: NotesAndTableSlide) => void;
}> = ({ slide, onChange }) => {
  return (
    <section className="panel-section">
      <div className="field-row">
        <label className="field-label">上部説明（1行1項目）</label>
        <textarea
          className="textarea-input"
          rows={4}
          value={slide.notes.join('\n')}
          onChange={(e) =>
            onChange({ ...slide, notes: e.target.value.split('\n') })
          }
        />
      </div>

      <h3 className="panel-heading">テーブル行</h3>
      {slide.rows.map((row, ri) => (
        <div key={ri} className="subcard">
          {row.cells.map((cell, ci) => (
            <div key={ci} className="field-row">
              <label className="field-label">{slide.columns[ci] ?? `列${ci + 1}`}</label>
              <textarea
                className="textarea-input"
                rows={2}
                value={cell}
                onChange={(e) => {
                  const rows = slide.rows.map((r, j) =>
                    j === ri
                      ? {
                          ...r,
                          cells: r.cells.map((c, k) =>
                            k === ci ? e.target.value : c
                          ),
                        }
                      : r
                  );
                  onChange({ ...slide, rows });
                }}
              />
            </div>
          ))}
        </div>
      ))}
    </section>
  );
};

/* ---------- 8. Dose Matrix Editor ---------- */
const DoseMatrixEditor: React.FC<{
  slide: DoseMatrixSlide;
  onChange: (s: DoseMatrixSlide) => void;
}> = ({ slide, onChange }) => {
  return (
    <section className="panel-section">
      <div className="field-row">
        <label className="field-label">列見出し（カンマ区切り）</label>
        <input
          className="text-input"
          value={slide.columns.join(', ')}
          onChange={(e) =>
            onChange({
              ...slide,
              columns: e.target.value.split(',').map((s) => s.trim()),
            })
          }
        />
      </div>

      <h3 className="panel-heading">減量レベル行（カンマ区切り）</h3>
      {slide.rows.map((row, ri) => (
        <div key={ri} className="table-pair-row">
          <input
            className="text-input"
            value={row.join(', ')}
            onChange={(e) => {
              const rows = slide.rows.map((r, j) =>
                j === ri
                  ? e.target.value.split(',').map((s) => s.trim())
                  : r
              );
              onChange({ ...slide, rows });
            }}
          />
          <button
            type="button"
            className="icon-btn danger"
            onClick={() =>
              onChange({
                ...slide,
                rows: slide.rows.filter((_, j) => j !== ri),
              })
            }
          >
            <IconTrash size={13} />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn-mini"
        onClick={() =>
          onChange({
            ...slide,
            rows: [
              ...slide.rows,
              slide.columns.map((_, i) => (i === 0 ? '3 段階減量' : '-')),
            ],
          })
        }
      >
        <IconPlus size={12} /> 減量段階を追加
      </button>

      <div className="field-row" style={{ marginTop: 12 }}>
        <label className="field-label">右下単位ラベル</label>
        <input
          className="text-input"
          value={slide.unitLabel ?? ''}
          onChange={(e) => onChange({ ...slide, unitLabel: e.target.value })}
        />
      </div>
    </section>
  );
};

/* ---------- 9. Info / Formula / Notice Editor ---------- */
const InfoNoticeEditor: React.FC<{
  slide: InfoNoticeSlide;
  onChange: (s: InfoNoticeSlide) => void;
}> = ({ slide, onChange }) => {
  return (
    <section className="panel-section">
      <div className="section-head-row">
        <h3 className="panel-heading">ブロック一覧</h3>
        <button
          type="button"
          className="btn-mini"
          onClick={() =>
            onChange({
              ...slide,
              blocks: [
                ...slide.blocks,
                { heading: '見出し', body: '内容を入力してください。', style: 'plain' },
              ],
            })
          }
        >
          <IconPlus size={12} /> ブロック追加
        </button>
      </div>

      {slide.blocks.map((blk, idx) => (
        <div key={idx} className="subcard">
          <div className="subcard-head">
            <select
              className="select-input input-xs"
              value={blk.style ?? 'plain'}
              onChange={(e) => {
                const blocks = slide.blocks.map((b, i) =>
                  i === idx
                    ? {
                        ...b,
                        style: e.target.value as
                          | 'plain'
                          | 'formula'
                          | 'callout'
                          | 'alert',
                      }
                    : b
                );
                onChange({ ...slide, blocks });
              }}
            >
              <option value="plain">標準テキスト</option>
              <option value="formula">計算式枠</option>
              <option value="callout">水色強調枠</option>
              <option value="alert">黄赤警告枠</option>
            </select>
            {slide.blocks.length > 1 && (
              <button
                type="button"
                className="icon-btn danger"
                onClick={() =>
                  onChange({
                    ...slide,
                    blocks: slide.blocks.filter((_, i) => i !== idx),
                  })
                }
              >
                <IconTrash size={13} />
              </button>
            )}
          </div>
          <input
            className="text-input"
            placeholder="見出し（任意）"
            value={blk.heading ?? ''}
            onChange={(e) => {
              const blocks = slide.blocks.map((b, i) =>
                i === idx ? { ...b, heading: e.target.value || undefined } : b
              );
              onChange({ ...slide, blocks });
            }}
          />
          <textarea
            className="textarea-input"
            rows={4}
            value={blk.body}
            onChange={(e) => {
              const blocks = slide.blocks.map((b, i) =>
                i === idx ? { ...b, body: e.target.value } : b
              );
              onChange({ ...slide, blocks });
            }}
          />
        </div>
      ))}

      <div className="field-row">
        <label className="field-label">出典・参照フッター（任意）</label>
        <input
          className="text-input"
          value={slide.footerRef ?? ''}
          onChange={(e) =>
            onChange({ ...slide, footerRef: e.target.value || undefined })
          }
        />
      </div>
    </section>
  );
};
