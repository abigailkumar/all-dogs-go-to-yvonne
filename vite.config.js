import { defineConfig } from 'vite';

export default defineConfig({
  base: './',   // relative asset paths so the build works at any URL (incl. GitHub Pages /repo/)
  server: {
    port: 5173,
  },
  optimizeDeps: {
    include: ['phaser'],
  },
});
