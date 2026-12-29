import type { DesignTheme } from '../types/regimen';

const memoryStorage: Record<string, string> = {};
let storageAvailableCache: boolean | null = null;

export function isIE11(): boolean {
  return Boolean(
    typeof document !== 'undefined' &&
      (document as Document & { documentMode?: number }).documentMode
  );
}

export function supportsCssVariables(): boolean {
  try {
    return Boolean(
      typeof window !== 'undefined' &&
        window.CSS &&
        typeof window.CSS.supports === 'function' &&
        window.CSS.supports('color', 'var(--ie-test)')
    );
  } catch {
    return false;
  }
}

export function isLocalStorageAvailable(): boolean {
  if (storageAvailableCache !== null) return storageAvailableCache;
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      storageAvailableCache = false;
      return false;
    }
    const testKey = '__rss_storage_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    storageAvailableCache = true;
    return true;
  } catch {
    storageAvailableCache = false;
    return false;
  }
}

/**
 * Safe localStorage get/set wrappers that gracefully fall back to in-memory
 * storage when IE11 runs from a local file:// URL (where localStorage is undefined).
 */
export function safeStorageGet(key: string): string | null {
  try {
    if (isLocalStorageAvailable()) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Fall back to memory storage
  }
  return Object.prototype.hasOwnProperty.call(memoryStorage, key)
    ? memoryStorage[key]
    : null;
}

export function safeStorageSet(key: string, value: string): void {
  memoryStorage[key] = value;
  try {
    if (isLocalStorageAvailable()) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore quota or IE11 file:// SecurityError
  }
}

export function deepClone<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  if (value === undefined) return value;
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Cross-browser Blob download helper supporting IE11's navigator.msSaveOrOpenBlob
 * as well as modern browsers' <a download> mechanism.
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const nav = window.navigator as Navigator & {
    msSaveOrOpenBlob?: (b: Blob, defaultName?: string) => boolean;
  };
  if (typeof nav.msSaveOrOpenBlob === 'function') {
    nav.msSaveOrOpenBlob(blob, fileName);
    return;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    if (a.parentNode) {
      a.parentNode.removeChild(a);
    }
  }, 150);
}

/**
 * Cross-browser clipboard copy helper supporting navigator.clipboard,
 * IE11 window.clipboardData, and document.execCommand('copy').
 * Never throws on IE11 restricted security zones; returns true if copied.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy copy methods
    }
  }

  const ieWindow = window as Window & {
    clipboardData?: { setData: (format: string, data: string) => boolean };
  };
  if (ieWindow.clipboardData && typeof ieWindow.clipboardData.setData === 'function') {
    try {
      if (ieWindow.clipboardData.setData('Text', text)) {
        return true;
      }
    } catch {
      // Fall through to execCommand fallback if IE11 zone denies clipboardData
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
      return Boolean(document.execCommand('copy'));
    } finally {
      if (textarea.parentNode) {
        textarea.parentNode.removeChild(textarea);
      }
    }
  } catch {
    return false;
  }
}

/**
 * IE11 does not support CSS Custom Properties (var(--...)).
 * Inject a concrete <style> tag mirroring the active slide theme variables so
 * live theme customization (colors, title size) works identically on IE11.
 */
export function syncIe11SlideThemeStyle(theme: DesignTheme): void {
  if (typeof document === 'undefined' || supportsCssVariables()) return;

  const styleId = 'ie11-slide-theme-style';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.type = 'text/css';
    (document.head || document.getElementsByTagName('head')[0]).appendChild(
      styleEl
    );
  }

  const titlePx = Math.round(theme.titleSizePt * 1.333);
  const border = theme.borderColor || '#111111';
  const accentRed = theme.accentRed || '#D90000';

  const cssText = [
    `.slide-main-title { font-size: ${titlePx}px; }`,
    `.overview-frame { border-color: ${border}; }`,
    `.overview-group-dashed { border-top-color: ${border}; }`,
    `.overview-schedule-table { border-bottom-color: ${border}; }`,
    `.overview-schedule-table thead th { border-bottom-color: ${border}; }`,
    `.schedule-header-label, .schedule-row-label { border-right-color: ${border}; }`,
    `.infusion-box, .infusion-oral-premed, .infusion-side-box, .infusion-oral-instruction { border-color: ${border}; }`,
    `.infusion-side-table, .infusion-side-table th, .infusion-side-table td { border-color: ${border}; }`,
    `.info-notice-block.style-formula { border-color: ${border}; }`,
    `.info-notice-block.style-alert { border-color: ${border}; color: ${accentRed}; }`,
    `.protocol-table, .protocol-table th, .protocol-table td { border-color: ${border}; }`,
  ].join('\n');

  styleEl.textContent = cssText;
}
