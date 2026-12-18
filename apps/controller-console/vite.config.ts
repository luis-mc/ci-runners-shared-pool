import react from '@vitejs/plugin-react';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

// The dev server proxies the controller so the app can call /healthz and /api. The controller
// serves plain HTTP on 127.0.0.1 (R5.1, D38), and it sends the controller's own Origin because the controller refuses a
// change from another one (R6.2).
const controller = 'http://127.0.0.1:8460';
const toController = {
  target: controller,
  configure: (proxy: {
    on: (
      e: string,
      f: (req: { setHeader: (k: string, v: string) => void }) => void,
    ) => void;
  }) => {
    proxy.on('proxyReq', (req) => req.setHeader('Origin', controller));
  },
};

// CRSP296, CRSP442 (web-console R6.14): ship every compressible hashed asset (.js, .css) next to a gzip and a brotli copy, made once at build time.
// The controller serves the copy the browser asks for (apps/controller/internal/webui) and never compresses at request time.
function precompress(): Plugin {
  let outDir = 'dist';
  let write = true;
  return {
    name: 'crsp-precompress',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      write = config.build.write;
    },
    // After the write: vite adds the stylesheet late, so read what is on disk.
    closeBundle() {
      const assets = join(outDir, 'assets');
      if (!write || !existsSync(assets)) return;
      for (const name of readdirSync(assets)) {
        if (!/\.(js|css)$/.test(name)) continue;
        const data = readFileSync(join(assets, name));
        writeFileSync(
          join(assets, `${name}.br`),
          brotliCompressSync(data, {
            params: {
              [constants.BROTLI_PARAM_QUALITY]: 11,
              [constants.BROTLI_PARAM_SIZE_HINT]: data.length,
            },
          }),
        );
        writeFileSync(join(assets, `${name}.gz`), gzipSync(data, { level: 9 }));
      }
    },
  };
}

// R6.14, LOOK439 (D811): the only dynamic imports left in the build. They name one of six `...Screens.ts` files, the one file a screen (or the setup wizards, CRSP501) loads on demand.
const ON_DEMAND_FILE =
  /\/(Analytics|Insights|Settings|Wizard|AddMachine|TurnOn)Screens(\.ts)?$/;

// CRSP494 (R6.14): a layout other than Terminal is a chunk of its own, loaded by the layout registry from the layout's
// folder (`import('./<slug>/index')` in `packages/ui/src/layouts/registry.ts`); every other dynamic import is inlined.
// LOOK176: a layout's visual page (`visuals.ts`, `import('./<slug>/visual')`) is a chunk of its own too, fetched with the visual page.
const LAYOUT_REGISTRY = /\/packages\/ui\/src\/layouts\/(registry|visuals)\.ts$/;
// LOOK260 (D442): a layout's Preview (the picker's picture) is its chunk now that every layout draws the shared frame;
// `index` stays for the layout folders that still have one until LOOK261 deletes the frames.
const LAYOUT_CHUNK = /^\.\/[a-z]+\/(index|visual|Preview)$/;

/**
 * Turns every other `import('./screen')` of the app into a static import, so Analytics, Insights and Settings are the
 * only screens (and the setup wizards) built as chunks of their own and everything else is in the first JavaScript (web-console R6.14).
 * The source keeps its `later(() => import(...))` calls, so a screen can be moved to a chunk by naming one of those files.
 */
function inlineScreens(): Plugin {
  return {
    name: 'crsp-inline-screens',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/src\/.*\.tsx?$/.test(id) || /\.test\.tsx?$/.test(id)) return null;
      const found: string[] = [];
      const out = code.replace(/\bimport\(\s*'(\.[^']+)'\s*\)/g, (all, spec: string) => {
        if (ON_DEMAND_FILE.test(spec)) return all;
        if (LAYOUT_REGISTRY.test(id) && LAYOUT_CHUNK.test(spec)) return all;
        found.push(spec);
        return `Promise.resolve(__screen${found.length - 1})`;
      });
      if (!found.length) return null;
      const head = found
        .map((spec, i) => `import * as __screen${i} from '${spec}';`)
        .join('\n');
      return { code: `${head}\n${out}`, map: null };
    },
  };
}

/**
 * One first script (web-console R6.14). The bundler treats the entry like any other chunk and cuts a shared chunk for every
 * set of on-demand chunks that import the same module; the first JavaScript then loads all of those chunks, and each one
 * compresses on its own (about 7 KB of gzip over one script). So every module the entry reaches by static imports goes into
 * one chunk, and an on-demand chunk keeps only what only it reaches. A barrel re-exports modules the page never uses, so
 * a module that only a barrel reaches stays where the bundler puts it; a layout other than Terminal never joins the script.
 */
const OTHER_LAYOUT = /\/packages\/ui\/src\/layouts\/(?!current\/)[a-z]+\//;
const BARREL = /\/packages\/ui\/src\/(?:[a-z]+\/)?index\.ts$/;
function firstScriptChunks() {
  const memo = new Map<string, boolean>();
  return (
    id: string,
    api: {
      getModuleInfo: (
        id: string,
      ) => { isEntry: boolean; importers: readonly string[] } | null;
    },
  ): string | undefined => {
    if (OTHER_LAYOUT.test(id) || BARREL.test(id)) return undefined;
    const reached = (m: string, seen: Set<string>): boolean => {
      const known = memo.get(m);
      if (known !== undefined) return known;
      if (seen.has(m)) return false;
      seen.add(m);
      const info = api.getModuleInfo(m);
      const yes =
        !!info &&
        (info.isEntry || info.importers.some((p) => !BARREL.test(p) && reached(p, seen)));
      if (yes) memo.set(m, true);
      return yes;
    };
    return reached(id, new Set()) ? 'app' : undefined;
  };
}

export default defineConfig({
  // CRSP723: the version this build was made for ('' in dev and tests), so a page can tell the service now runs a newer one.
  define: { __CRSP_VERSION__: JSON.stringify(process.env.CRSP_VERSION ?? '') },
  plugins: [inlineScreens(), react(), precompress()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // One first script and one stylesheet (R6.14). Analytics, Insights and Settings are the only screens built as chunks of
    // their own, fetched when their route first renders, so there is no modulepreload list.
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { manualChunks: firstScriptChunks() } },
  },
  server: {
    proxy: {
      '/healthz': toController,
      '/api': toController,
    },
  },
});
