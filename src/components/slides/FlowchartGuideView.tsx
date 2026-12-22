import React from 'react';
import type { DesignTheme, FlowchartGuideSlide } from '../../types/regimen';
import { RichTextView } from '../RichTextView';

interface Props {
  slide: FlowchartGuideSlide;
  theme: DesignTheme;
}

export const FlowchartGuideView: React.FC<Props> = ({ slide, theme }) => {
  if (slide.mode === 'image') {
    return (
      <div className="flowchart-image-layout">
        {slide.diagramTitle && (
          <div className="flowchart-diagram-title">{slide.diagramTitle}</div>
        )}
        <div className="flowchart-image-frame">
          {slide.imageDataUrl ? (
            <img
              src={slide.imageDataUrl}
              alt={slide.diagramTitle || slide.title}
              className="flowchart-uploaded-img"
            />
          ) : (
            <div className="flowchart-image-placeholder">
              右パネルの「内容編集」から適正使用ガイドの図表画像（PNG / JPG）をアップロードできます
            </div>
          )}
        </div>
        {slide.imageCaption && (
          <div className="flowchart-image-caption">{slide.imageCaption}</div>
        )}
        {slide.referenceBox && (
          <div className="flowchart-ref-box">
            <div className="flowchart-ref-title">{slide.referenceBox.title}</div>
            {slide.referenceBox.lines.map((line, idx) => (
              <div key={idx} className="flowchart-ref-line">
                <RichTextView text={line} theme={theme} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const branches = slide.qualitativeBranches ?? [];
  const outcomes = slide.quantitativeOutcomes ?? [];

  return (
    <div className="flowchart-structured-layout">
      {slide.diagramTitle && (
        <div className="flowchart-diagram-title">{slide.diagramTitle}</div>
      )}

      {/* Main beige decision card */}
      <div className="flowchart-card">
        {slide.topBanner && (
          <div className="flowchart-dark-bar">{slide.topBanner}</div>
        )}

        {/* Top 3 qualitative branches */}
        <div className="flowchart-top-branches">
          {branches.map((br, idx) => (
            <div
              key={idx}
              className={`flowchart-branch-col ${
                idx === 1 ? 'flowchart-branch-wide' : ''
              }`}
            >
              <div className="flowchart-cond-pill">{br.condition}</div>
              <div className="flowchart-v-arrow">▼</div>

              {br.actionLabel && (
                <div
                  className={`flowchart-action-box tone-${
                    br.actionTone ?? 'action'
                  }`}
                >
                  {br.actionLabel}
                </div>
              )}

              {br.promptText && (
                <>
                  <div className="flowchart-prompt-box">{br.promptText}</div>
                  {br.subActions && br.subActions.length > 0 && (
                    <div className="flowchart-subactions">
                      {br.subActions.map((sa, si) => (
                        <div key={si} className="flowchart-subaction-col">
                          <div className="flowchart-v-arrow-sm">▼</div>
                          <div
                            className={`flowchart-action-box tone-${sa.tone}`}
                          >
                            {sa.label}
                          </div>
                          <div className="flowchart-v-arrow-sm">▼</div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {!br.actionLabel && !br.promptText && br.leadsToQuantitative && (
                <div className="flowchart-long-arrow">
                  <div className="flowchart-long-stem" />
                  <div className="flowchart-v-arrow-sm">▼</div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Lower zone: Mini reduction table (left) + Quantitative section (right) */}
        <div className="flowchart-lower-grid">
          {slide.sideMiniTable && (
            <div className="flowchart-mini-table-wrap">
              <div className="flowchart-mini-title">
                {slide.sideMiniTable.title}
              </div>
              <table className="flowchart-mini-table">
                <thead>
                  <tr>
                    {slide.sideMiniTable.columns.map((col, ci) => (
                      <th key={ci}>
                        <RichTextView text={col} theme={theme} defaultColor="#FFFFFF" />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {slide.sideMiniTable.rows.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => (
                        <td key={ci}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flowchart-quant-area">
            {slide.quantitativeBanner && (
              <div className="flowchart-dark-bar flowchart-dark-bar-sm">
                {slide.quantitativeBanner}
              </div>
            )}
            {slide.quantitativeDescription && (
              <div className="flowchart-quant-desc">
                {slide.quantitativeDescription}
              </div>
            )}
            {outcomes.length > 0 && (
              <div className="flowchart-outcomes-row">
                {outcomes.map((out, oi) => (
                  <div key={oi} className="flowchart-outcome-col">
                    <div className="flowchart-quant-cond">
                      <RichTextView text={out.condition} theme={theme} />
                    </div>
                    <div className="flowchart-v-arrow-sm">▼</div>
                    <div className={`flowchart-outcome-box tone-${out.tone}`}>
                      <RichTextView
                        text={out.result}
                        theme={theme}
                        defaultColor={out.tone === 'action' ? '#FFFFFF' : undefined}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {slide.bottomAlert && (
          <div className="flowchart-bottom-alert">{slide.bottomAlert}</div>
        )}
      </div>

      {/* Reference Box */}
      {slide.referenceBox && (
        <div className="flowchart-ref-box">
          <div className="flowchart-ref-title">{slide.referenceBox.title}</div>
          {slide.referenceBox.lines.map((line, idx) => (
            <div key={idx} className="flowchart-ref-line">
              <RichTextView text={line} theme={theme} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
