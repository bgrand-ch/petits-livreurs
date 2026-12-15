import { defineConfig } from 'vite';

// `assets/` (models, sounds, voices) is served as-is from the site root:
// assets/audio/voices/letsGo.mp3 → /audio/voices/letsGo.mp3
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
