import { defineConfig } from 'vite';

// Relative base keeps the SPA portable to GitHub Pages, IPFS and subpath hosts.
// TSX is transformed by Vite/esbuild; no framework plugin is required.
export default defineConfig({
  root: __dirname,
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
  server: { host: '0.0.0.0', port: 5173 },
});
