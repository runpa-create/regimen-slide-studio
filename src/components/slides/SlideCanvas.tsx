import React, { useLayoutEffect, useRef, useState } from 'react';
import type {
  AdverseEventTableSlide,
  BadgeTablesSlide,
  CriteriaListSlide,
  DeckMetadata,
  DesignTheme,
  DoseMatrixSlide,
  InfoNoticeSlide,
  NotesAndTableSlide,
  RegimenOverviewSlide,
  RegimenSlide,
} from '../../types/regimen';
import { getFontMeta } from '../../data/themes';
import { RichTextView } from '../RichTextView';
import { InfusionScheduleView } from './InfusionScheduleView';
import { FlowchartGuideView } from './FlowchartGuideView';

export interface SlideFitMetrics {
  scale: number;
  rawOverflowPx: number;
  autoFitted: boolean;
}

interface SlideCanvasProps {
  slide: RegimenSlide;
  metadata: DeckMetadata;
  theme: DesignTheme;
  slideIndex: number;
  totalSlides: number;
  showGuides?: boolean;
  onFitMetrics?: (metrics: SlideFitMetrics) => void;
}

export function getLogicalDimensions(aspectRatio: DesignTheme['aspectRatio']) {
  return aspectRatio === '16:9'
    ? { width: 1280, height: 720 }
    : { width: 960, height: 720 };
}

export const SlideCanvas: React.FC<SlideCanvasProps> = ({
  slide,
  metadata,
  theme,
  slideIndex,
  totalSlides,
  showGuides = false,
  onFitMetrics,
}) => {
  const { width, height } = getLogicalDimensions(theme.aspectRatio);
  const fontMeta = getFontMeta(theme.fontFamily);
  const protocolNo = slide.protocolNumberOverride ?? metadata.protocolNumber;

  const bodyRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const onFitMetricsRef = useRef(onFitMetrics);
  onFitMetricsRef.current = onFitMetrics;

  const manualScale =
    typeof slide.fontScale === 'number' && Number.isFinite(slide.fontScale)
      ? Math.max(0.5, Math.min(1.15, slide.fontScale))
      : null;

  const [autoScale, setAutoScale] = useState<number>(1);
  const effectiveScale = manualScale ?? autoScale;

  // Real-DOM quadratic auto-fit: expands inner width by 1/s before scaling by s
  // so tables/lists reflow to full width and ALWAYS fit cleanly inside 4:3 or 16:9 canvas.
  useLayoutEffect(() => {
    const bodyEl = bodyRef.current;
    const innerEl = innerRef.current;
    if (!bodyEl || !innerEl) return;

    try {
      const availH = bodyEl.clientHeight;
      const availW = bodyEl.clientWidth;
      if (availH <= 0 || availW <= 0) return;

    const measureNatural = (s: number) => {
      innerEl.style.transform = '';
      innerEl.style.width = s === 1 ? '100%' : `${(100 / s).toFixed(4)}%`;
      innerEl.style.height = 'auto';
      innerEl.style.minHeight = '0px';
      const sh = innerEl.scrollHeight;
      const sw = innerEl.scrollWidth;
      return { sh, sw };
    };

    const restore = (s: number) => {
      if (s === 1) {
        innerEl.style.transform = '';
        innerEl.style.width = '100%';
        innerEl.style.height = '100%';
        innerEl.style.minHeight = '100%';
      } else {
        innerEl.style.width = `${(100 / s).toFixed(4)}%`;
        innerEl.style.height = `${(100 / s).toFixed(4)}%`;
        innerEl.style.minHeight = `${(100 / s).toFixed(4)}%`;
        innerEl.style.transform = `scale(${s})`;
        innerEl.style.transformOrigin = 'top left';
      }
    };

    const base = measureNatural(1);
    const rawOverflowPx = Math.max(
      0,
      Math.round(base.sh - availH),
      Math.round(base.sw - availW)
    );

    if (manualScale !== null) {
      restore(manualScale);
      setAutoScale(1);
      onFitMetricsRef.current?.({
        scale: manualScale,
        rawOverflowPx,
        autoFitted: false,
      });
      return;
    }

    if (base.sh <= availH + 2 && base.sw <= availW + 2) {
      restore(1);
      setAutoScale((prev) => (prev === 1 ? prev : 1));
      onFitMetricsRef.current?.({
        scale: 1,
        rawOverflowPx: 0,
        autoFitted: false,
      });
      return;
    }

    // Binary search for the largest scale in [0.42, 0.99] where reflowed content fits
    let lo = 0.42;
    let hi = 0.99;
    let best = lo;
    for (let iter = 0; iter < 7; iter++) {
      const mid = (lo + hi) / 2;
      const m = measureNatural(mid);
      if (m.sh * mid <= availH - 2 && m.sw * mid <= availW - 2) {
        best = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const rounded = Math.max(0.42, Math.floor(best * 100) / 100);
    restore(rounded);
    setAutoScale((prev) => (Math.abs(prev - rounded) < 0.005 ? prev : rounded));
    onFitMetricsRef.current?.({
      scale: rounded,
      rawOverflowPx,
      autoFitted: true,
    });
    } catch {
      // Never crash React commit phase on legacy browser layout edge cases
    }
  }, [
    slide,
    manualScale,
    theme.aspectRatio,
    theme.fontFamily,
    theme.titleSizePt,
    theme.bodySizePt,
    theme.showProtocolNumber,
  ]);

  const formattedTitle =
    slide.hideTitleBrackets || !theme.titleBrackets
      ? `${slide.title}${slide.titleSuffix ?? ''}`
      : `【${slide.title}】${slide.titleSuffix ? `　${slide.titleSuffix}` : ''}`;

  const showMainTitle =
    slide.kind !== 'flowchart_guide' || !slide.diagramTitle;

  return (
    <div
      className={`slide-canvas ${theme.aspectRatio === '16:9' ? 'ratio-16-9' : 'ratio-4-3'} ${
        showGuides ? 'show-guides' : ''
      }`}
      style={
        {
          width: `${width}px`,
          height: `${height}px`,
          backgroundColor: theme.slideBg,
          color: theme.textColor,
          fontFamily: fontMeta.css,
          '--title-size': `${Math.round(theme.titleSizePt * 1.333)}px`,
          '--body-size': `${Math.round(theme.bodySizePt * 1.333)}px`,
          '--border-color': theme.borderColor,
          '--table-header-bg': theme.tableHeaderBg,
          '--accent-red': theme.accentRed,
          '--accent-blue': theme.accentBlue,
          '--accent-green': theme.accentGreen,
        } as React.CSSProperties
      }
    >
      {/* Top header row: protocol number (left) + optional course badge (right) */}
      {(theme.showProtocolNumber || slide.courseBadge) && (
        <div className="slide-top-header-row">
          {theme.showProtocolNumber ? (
            <div
              className="slide-protocol-header"
              style={{ color: theme.protocolHeaderColor }}
            >
              {theme.headerPrefix}
              {protocolNo}
            </div>
          ) : (
            <div />
          )}
          {slide.courseBadge && (
            <div
              className="slide-course-badge"
              style={{
                borderColor: theme.protocolHeaderColor,
                color: theme.protocolHeaderColor,
                backgroundColor: theme.tableHeaderBg,
              }}
            >
              {slide.courseBadge}
            </div>
          )}
        </div>
      )}

      {/* Main title (auto-shrinks for long regimen names like 25+ chars to avoid ellipsis) */}
      {showMainTitle && (
        <h1
          className="slide-main-title"
          style={{
            color: theme.titleColor,
            fontSize:
              formattedTitle.length >= 29
                ? `${Math.round(theme.titleSizePt * 1.333 * 0.72)}px`
                : formattedTitle.length >= 23
                ? `${Math.round(theme.titleSizePt * 1.333 * 0.84)}px`
                : undefined,
          }}
        >
          {formattedTitle}
        </h1>
      )}

      {/* Body content */}
      <div className="slide-body" ref={bodyRef}>
        <div
          className="slide-body-fit-inner"
          ref={innerRef}
          style={
            effectiveScale !== 1
              ? {
                  width: `${(100 / effectiveScale).toFixed(4)}%`,
                  height: `${(100 / effectiveScale).toFixed(4)}%`,
                  minHeight: `${(100 / effectiveScale).toFixed(4)}%`,
                  transform: `scale(${effectiveScale})`,
                  transformOrigin: 'top left',
                }
              : undefined
          }
        >
          {slide.kind === 'regimen_overview' && (
            <RegimenOverviewBody slide={slide} theme={theme} />
          )}
          {slide.kind === 'infusion_schedule' && (
            <InfusionScheduleView slide={slide} theme={theme} />
          )}
          {slide.kind === 'criteria_list' && (
            <CriteriaListBody slide={slide} theme={theme} />
          )}
          {slide.kind === 'badge_tables' && (
            <BadgeTablesBody slide={slide} theme={theme} />
          )}
          {slide.kind === 'flowchart_guide' && (
            <FlowchartGuideView slide={slide} theme={theme} />
          )}
          {slide.kind === 'adverse_event_table' && (
            <AdverseEventTableBody slide={slide} theme={theme} />
          )}
          {slide.kind === 'notes_and_table' && (
            <NotesAndTableBody slide={slide} theme={theme} />
          )}
          {slide.kind === 'dose_matrix' && (
            <DoseMatrixBody slide={slide} theme={theme} />
          )}
          {slide.kind === 'info_notice' && (
            <InfoNoticeBody slide={slide} theme={theme} />
          )}
        </div>
      </div>

      {/* Optional slide number */}
      {theme.showSlideNumbers && (
        <div className="slide-page-number">
          {slideIndex + 1} / {totalSlides}
        </div>
      )}
    </div>
  );
};

/* ==================== 1. Regimen Overview ==================== */
/**
 * Finds the start index of the trailing all-empty rest columns (if any).
 * Works cleanly for both simple Day 1 regimens (["1", "・・・", "14"])
 * and multi-day step-up regimens like Lunsumio (["1", "8", "15", "・・・", "21"]).
 */
export function computeTrailingRestStart(
  scheduleDays: string[],
  scheduleRows: RegimenOverviewSlide['scheduleRows'],
  restLabel?: string
): number {
  if (!restLabel || !restLabel.trim() || scheduleDays.length < 2) return -1;
  let lastMarkedCol = -1;
  for (let c = 0; c < scheduleDays.length; c++) {
    const hasAnyMark = scheduleRows.some(
      (r) => Boolean(r.marks[c] && r.marks[c].trim())
    );
    if (hasAnyMark) lastMarkedCol = c;
  }
  const start = lastMarkedCol + 1;
  // Need at least 1 trailing empty column after the last dosed day
  return start >= 1 && start < scheduleDays.length ? start : -1;
}

const RegimenOverviewBody: React.FC<{
  slide: RegimenOverviewSlide;
  theme: DesignTheme;
}> = ({ slide, theme }) => {
  const totalDrugRows = slide.groups.reduce((s, g) => s + g.drugs.length, 0);
  const multiLineDrugs = slide.groups.reduce(
    (s, g) =>
      s +
      g.drugs.filter(
        (d) => d.name.includes('\n') || d.duration.includes('\n') || d.dose.length > 14
      ).length,
    0
  );
  const complexity =
    totalDrugRows +
    multiLineDrugs * 0.6 +
    slide.groups.length +
    (slide.subNote ? 1.5 : 0) +
    slide.scheduleRows.length +
    (slide.footerNote && slide.footerNote.length > 36 ? 1 : 0);

  const densityClass =
    complexity >= 10.2 || (totalDrugRows >= 5 && Boolean(slide.subNote))
      ? 'overview-ultra'
      : complexity >= 7.5 ||
        totalDrugRows >= 4 ||
        slide.groups.length >= 3 ||
        slide.scheduleRows.length >= 3
      ? 'overview-dense'
      : '';

  const manyDays = slide.scheduleDays.length >= 5;
  const hasOralBars = slide.scheduleRows.some(
    (r) => r.oralBars && r.oralBars.length > 0
  );
  const restStartIdx = hasOralBars
    ? -1
    : computeTrailingRestStart(
        slide.scheduleDays,
        slide.scheduleRows,
        slide.restLabel
      );
  const restColSpan =
    restStartIdx >= 0 ? slide.scheduleDays.length - restStartIdx : 0;

  return (
    <div className={`overview-layout ${densityClass}`}>
      {/* Upper framed drug specification box */}
      <div
        className="overview-frame"
        style={{ borderColor: theme.borderColor }}
      >
        {slide.groups.map((group, gi) => {
          // Group consecutive drugs with identical names so e.g. フルオロウラシル spans both rows cleanly
          const nameRowSpans: number[] = group.drugs.map(() => 1);
          for (let i = 0; i < group.drugs.length; i++) {
            if (nameRowSpans[i] === 0) continue;
            let span = 1;
            while (
              i + span < group.drugs.length &&
              group.drugs[i + span].name === group.drugs[i].name
            ) {
              nameRowSpans[i + span] = 0;
              span++;
            }
            nameRowSpans[i] = span;
          }

          return (
            <div
              key={gi}
              className={`overview-group ${gi > 0 ? 'overview-group-dashed' : ''}`}
              style={
                gi > 0 ? { borderTopColor: theme.borderColor } : undefined
              }
            >
              <div className="overview-drugs-table-wrap">
                <table className="overview-drugs-table">
                  <tbody>
                    {group.drugs.map((drug, di) => {
                      const span = nameRowSpans[di];
                      const hasRoute = Boolean(drug.route && drug.route.trim());
                      return (
                        <tr key={di}>
                          {span > 0 && (
                            <td
                              rowSpan={span}
                              className="overview-drug-name"
                            >
                              <RichTextView text={drug.name} theme={theme} />
                            </td>
                          )}
                          <td className="overview-drug-dose">
                            <RichTextView text={drug.dose} theme={theme} />
                          </td>
                          <td
                            className="overview-drug-duration"
                            colSpan={hasRoute ? 1 : 2}
                          >
                            <RichTextView text={drug.duration} theme={theme} />
                          </td>
                          {hasRoute && (
                            <td className="overview-drug-route">
                              <RichTextView text={drug.route} theme={theme} />
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Brace + dayLabel */}
              <div className="overview-day-col">
                {group.showBrace && group.drugs.length > 1 && (
                  <div className="overview-brace-slot" aria-hidden="true">
                    <svg
                      className="overview-brace-svg"
                      viewBox="0 0 26 160"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M 2 4 C 14 4, 14 14, 14 28 L 14 66 C 14 76, 20 80, 24 80 C 20 80, 14 84, 14 94 L 14 132 C 14 146, 14 156, 2 156"
                        fill="none"
                        stroke={theme.borderColor}
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                )}
                <div className="overview-day-label">
                  <RichTextView text={group.dayLabel} theme={theme} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Optional blue sub-note below drug frame (e.g. Calvert式参照 / 体重30kg以下減量) */}
      {slide.subNote && (
        <div
          className="overview-subnote"
          style={{ color: theme.accentBlue }}
        >
          <RichTextView
            text={slide.subNote}
            theme={theme}
            defaultColor={theme.accentBlue}
          />
        </div>
      )}

      {/* Lower course schedule table */}
      <div className="overview-schedule-wrap">
        <table
          className={`overview-schedule-table ${manyDays ? 'schedule-many-days' : ''}`}
          style={{ borderColor: theme.borderColor }}
        >
          <thead>
            <tr>
              <th
                className="schedule-header-label"
                style={{ borderColor: theme.borderColor }}
              >
                day
              </th>
              {slide.scheduleDays.map((day, di) => (
                <th
                  key={di}
                  className="schedule-header-day"
                  style={{ borderColor: theme.borderColor }}
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slide.scheduleRows.map((row, ri) => (
              <tr key={ri}>
                <td
                  className="schedule-row-label"
                  style={{ borderColor: theme.borderColor }}
                >
                  {row.label}
                </td>
                {row.oralBars && row.oralBars.length > 0
                  ? (() => {
                      const cells: React.ReactNode[] = [];
                      let col = 0;
                      const sorted = [...row.oralBars].sort(
                        (a, b) => a.startCol - b.startCol
                      );
                      while (col < slide.scheduleDays.length) {
                        const bar = sorted.find((b) => b.startCol === col);
                        if (bar) {
                          const span = Math.min(
                            bar.span,
                            slide.scheduleDays.length - col
                          );
                          const tone = bar.tone ?? 'oral';
                          cells.push(
                            <td
                              key={col}
                              colSpan={span}
                              className={`schedule-oral-cell tone-${tone}`}
                            >
                              <div className={`schedule-oral-bar tone-${tone}`}>
                                <RichTextView text={bar.label} theme={theme} />
                              </div>
                            </td>
                          );
                          col += span;
                        } else {
                          const mark = row.marks[col] ?? '';
                          cells.push(
                            <td key={col} className="schedule-mark-cell">
                              <RichTextView text={mark} theme={theme} />
                            </td>
                          );
                          col += 1;
                        }
                      }
                      return cells;
                    })()
                  : (() => {
                      // When another row uses oralBars, render a per-row trailing "休薬" cell on non-oral rows
                      if (hasOralBars && slide.restLabel && slide.restLabel.trim()) {
                        let lastMark = -1;
                        for (let c = 0; c < slide.scheduleDays.length; c++) {
                          if (row.marks[c] && row.marks[c].trim()) lastMark = c;
                        }
                        const rowRestStart =
                          lastMark >= 0 && lastMark + 1 < slide.scheduleDays.length
                            ? lastMark + 1
                            : -1;
                        const rowRestSpan =
                          rowRestStart >= 0
                            ? slide.scheduleDays.length - rowRestStart
                            : 0;
                        return slide.scheduleDays.map((_, di) => {
                          if (rowRestStart >= 0 && di >= rowRestStart) {
                            if (di === rowRestStart) {
                              return (
                                <td
                                  key={di}
                                  colSpan={rowRestSpan}
                                  className="schedule-rest-cell"
                                >
                                  {slide.restLabel}
                                </td>
                              );
                            }
                            return null;
                          }
                          const mark = row.marks[di] ?? '';
                          return (
                            <td key={di} className="schedule-mark-cell">
                              <RichTextView text={mark} theme={theme} />
                            </td>
                          );
                        });
                      }
                      return slide.scheduleDays.map((_, di) => {
                        if (restStartIdx >= 0 && di >= restStartIdx) {
                          if (ri === 0 && di === restStartIdx) {
                            return (
                              <td
                                key={di}
                                rowSpan={slide.scheduleRows.length}
                                colSpan={restColSpan}
                                className="schedule-rest-cell"
                              >
                                {slide.restLabel}
                              </td>
                            );
                          }
                          return null;
                        }
                        const mark = row.marks[di] ?? '';
                        return (
                          <td key={di} className="schedule-mark-cell">
                            <RichTextView text={mark} theme={theme} />
                          </td>
                        );
                      });
                    })()}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer note */}
      {slide.footerNote && (
        <div className="overview-footer-note">
          <RichTextView text={slide.footerNote} theme={theme} />
        </div>
      )}
    </div>
  );
};

/* ==================== 3. Criteria List ==================== */
const CriteriaListBody: React.FC<{
  slide: CriteriaListSlide;
  theme: DesignTheme;
}> = ({ slide, theme }) => {
  return (
    <div className={`criteria-layout ${slide.compact ? 'criteria-compact' : ''}`}>
      {slide.intro && (
        <div className="criteria-intro">
          <RichTextView text={slide.intro} theme={theme} />
        </div>
      )}
      <div className="criteria-list">
        {slide.items.map((item, idx) => (
          <div key={idx} className="criteria-item">
            <div className="criteria-num">
              {item.number ?? `${idx + 1}.`}
            </div>
            <div className="criteria-text-wrap">
              <div className="criteria-text">
                <RichTextView text={item.text} theme={theme} />
              </div>
              {item.subCriteria && item.subCriteria.length > 0 && (
                <div className="criteria-sub-grid">
                  {item.subCriteria.map((sub, si) => (
                    <React.Fragment key={si}>
                      <div className="criteria-sub-label">{sub.label}</div>
                      <div className="criteria-sub-colon">：</div>
                      <div className="criteria-sub-value">
                        <RichTextView text={sub.value} theme={theme} />
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ==================== 4. Badge Tables ==================== */
const BadgeTablesBody: React.FC<{
  slide: BadgeTablesSlide;
  theme: DesignTheme;
}> = ({ slide, theme }) => {
  return (
    <div className="badge-tables-layout">
      {slide.sections.map((sec, si) => (
        <div key={si} className="badge-table-section">
          <div
            className="drug-badge"
            style={{
              borderColor: theme.badgeBorderColor,
              color: theme.badgeTextColor,
            }}
          >
            {sec.badgeLabel}
          </div>
          <table
            className="protocol-table"
            style={{ borderColor: theme.borderColor }}
          >
            <colgroup>
              {sec.columns.map((_, ci) => (
                <col
                  key={ci}
                  style={{
                    width: sec.colWidthsPct?.[ci]
                      ? `${sec.colWidthsPct[ci]}%`
                      : undefined,
                  }}
                />
              ))}
            </colgroup>
            <thead>
              <tr>
                {sec.columns.map((col, ci) => (
                  <th
                    key={ci}
                    style={{
                      backgroundColor: theme.tableHeaderBg,
                      borderColor: theme.borderColor,
                    }}
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sec.rows.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className={ci === 0 ? 'cell-center-bold' : 'cell-left-bold'}
                      style={{ borderColor: theme.borderColor }}
                    >
                      <RichTextView text={cell} theme={theme} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
};

/* ==================== 6. Adverse Event Table ==================== */
const AdverseEventTableBody: React.FC<{
  slide: AdverseEventTableSlide;
  theme: DesignTheme;
}> = ({ slide, theme }) => {
  return (
    <div className={`ae-table-layout ${slide.dense ? 'ae-dense' : ''}`}>
      {slide.sections.map((sec, si) => {
        const hasSub = Boolean(sec.hasSubConditionCol);
        const totalCols = hasSub ? 3 : 2;
        const widths =
          sec.colWidthsPct ?? (hasSub ? [22, 22, 56] : [28, 72]);

        return (
          <table
            key={si}
            className={`protocol-table ae-table ${si > 0 ? 'ae-table-attached' : ''}`}
            style={{ borderColor: theme.borderColor }}
          >
            <colgroup>
              {widths.map((w, wi) => (
                <col key={wi} style={{ width: `${w}%` }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th
                  colSpan={totalCols}
                  className="ae-section-banner"
                  style={{
                    backgroundColor: theme.tableHeaderBg,
                    borderColor: theme.borderColor,
                  }}
                >
                  {sec.sectionTitle}
                </th>
              </tr>
            </thead>
            <tbody>
              {sec.rows.map((row, ri) => {
                const firstSpan = row.firstColRowSpan ?? 1;
                const actionSpan = row.actionColRowSpan ?? 1;
                const mergeFirstTwo =
                  hasSub && (!row.subCondition || row.subCondition.trim() === '');

                return (
                  <tr key={ri}>
                    {firstSpan > 0 && (
                      <td
                        rowSpan={firstSpan}
                        colSpan={mergeFirstTwo ? 2 : 1}
                        className="ae-cond-cell"
                        style={{ borderColor: theme.borderColor }}
                      >
                        <RichTextView text={row.gradeOrCondition} theme={theme} />
                      </td>
                    )}
                    {hasSub && !mergeFirstTwo && (
                      <td
                        className="ae-subcond-cell"
                        style={{ borderColor: theme.borderColor }}
                      >
                        <RichTextView text={row.subCondition ?? ''} theme={theme} />
                      </td>
                    )}
                    {actionSpan > 0 && (
                      <td
                        rowSpan={actionSpan}
                        className="ae-action-cell"
                        style={{ borderColor: theme.borderColor }}
                      >
                        <RichTextView text={row.action} theme={theme} />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        );
      })}
    </div>
  );
};

/* ==================== 7. Notes & Table ==================== */
const NotesAndTableBody: React.FC<{
  slide: NotesAndTableSlide;
  theme: DesignTheme;
}> = ({ slide, theme }) => {
  const rowCount = slide.rows.length;
  const noteLines = slide.notes.reduce(
    (sum, n) => sum + n.split('\n').length + Math.floor(n.length / 44),
    0
  );
  // Count real wrapped text load across cells (catches 2-4 row irAE tables with 150-400+ chars/cell)
  const colCount = Math.max(slide.columns.length, 1);
  const tableLines = slide.rows.reduce((sum, r) => {
    const rowMaxLines = r.cells.reduce((mx, cell, ci) => {
      const wPct = slide.colWidthsPct?.[ci] ?? 100 / colCount;
      const cpl = Math.max(6, Math.round(44 * (wPct / 100)));
      const clean = cell.replace(/\{(?:red|blue|blue-u|green|u):([^}]+)\}/g, '$1');
      const ln = clean
        .split('\n')
        .reduce((s, line) => s + Math.max(1, Math.ceil(line.length / cpl)), 0);
      return Math.max(mx, ln);
    }, 1);
    return sum + rowMaxLines;
  }, 0);

  const densityClass =
    tableLines >= 22 || rowCount >= 10
      ? 'notes-table-micro'
      : tableLines >= 14 || rowCount >= 8 || (rowCount >= 6 && noteLines >= 4)
      ? 'notes-table-ultra'
      : tableLines >= 9 || rowCount >= 5 || noteLines >= 3
      ? 'notes-table-dense'
      : '';

  return (
    <div className={`notes-table-layout ${densityClass}`}>
      <div className="notes-block">
        {slide.notes.map((note, idx) => (
          <div key={idx} className="notes-line">
            <RichTextView text={note} theme={theme} />
          </div>
        ))}
      </div>

      <table
        className="protocol-table notes-table"
        style={{ borderColor: theme.borderColor }}
      >
        <colgroup>
          {slide.columns.map((_, ci) => (
            <col
              key={ci}
              style={{
                width: slide.colWidthsPct?.[ci]
                  ? `${slide.colWidthsPct[ci]}%`
                  : undefined,
              }}
            />
          ))}
        </colgroup>
        <thead>
          <tr>
            {slide.columns.map((col, ci) => (
              <th
                key={ci}
                style={{
                  backgroundColor: theme.tableHeaderBg,
                  borderColor: theme.borderColor,
                }}
              >
                <RichTextView text={col} theme={theme} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slide.rows.map((row, ri) => (
            <tr key={ri}>
              {row.cells.map((cell, ci) => {
                const span = row.rowSpans?.[ci] ?? 1;
                if (span === 0) return null;
                return (
                  <td
                    key={ci}
                    rowSpan={span}
                    className={ci === 0 ? 'cell-center-bold' : 'cell-left-bold'}
                    style={{ borderColor: theme.borderColor }}
                  >
                    <RichTextView text={cell} theme={theme} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/* ==================== 8. Dose Matrix ==================== */
const DoseMatrixBody: React.FC<{
  slide: DoseMatrixSlide;
  theme: DesignTheme;
}> = ({ slide, theme }) => {
  return (
    <div className="dose-matrix-layout">
      <table
        className="protocol-table dose-matrix-table"
        style={{ borderColor: theme.borderColor }}
      >
        <thead>
          <tr>
            {slide.columns.map((col, ci) => (
              <th
                key={ci}
                className="dose-matrix-th"
                style={{ borderColor: theme.borderColor }}
              >
                <RichTextView text={col} theme={theme} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slide.rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td
                  key={ci}
                  className="dose-matrix-td"
                  style={{ borderColor: theme.borderColor }}
                >
                  <RichTextView text={cell} theme={theme} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {slide.unitLabel && (
        <div className="dose-matrix-unit">{slide.unitLabel}</div>
      )}
      {slide.footnote && (
        <div className="dose-matrix-footnote">
          <RichTextView text={slide.footnote} theme={theme} />
        </div>
      )}
    </div>
  );
};

/* ==================== 9. Info / Formula / Notice ==================== */
const InfoNoticeBody: React.FC<{
  slide: InfoNoticeSlide;
  theme: DesignTheme;
}> = ({ slide, theme }) => {
  return (
    <div className="info-notice-layout">
      <div className="info-notice-blocks">
        {slide.blocks.map((blk, idx) => {
          const style = blk.style ?? 'plain';
          return (
            <div
              key={idx}
              className={`info-notice-block style-${style}`}
              style={
                style === 'callout'
                  ? {
                      backgroundColor: theme.tableHeaderBg,
                      borderColor: theme.protocolHeaderColor,
                    }
                  : style === 'formula'
                  ? { borderColor: theme.borderColor }
                  : undefined
              }
            >
              {blk.heading && (
                <div className="info-notice-heading">{blk.heading}</div>
              )}
              <div className="info-notice-body">
                <RichTextView text={blk.body} theme={theme} />
              </div>
            </div>
          );
        })}
      </div>
      {slide.footerRef && (
        <div className="info-notice-footer">
          <RichTextView text={slide.footerRef} theme={theme} />
        </div>
      )}
    </div>
  );
};
