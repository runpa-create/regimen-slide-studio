import type { DesignTheme } from '../types/regimen';

export interface TextRun {
  text: string;
  color?: 'red' | 'blue' | 'green';
  bold?: boolean;
  underline?: boolean;
}

const TOKEN_REGEX = /\{(red|blue|green|u|b|blue-u|red-u|green-u):([^}]+)\}/g;

/**
 * Parses lightweight inline formatting tags like:
 *   {red:text}, {blue:text}, {green:text}, {u:text}, {b:text}, {blue-u:text}, {red-u:text}
 * into flat TextRun arrays shared between React preview and PPTX export.
 */
export function parseRichText(input: string): TextRun[] {
  if (!input) return [];
  const runs: TextRun[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  TOKEN_REGEX.lastIndex = 0;
  while ((match = TOKEN_REGEX.exec(input)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ text: input.slice(lastIndex, match.index) });
    }
    const tag = match[1];
    const content = match[2];
    const run: TextRun = { text: content };
    if (tag === 'red') {
      run.color = 'red';
      run.bold = true;
    } else if (tag === 'blue') {
      run.color = 'blue';
      run.bold = true;
    } else if (tag === 'green') {
      run.color = 'green';
      run.bold = true;
    } else if (tag === 'u') {
      run.underline = true;
    } else if (tag === 'b') {
      run.bold = true;
    } else if (tag === 'blue-u') {
      run.color = 'blue';
      run.bold = true;
      run.underline = true;
    } else if (tag === 'red-u') {
      run.color = 'red';
      run.bold = true;
      run.underline = true;
    } else if (tag === 'green-u') {
      run.color = 'green';
      run.bold = true;
      run.underline = true;
    }
    runs.push(run);
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    runs.push({ text: input.slice(lastIndex) });
  }
  return runs;
}

export function resolveRunHex(
  run: TextRun,
  theme: DesignTheme,
  defaultHex?: string
): string {
  if (run.color === 'red') return theme.accentRed;
  if (run.color === 'blue') return theme.accentBlue;
  if (run.color === 'green') return theme.accentGreen;
  return defaultHex ?? theme.textColor;
}

export function stripHexHash(hex: string): string {
  return hex.replace(/^#/, '').toUpperCase();
}
