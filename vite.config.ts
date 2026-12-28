import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';
import { standaloneIe11Plugin } from './scripts/vite-standalone-ie11.mjs';

export default defineConfig(({ mode }) => {
  const isStandalone = mode === 'standalone';
  return {
    base: isStandalone ? './' : '/',
    plugins: isStandalone
      ? [
          react(),
          standaloneIe11Plugin({
            copyToRootFile: 'RegimenSlideStudio.html',
          }),
        ]
      : [
          react(),
          legacy({
            targets: ['ie >= 11'],
            additionalLegacyPolyfills: [
              'regenerator-runtime/runtime',
              'whatwg-fetch',
            ],
            renderLegacyChunks: true,
            modernPolyfills: false,
          }),
        ],
    build: isStandalone
      ? {
          assetsInlineLimit: 100000000,
          cssCodeSplit: false,
          minify: false,
          rollupOptions: {
            output: {
              format: 'iife',
              name: 'RegimenSlideStudio',
              inlineDynamicImports: true,
            },
          },
        }
      : {
          rollupOptions: {
            output: {
              manualChunks(id) {
                if (id.includes('node_modules/pptxgenjs')) return 'pptx';
                if (id.includes('node_modules/@supabase')) return 'supabase';
                return undefined;
              },
            },
          },
        },
    server: {
      port: 5173,
      strictPort: false,
    },
  };
});
