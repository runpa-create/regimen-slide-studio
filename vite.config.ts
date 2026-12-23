import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const isStandalone = mode === 'standalone';
  return {
    base: isStandalone ? './' : '/',
    plugins: isStandalone ? [react(), viteSingleFile()] : [react()],
    build: isStandalone
      ? {
          assetsInlineLimit: 100000000,
          cssCodeSplit: false,
          rollupOptions: {
            output: {
              inlineDynamicImports: true,
            },
          },
        }
      : {
          rollupOptions: {
            output: {
              manualChunks: {
                pptx: ['pptxgenjs'],
                supabase: ['@supabase/supabase-js'],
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
