import { defineConfig } from 'vite';

// `base: './'` makes the build work from any sub-path (GitHub Pages, itch.io, a USB stick...).
export default defineConfig({
  base: './',
  server: { port: 8080, open: true },
  // Phaser alone is ~1.5 MB minified, so raise the warning limit.
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
});
