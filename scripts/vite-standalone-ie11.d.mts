import type { Plugin } from 'vite';

export interface StandaloneIe11Options {
  copyToRootFile?: string | null;
}

export function standaloneIe11Plugin(options?: StandaloneIe11Options): Plugin;
