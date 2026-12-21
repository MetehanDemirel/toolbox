/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { cpSync, existsSync } from 'node:fs';

/**
 * Runtime files that libraries fetch by URL (pdf.js cmaps/fonts, ffmpeg core) are copied from
 * node_modules into public/vendor, so they ship inside the exe and work offline.
 */
const VENDOR: [string, string][] = [
  ['node_modules/pdfjs-dist/cmaps', 'public/vendor/pdfjs/cmaps'],
  ['node_modules/pdfjs-dist/standard_fonts', 'public/vendor/pdfjs/standard_fonts'],
  ['node_modules/@ffmpeg/core/dist/esm', 'public/vendor/ffmpeg'],
  // OCR works out of the box: tesseract core + Turkish/English fast models (~6 MB).
  ...['tesseract-core-simd-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'].map((f): [string, string] => [`node_modules/tesseract.js-core/${f}`, `public/vendor/tesseract/core/${f}`]),
  ['node_modules/tesseract.js/dist/worker.min.js', 'public/vendor/tesseract/worker.min.js'],
  ['assets/tessdata', 'public/vendor/tesseract/lang'],
];
/** The ONNX runtime wasm is fetched through the app's model cache on first AI use; drop the bundled copy. */
const dropOrtWasm = () => ({
  name: 'drop-ort-wasm',
  generateBundle(_: unknown, bundle: Record<string, unknown>) {
    for (const k of Object.keys(bundle)) if (/ort-wasm.*\.wasm$/.test(k)) delete bundle[k];
  },
});
const vendorAssets = () => ({
  name: 'vendor-assets',
  buildStart() {
    for (const [from, to] of VENDOR) if (existsSync(from) && !existsSync(to)) cpSync(from, to, { recursive: true });
  },
});

// Same isolation headers the Rust server sends, so SharedArrayBuffer (ffmpeg.wasm) behaves identically in dev.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  plugins: [vendorAssets(), dropOrtWasm(), react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    strictPort: true,
    headers: isolation,
    proxy: { '/api': { target: 'http://127.0.0.1:47800', ws: true } },
  },
  // ffmpeg.wasm spawns its own module worker; pre-bundling breaks its relative imports.
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
