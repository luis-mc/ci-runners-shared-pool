/// <reference types="node" />
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * RES22: the Research area keeps the owner's choices in `research-state.json` at the app root, so the orchestrator
 * can read and change them. The dev server serves the file:
 *   GET  /__research/state  -> the file
 *   POST /__research/state  -> { "by": "owner" | "orchestrator", "features": { "<featureId>": { "status"?, "task"?, "prototypePath"? } } }
 * A POST changes one or many features in one write (temp file, then rename). A status change adds a history line.
 */
const STATE_FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  'research-state.json',
);
const STATUSES = [
  'chosen',
  'prototype-designing',
  'prototype-ready',
  'approved',
  'in-implementation',
  'built',
  'live',
  'unchosen',
] as const;

interface FeatureState {
  status: string;
  history: { status: string; at: string; by: string }[];
  task: string | null;
  prototypePath: string | null;
}
interface ResearchState {
  features: Record<string, FeatureState>;
}

function readState(): ResearchState {
  if (!existsSync(STATE_FILE)) return { features: {} };
  const parsed = JSON.parse(readFileSync(STATE_FILE, 'utf8')) as Partial<ResearchState>;
  return { features: parsed.features ?? {} };
}

function writeState(state: ResearchState): void {
  mkdirSync(dirname(STATE_FILE), { recursive: true });
  const tmp = `${STATE_FILE}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  renameSync(tmp, STATE_FILE);
}

const text = (v: unknown): string | null | undefined =>
  v === null ? null : typeof v === 'string' ? v : undefined;

function applyPatch(body: unknown): ResearchState {
  if (typeof body !== 'object' || body === null)
    throw new Error('The body is not a JSON object.');
  const { by, features } = body as { by?: unknown; features?: unknown };
  if (by !== 'owner' && by !== 'orchestrator')
    throw new Error('"by" is "owner" or "orchestrator".');
  if (typeof features !== 'object' || features === null)
    throw new Error('"features" is an object keyed by feature id.');
  const state = readState();
  const at = new Date().toISOString();
  for (const [id, raw] of Object.entries(features as Record<string, unknown>)) {
    if (typeof raw !== 'object' || raw === null)
      throw new Error(`"${id}" is not an object.`);
    const patch = raw as { status?: unknown; task?: unknown; prototypePath?: unknown };
    const old = state.features[id];
    const status = patch.status === undefined ? old?.status : patch.status;
    if (typeof status !== 'string' || !(STATUSES as readonly string[]).includes(status))
      throw new Error(`"${id}": status is one of ${STATUSES.join(', ')}.`);
    const task = text(patch.task);
    const prototypePath = text(patch.prototypePath);
    state.features[id] = {
      status,
      history:
        old?.status === status
          ? old.history
          : [...(old?.history ?? []), { status, at, by }],
      task: task === undefined ? (old?.task ?? null) : task,
      prototypePath:
        prototypePath === undefined ? (old?.prototypePath ?? null) : prototypePath,
    };
  }
  writeState(state);
  return state;
}

function researchState(): Plugin {
  const send = (res: ServerResponse, code: number, body: unknown) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(body));
  };
  const handle = (req: IncomingMessage, res: ServerResponse) => {
    if (req.method === 'GET') {
      try {
        send(res, 200, readState());
      } catch (e) {
        send(res, 500, { error: String(e) });
      }
      return;
    }
    if (req.method !== 'POST') {
      send(res, 405, { error: 'GET or POST.' });
      return;
    }
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      try {
        send(res, 200, applyPatch(JSON.parse(Buffer.concat(chunks).toString('utf8'))));
      } catch (e) {
        send(res, 400, { error: e instanceof Error ? e.message : String(e) });
      }
    });
  };
  return {
    name: 'crsp-research-state',
    configureServer(server) {
      server.middlewares.use('/__research/state', handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/__research/state', handle);
    },
  };
}

// LOOK119 review prototype. A plain client-rendered app with demo data and no API: it never talks to a controller.
// RES22: the one exception is the Research area's own state file, served by the dev server (above).
// LOOK240: the Themes as CSS section is its own page (`themes-css/index.html`, built by `vite.themes.config.ts` in a
// second pass so the chunks of this app stay as they were), so its snapshot of main's console and stylesheets never
// reach the other sections. `@snap/*` names that snapshot (`src/themes-css/snap`).
const SNAP = resolve(dirname(fileURLToPath(import.meta.url)), 'src/themes-css/snap');
const UI = resolve(dirname(fileURLToPath(import.meta.url)), '../../packages/ui/src');

export default defineConfig({
  plugins: [react(), researchState()],
  resolve: {
    // packages/ui has its own node_modules: one React and one router for the whole page.
    dedupe: ['react', 'react-dom', 'react-router-dom'],
    alias: [
      { find: /^@snap\/ui$/, replacement: `${SNAP}/ui/index.ts` },
      { find: /^@snap\/ui\/visuals$/, replacement: `${UI}/layouts/visuals.ts` },
      { find: /^@snap\/ui\/lifecycle$/, replacement: `${UI}/lifecycle.ts` },
      { find: /^@snap\/ui\/(.*\.css)$/, replacement: `${UI}/$1` },
      { find: /^@snap\/contract$/, replacement: `${SNAP}/contract/index.ts` },
    ],
  },
  server: {
    watch: { ignored: ['**/research-state.json', '**/research-state.json.*.tmp'] },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
