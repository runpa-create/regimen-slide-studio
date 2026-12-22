import React from 'react';
import type { DesignTheme } from '../types/regimen';
import { parseRichText, resolveRunHex } from '../utils/richText';

interface RichTextViewProps {
  text: string;
  theme: DesignTheme;
  defaultColor?: string;
}

export const RichTextView: React.FC<RichTextViewProps> = ({
  text,
  theme,
  defaultColor,
}) => {
  const lines = text.split('\n');
  return (
    <>
      {lines.map((line, lineIdx) => {
        const runs = parseRichText(line);
        return (
          <React.Fragment key={lineIdx}>
            {lineIdx > 0 && <br />}
            {runs.map((run, idx) => {
              const color = run.color
                ? resolveRunHex(run, theme, defaultColor)
                : defaultColor;
              return (
                <span
                  key={idx}
                  style={{
                    color,
                    fontWeight: run.bold ? 700 : undefined,
                    textDecoration: run.underline ? 'underline' : undefined,
                    textUnderlineOffset: run.underline ? '2px' : undefined,
                  }}
                >
                  {run.text}
                </span>
              );
            })}
          </React.Fragment>
        );
      })}
    </>
  );
};
