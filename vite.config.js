import { defineConfig } from 'vite';

// Everything is addressed relative to index.html, so the build runs from any folder on any static host.
export default defineConfig({
  base: './',
  server: { port: 5190, strictPort: true },
  preview: { port: 5191, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
});
