import React from 'react';
import type {
  DesignTheme,
  InfusionBox,
  InfusionScheduleSlide,
  InfusionSideNote,
} from '../../types/regimen';
import { RichTextView } from '../RichTextView';

interface Props {
  slide: InfusionScheduleSlide;
  theme: DesignTheme;
}

const DownArrow: React.FC<{ color: string; height?: number }> = ({
  color,
  height = 20,
}) => {
  const tipY = height;
  const headBaseY = Math.max(4, height - 7);
  return (
    <svg
      width="20"
      height={height}
      viewBox={`0 0 20 ${height}`}
      className="infusion-arrow-svg"
    >
      <line
        x1="10"
        y1="0"
        x2="10"
        y2={headBaseY + 1}
        stroke={color}
        strokeWidth="3"
      />
      <polygon
        points={`4,${headBaseY} 16,${headBaseY} 10,${tipY}`}
        fill={color}
      />
    </svg>
  );
};

const RpBoxView: React.FC<{
  box: InfusionBox;
  theme: DesignTheme;
  isFinal?: boolean;
}> = ({ box, theme, isFinal }) => {
  const tone = box.tone ?? 'default';
  const style: React.CSSProperties = {
    borderColor: theme.borderColor,
    backgroundColor:
      tone === 'alert'
        ? '#FFFF66'
        : tone === 'cyan'
        ? theme.tableHeaderBg
        : '#FFFFFF',
    color: tone === 'alert' ? theme.accentRed : undefined,
  };
  return (
    <div
      className={`infusion-box ${isFinal ? 'infusion-box-final' : ''} tone-${tone}`}
      style={style}
    >
      {box.lines.map((line, li) => (
        <div key={li} className="infusion-box-line">
          <RichTextView
            text={line}
            theme={theme}
            defaultColor={tone === 'alert' ? theme.accentRed : undefined}
          />
        </div>
      ))}
    </div>
  );
};

const SideNoteView: React.FC<{
  note: InfusionSideNote;
  theme: DesignTheme;
}> = ({ note, theme }) => {
  const tone = note.tone ?? 'default';
  if (tone === 'cyan') {
    return (
      <div
        className="infusion-side-box tone-cyan"
        style={{
          backgroundColor: theme.tableHeaderBg,
          borderColor: theme.borderColor,
        }}
      >
        <RichTextView text={note.text} theme={theme} />
      </div>
    );
  }
  if (tone === 'alert') {
    return (
      <div
        className="infusion-side-box tone-alert"
        style={{
          backgroundColor: '#FFFF66',
          borderColor: theme.borderColor,
          color: theme.accentRed,
        }}
      >
        <RichTextView
          text={note.text}
          theme={theme}
          defaultColor={theme.accentRed}
        />
      </div>
    );
  }
  const color =
    tone === 'green'
      ? theme.accentGreen
      : tone === 'red'
      ? theme.accentRed
      : theme.textColor;
  return (
    <div className="infusion-side-note" style={{ color }}>
      <RichTextView text={note.text} theme={theme} defaultColor={color} />
    </div>
  );
};

export const InfusionScheduleView: React.FC<Props> = ({ slide, theme }) => {
  const totalBoxes = slide.steps.reduce(
    (sum, s) =>
      sum +
      (s.type === 'single'
        ? 1
        : Math.max(s.leftBoxes.length, s.rightBoxes.length)),
    0
  );
  const totalLines = slide.steps.reduce((sum, s) => {
    if (s.type === 'single') return sum + s.box.lines.length;
    const leftLines = s.leftBoxes.reduce((a, b) => a + b.lines.length, 0);
    const rightLines = s.rightBoxes.reduce((a, b) => a + b.lines.length, 0);
    return sum + Math.max(leftLines, rightLines);
  }, 0);

  const densityClass =
    totalBoxes >= 7 || totalLines >= 17
      ? 'infusion-ultra'
      : totalBoxes >= 6 || totalLines >= 14
      ? 'infusion-compact'
      : '';

  const arrowH =
    densityClass === 'infusion-ultra'
      ? 12
      : densityClass === 'infusion-compact'
      ? 15
      : 19;

  /* ==================== Inpatient 2-Route Mode (メイン + 側管, e.g. CDDP Hydration) ==================== */
  if (slide.layoutMode === 'main_side') {
    return (
      <div className={`infusion-layout infusion-mainside-mode ${densityClass}`}>
        {/* Top oral premed & post-course oral notes */}
        {(slide.oralPremed || slide.sideNotes.length > 0) && (
          <div className="mainside-top-notes">
            {slide.oralPremed && (
              <div
                className="infusion-oral-premed"
                style={{ borderColor: theme.borderColor }}
              >
                <RichTextView text={slide.oralPremed} theme={theme} />
              </div>
            )}
            <div className="mainside-top-side-notes">
              {slide.sideNotes.map((n, idx) => (
                <SideNoteView key={idx} note={n} theme={theme} />
              ))}
            </div>
          </div>
        )}

        {/* Two-column route grid: メイン (left) + 側管 (right) */}
        <div className="mainside-grid">
          <div className="mainside-main-col">
            <div className="mainside-col-header">
              <span>{slide.mainInfusion?.label || 'メイン'}</span>
              {slide.mainInfusion?.timeLabel && (
                <span
                  className="mainside-time-tag"
                  style={{ color: theme.accentBlue }}
                >
                  {slide.mainInfusion.timeLabel}
                </span>
              )}
            </div>
            <div
              className="infusion-box mainside-main-box"
              style={{ borderColor: theme.borderColor }}
            >
              {(slide.mainInfusion?.lines ?? ['ソルデム 3A　1,000mL']).map(
                (ln, li) => (
                  <div key={li} className="infusion-box-line">
                    <RichTextView text={ln} theme={theme} />
                  </div>
                )
              )}
            </div>
          </div>

          <div className="mainside-side-col">
            <div className="mainside-col-header">
              <span>側管</span>
              {slide.sideTimeLabel && (
                <span
                  className="mainside-time-tag"
                  style={{ color: theme.accentBlue }}
                >
                  {slide.sideTimeLabel}
                </span>
              )}
            </div>
            <div className="infusion-rp-chain">
              {slide.steps.map((step, idx) => {
                const isLast = idx === slide.steps.length - 1;
                if (step.type !== 'single') return null;
                return (
                  <React.Fragment key={idx}>
                    <RpBoxView box={step.box} theme={theme} isFinal={isLast} />
                    {!isLast && (
                      <div className="infusion-arrow-center">
                        <DownArrow color={theme.borderColor} height={arrowH} />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer note & optional flush banner */}
        {(slide.footerNote || slide.bottomRightCallout) && (
          <div className="mainside-footer-row">
            {slide.footerNote && (
              <div className="mainside-footer-note">
                <RichTextView text={slide.footerNote} theme={theme} />
              </div>
            )}
            {slide.bottomRightCallout && (
              <div
                className="infusion-callout infusion-callout-bottom"
                style={{ backgroundColor: theme.calloutBg }}
              >
                <RichTextView text={slide.bottomRightCallout} theme={theme} />
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ==================== Standard Mode (Outpatient / Parallel Flow) ==================== */
  const firstParallelIdx = slide.steps.findIndex((s) => s.type === 'parallel');

  // When there is NO parallel branch, keep ALL sequential Rps in one tight left column
  // so tall right-side BSA tables or notes never create a gap between consecutive Rps!
  const hasParallel = firstParallelIdx >= 0;
  const upperSingleCount = hasParallel ? firstParallelIdx : slide.steps.length;

  const upperSteps = slide.steps.slice(0, upperSingleCount);
  const lowerSteps = slide.steps.slice(upperSingleCount);
  const firstParallelStep = hasParallel ? slide.steps[firstParallelIdx] : undefined;

  return (
    <div className={`infusion-layout ${densityClass}`}>
      {/* Upper section: sequential Rps on left + oralPremed / sideNotes / sideTable on right */}
      {(upperSteps.length > 0 || slide.topCallout) && (
        <div className="infusion-upper">
          <div className="infusion-left-col">
            {slide.topCallout && (
              <div
                className="infusion-callout"
                style={{ backgroundColor: theme.calloutBg }}
              >
                <RichTextView text={slide.topCallout} theme={theme} />
              </div>
            )}

            <div className="infusion-rp-chain">
              {upperSteps.map((step, i) => {
                if (step.type !== 'single') return null;
                const hasNext = i < upperSteps.length - 1 || lowerSteps.length > 0;
                return (
                  <React.Fragment key={i}>
                    <RpBoxView
                      box={step.box}
                      theme={theme}
                      isFinal={!hasParallel && i === upperSteps.length - 1}
                    />
                    {hasNext && (
                      <div className="infusion-arrow-center">
                        <DownArrow color={theme.borderColor} height={arrowH} />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* When no parallel branch, place bottom flush callout & oral instruction right below the Rp chain */}
            {!hasParallel && slide.bottomRightCallout && (
              <div
                className="infusion-callout infusion-callout-bottom"
                style={{ backgroundColor: theme.calloutBg, marginTop: 12 }}
              >
                <RichTextView text={slide.bottomRightCallout} theme={theme} />
              </div>
            )}
            {!hasParallel && slide.oralInstruction && (
              <div
                className="infusion-oral-instruction"
                style={{ borderColor: theme.borderColor }}
              >
                <RichTextView text={slide.oralInstruction} theme={theme} />
              </div>
            )}
          </div>

          <div className="infusion-notes-col">
            <div className="infusion-notes-stack">
              {slide.oralPremed && (
                <div
                  className="infusion-oral-premed"
                  style={{ borderColor: theme.borderColor }}
                >
                  <RichTextView text={slide.oralPremed} theme={theme} />
                </div>
              )}

              {slide.sideNotes.map((note, idx) => (
                <SideNoteView key={idx} note={note} theme={theme} />
              ))}

              {slide.sideTable && (
                <div className="infusion-side-table-wrap">
                  {slide.sideTable.title && (
                    <div className="infusion-side-table-title">
                      {slide.sideTable.title}
                    </div>
                  )}
                  <table
                    className="infusion-side-table"
                    style={{ borderColor: theme.borderColor }}
                  >
                    <thead>
                      <tr>
                        {slide.sideTable.columns.map((col, ci) => (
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
                      {slide.sideTable.rows.map((row, ri) => (
                        <tr key={ri}>
                          {row.map((cell, ci) => (
                            <td
                              key={ci}
                              style={{ borderColor: theme.borderColor }}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {firstParallelStep &&
              firstParallelStep.type === 'parallel' &&
              firstParallelStep.rightHeaderNote && (
                <div
                  className="infusion-parallel-heading"
                  style={{ color: theme.accentGreen }}
                >
                  {firstParallelStep.rightHeaderNote}
                </div>
              )}
          </div>
        </div>
      )}

      {/* Lower section: parallel branches and/or post-parallel sequential Rps */}
      {lowerSteps.map((step, localIdx) => {
        const isLast = localIdx === lowerSteps.length - 1;
        const showRightHeaderInline =
          step.type === 'parallel' &&
          step.rightHeaderNote &&
          !(localIdx === 0 && upperSteps.length > 0);

        if (step.type === 'parallel') {
          const hasRightExtra = step.rightBoxes.length > 1;
          return (
            <div key={localIdx} className="infusion-parallel-block">
              {showRightHeaderInline && (
                <div className="infusion-parallel-inline-head">
                  <span style={{ color: theme.accentGreen }}>
                    {step.rightHeaderNote}
                  </span>
                </div>
              )}

              <div className="infusion-parallel-grid">
                <div className="infusion-parallel-left">
                  {step.leftBoxes.map((box, bi) => (
                    <React.Fragment key={bi}>
                      {bi > 0 && (
                        <div className="infusion-arrow-center">
                          <DownArrow
                            color={theme.borderColor}
                            height={Math.max(12, arrowH - 4)}
                          />
                        </div>
                      )}
                      <RpBoxView box={box} theme={theme} />
                    </React.Fragment>
                  ))}

                  {!isLast && (
                    <div
                      className={`infusion-merge-stem ${
                        hasRightExtra ? 'infusion-merge-tall' : ''
                      }`}
                    >
                      <svg
                        className="infusion-merge-svg"
                        viewBox="0 0 460 56"
                        preserveAspectRatio="none"
                      >
                        <line
                          x1="184"
                          y1="0"
                          x2="184"
                          y2="47"
                          stroke={theme.borderColor}
                          strokeWidth="3.2"
                        />
                        <polygon
                          points="177,44 191,44 184,56"
                          fill={theme.borderColor}
                        />
                        <line
                          x1="460"
                          y1="28"
                          x2="194"
                          y2="28"
                          stroke={theme.borderColor}
                          strokeWidth="3"
                        />
                        <polygon
                          points="197,21 197,35 185,28"
                          fill={theme.borderColor}
                        />
                      </svg>
                    </div>
                  )}
                </div>

                <div className="infusion-parallel-connector">
                  <div className="infusion-parallel-label">
                    {step.connectorLabel ?? '並列'}
                  </div>
                  <svg
                    width="100%"
                    height="14"
                    viewBox="0 0 110 14"
                    preserveAspectRatio="none"
                  >
                    <line
                      x1="0"
                      y1="7"
                      x2="110"
                      y2="7"
                      stroke={theme.borderColor}
                      strokeWidth="3"
                    />
                  </svg>
                </div>

                <div className="infusion-parallel-right">
                  {step.rightBoxes.map((box, bi) => (
                    <React.Fragment key={bi}>
                      {bi > 0 && (
                        <div className="infusion-arrow-center">
                          <DownArrow
                            color={theme.borderColor}
                            height={Math.max(12, arrowH - 5)}
                          />
                        </div>
                      )}
                      <RpBoxView box={box} theme={theme} />
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          );
        }

        const attachBottomCallout = isLast && Boolean(slide.bottomRightCallout);
        return (
          <div key={localIdx} className="infusion-lower-single-wrap">
            <div
              className={
                attachBottomCallout
                  ? 'infusion-bottom-row'
                  : 'infusion-lower-single-col'
              }
            >
              <div className="infusion-bottom-left">
                <RpBoxView box={step.box} theme={theme} isFinal={isLast} />
              </div>

              {attachBottomCallout && slide.bottomRightCallout && (
                <div className="infusion-bottom-right">
                  <div
                    className="infusion-callout infusion-callout-bottom"
                    style={{ backgroundColor: theme.calloutBg }}
                  >
                    <RichTextView
                      text={slide.bottomRightCallout}
                      theme={theme}
                    />
                  </div>
                </div>
              )}
            </div>

            {!isLast && (
              <div className="infusion-lower-arrow-row">
                <div className="infusion-arrow-center">
                  <DownArrow color={theme.borderColor} height={arrowH} />
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Oral dosing start instruction (when parallel branch is present) */}
      {hasParallel && slide.oralInstruction && (
        <div
          className="infusion-oral-instruction"
          style={{ borderColor: theme.borderColor }}
        >
          <RichTextView text={slide.oralInstruction} theme={theme} />
        </div>
      )}

      {/* Fallback bottom callout when parallel branch is final */}
      {hasParallel &&
        slide.bottomRightCallout &&
        lowerSteps[lowerSteps.length - 1]?.type === 'parallel' && (
          <div className="infusion-bottom-fallback">
            <div
              className="infusion-callout infusion-callout-bottom"
              style={{ backgroundColor: theme.calloutBg }}
            >
              <RichTextView text={slide.bottomRightCallout} theme={theme} />
            </div>
          </div>
        )}

      {slide.footerNote && (
        <div className="mainside-footer-note" style={{ marginTop: 6 }}>
          <RichTextView text={slide.footerNote} theme={theme} />
        </div>
      )}
    </div>
  );
};
