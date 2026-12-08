/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH is set by the GitHub Pages workflow (e.g. "/hotaru/").
const base = process.env.BASE_PATH ?? '/';

// shown on the title screen, so you can tell which version you're running (UTC)
const build = new Date().toISOString().slice(0, 16).replace('T', ' ');

export default defineConfig({
  base,
  define: { __BUILD__: JSON.stringify(build) },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
  },
  worker: { format: 'es' },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
  plugins: [
    // the current build id, fetched (never cached) by the in-game update check
    { name: 'hotaru-version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.ver', source: build }); } },
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      // The manifest is hand-written in public/ so iOS meta tags and icons stay in one place.
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webmanifest,json,svg,txt}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        // A new version takes over as soon as it has downloaded; the running game keeps its
        // code (it loads nothing lazily) and the next start is the new version.
        skipWaiting: true,
        clientsClaim: true,
        // Never touch the network at runtime: no runtimeCaching rules at all.
      },
      devOptions: { enabled: false },
    }),
  ],
});
