/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the app under /<repository>/.
const base = process.env.HEARTHBOOK_BASE ?? '/hearthbook/';

/**
 * Image decoders and standard fonts of pdf.js (KA1), served under pdfjs/ with their own names,
 * because pdf.js looks them up by name while reading a PDF.
 */
function pdfjsAssets(): Plugin {
  const files = new Map<string, string>();
  for (const folder of ['wasm', 'standard_fonts']) {
    const dir = `node_modules/pdfjs-dist/${folder}`;
    // quickjs runs scripts inside PDFs; the app never does that.
    for (const name of readdirSync(dir)) if (!name.startsWith('quickjs')) files.set(name, `${dir}/${name}`);
  }
  return {
    name: 'pdfjs-assets',
    configureServer(server) {
      server.middlewares.use(`${base}pdfjs/`, (request, response, next) => {
        const file = files.get((request.url ?? '').replace(/^\//, '').replace(/\?.*$/, ''));
        if (!file) return next();
        if (file.endsWith('.wasm')) response.setHeader('Content-Type', 'application/wasm');
        response.end(readFileSync(file));
      });
    },
    generateBundle() {
      for (const [name, file] of files) this.emitFile({ type: 'asset', fileName: `pdfjs/${name}`, source: readFileSync(file) });
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    react(),
    pdfjsAssets(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Hearthbook',
        short_name: 'Hearthbook',
        description: 'Vorbereiten, am Tisch spielen, nachbereiten – für Pen-and-Paper-Runden.',
        lang: 'de',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#14161b',
        theme_color: '#14161b',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Everything the app needs ships in the precache, so it runs fully offline.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2,wasm,pfb,ttf}'],
        // The first visit is offline-ready at once: parts loaded later (pdf.js) also come from the precache.
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
