import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/byteloom/' : '/',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          xyflow: ['@xyflow/react'],
          pdf: ['pdf-lib'],
          archive: ['jszip', 'papaparse', 'gifenc'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
}));
