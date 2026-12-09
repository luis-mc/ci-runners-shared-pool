// LOOK240: the second build pass: the Themes as CSS page alone (`themes-css/index.html`) into the same `dist`, so the
// Review app's own chunks are the same as without it. The dev server serves both pages from `vite.config.ts`.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config.ts';

const APP = dirname(fileURLToPath(import.meta.url));

export default mergeConfig(
  base,
  defineConfig({
    build: {
      emptyOutDir: false,
      rollupOptions: { input: { themes: resolve(APP, 'themes-css/index.html') } },
    },
  }),
);
