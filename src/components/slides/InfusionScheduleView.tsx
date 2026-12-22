import React from 'react';
import type { DesignTheme, InfusionScheduleSlide } from '../../types/regimen';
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

export const InfusionScheduleView: React.FC<Props> = ({ slide, theme }) => {
  // Compute density so slides with 6–8+ Rps auto-tighten cleanly without clipping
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
    totalBoxes >= 7 || totalLines >= 18
      ? 'infusion-ultra'
      : totalBoxes >= 6 || totalLines >= 14
      ? 'infusion-compact'
      : '';

  const arrowH = densityClass === 'infusion-ultra' ? 14 : densityClass === 'infusion-compact' ? 16 : 20;

  const firstParallelIdx = slide.steps.findIndex((s) => s.type === 'parallel');
  const lastStepIdx = slide.steps.length - 1;
  const lastStep = slide.steps[lastStepIdx];

  // Steps before the first parallel step share the upper area with sideNotes
  const upperSingleCount =
    firstParallelIdx >= 0
      ? firstParallelIdx
      : slide.bottomRightCallout && lastStep?.type === 'single' && slide.steps.length > 1
      ? slide.steps.length - 1
      : slide.steps.length;

  const upperSteps = slide.steps.slice(0, upperSingleCount);
  const lowerSteps = slide.steps.slice(upperSingleCount);
  const firstParallelStep =
    firstParallelIdx >= 0 ? slide.steps[firstParallelIdx] : undefined;

  return (
    <div className={`infusion-layout ${densityClass}`}>
      {/* Upper section: sequential Rps on left + clinical sideNotes on right */}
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
                    <div
                      className="infusion-box"
                      style={{ borderColor: theme.borderColor }}
                    >
                      {step.box.lines.map((line, li) => (
                        <div key={li} className="infusion-box-line">
                          <RichTextView text={line} theme={theme} />
                        </div>
                      ))}
                    </div>
                    {hasNext && (
                      <div className="infusion-arrow-center">
                        <DownArrow color={theme.borderColor} height={arrowH} />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          <div className="infusion-notes-col">
            <div className="infusion-notes-stack">
              {slide.sideNotes.map((note, idx) => {
                const color =
                  note.tone === 'green'
                    ? theme.accentGreen
                    : note.tone === 'red'
                    ? theme.accentRed
                    : theme.textColor;
                return (
                  <div
                    key={idx}
                    className="infusion-side-note"
                    style={{ color }}
                  >
                    <RichTextView
                      text={note.text}
                      theme={theme}
                      defaultColor={color}
                    />
                  </div>
                );
              })}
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
                {/* Left parallel column */}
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
                      <div
                        className="infusion-box"
                        style={{ borderColor: theme.borderColor }}
                      >
                        {box.lines.map((line, li) => (
                          <div key={li} className="infusion-box-line">
                            <RichTextView text={line} theme={theme} />
                          </div>
                        ))}
                      </div>
                    </React.Fragment>
                  ))}

                  {/* Vertical arrow down to next step (touching next box directly) + merge arrow from right branch */}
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
                        {/* Main vertical arrow from left box straight into next box */}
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
                        {/* Horizontal merge arrow from right branch into main vertical stem */}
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

                {/* Parallel connector ("並列") */}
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

                {/* Right parallel column */}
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
                      <div
                        className="infusion-box"
                        style={{ borderColor: theme.borderColor }}
                      >
                        {box.lines.map((line, li) => (
                          <div key={li} className="infusion-box-line">
                            <RichTextView text={line} theme={theme} />
                          </div>
                        ))}
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          );
        }

        // Single Rp step in lower section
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
                <div
                  className={`infusion-box ${isLast ? 'infusion-box-final' : ''}`}
                  style={{ borderColor: theme.borderColor }}
                >
                  {step.box.lines.map((line, li) => (
                    <div key={li} className="infusion-box-line">
                      <RichTextView text={line} theme={theme} />
                    </div>
                  ))}
                </div>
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

      {/* Fallback bottom callout if final step was a parallel step */}
      {slide.bottomRightCallout &&
        (lowerSteps.length === 0 ||
          lowerSteps[lowerSteps.length - 1]?.type === 'parallel') && (
          <div className="infusion-bottom-fallback">
            <div
              className="infusion-callout infusion-callout-bottom"
              style={{ backgroundColor: theme.calloutBg }}
            >
              <RichTextView text={slide.bottomRightCallout} theme={theme} />
            </div>
          </div>
        )}
    </div>
  );
};
