import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

/**
 * Конфигурация сборщика Vite.
 *
 * base: '/mindmap-app/' — необходимо для корректного развёртывания
 * приложения по адресу https://<username>.github.io/mindmap-app/.
 *
 * Алиас '@' указывает на каталог src/ и упрощает импорты:
 *   import { useMapsStore } from '@/store/mapsStore';
 */
export default defineConfig({
  base: '/mindmap-app/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    open: true,
  },
  preview: {
    port: 4173,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    chunkSizeWarningLimit: 1024,
  },
});
