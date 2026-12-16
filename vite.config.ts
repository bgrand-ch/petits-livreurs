import { defineConfig } from 'vite';

// `assets/` (models, icons, sounds, licences) is served as-is from the site root:
// assets/audio/ui/click-a.ogg → /audio/ui/click-a.ogg
export default defineConfig({
  publicDir: 'assets',
  build: {
    target: 'es2022',
    // One local bundle is intended (offline, no lazy loading); three.js alone is ~500 kB.
    chunkSizeWarningLimit: 800,
  },
  server: {
    port: 5173,
  },
});
