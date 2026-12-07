import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  server: { host: '::', port: 8080 },
  preview: { host: '::', port: 8080 },
  build: { chunkSizeWarningLimit: 1500 },
});
