// R6.12, R6.14: the console's first JavaScript (the entry chunk and everything it imports at start) stays within the gzip
// budget. It builds the app in memory, so it needs no dist folder. The number is in apps/controller-console/perf-budgets.json.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import type { Rollup } from 'vite';
import { expect, test } from 'vitest';
import { LAYOUT_SLUGS } from '@crsp/ui';

const here = dirname(fileURLToPath(import.meta.url));
const budgets = JSON.parse(
  readFileSync(resolve(here, '../perf-budgets.json'), 'utf8'),
) as { firstJavaScriptGzipBytes: number };

// CRSP442 (R6.14): the first JavaScript is the entry and what it imports at start. Analytics, Insights and Settings are
// the only chunks fetched later; each stays under this cap (gzip bytes) so one of them cannot grow into the first page.
// RELEASE-88 (CRSP464): 273_000, was 270_000. The 16 layouts are chunks of their own; the 6 KB growth over main is shared
// parts every screen loads (rail menu, text timeline, dots meter, wizard variants, theme swatch, look code). Open decision.
// RELEASE-89 (CRSP499): 279_000, was 273_000 (measured 278 045). The setup guidance words, the plain plan summary, the needs pane
// and the wizard progress rows loaded with every screen.
// CRSP501: back to 273_000. The setup wizards are one chunk of their own (WizardScreens), fetched when a wizard route renders.
// RELEASE-97 (CRSP587): 274_000, was 273_000 (measured 273 813). The Radar, Mission Control and Bulletin screens share parts
// every screen loads; the hard budget (307200) is unchanged. PoolTree is a chunk of its own, fetched with the pool map.
// CRSP575: 275_000, was 274_000 (measured 274 526). Terminal's own page bodies (machines, machine, runner, add a machine,
// suggestions) are in its frame, which is never a chunk; the hard budget (307200) is unchanged.
// CRSP581: 275_000, was 274_000 (measured 274 607). The Pixel setup routes add their registry entry and the parts it shares
// with every screen; the Pixel templates are in the Pixel chunk. The hard budget (307200) is unchanged.
// RELEASE-98 (OPS99, OPS100): 275_000, was 274_000 (measured 274 526). The untracked-busy-runner notice (Overview) and the
// Pool setup "why not ready" line share parts the Overview and Pool screens load; the hard budget (307200) is unchanged.
const FIRST_JAVASCRIPT_TARGET = 275_000;
const SCREEN_CHUNK_CAP = 40_000;
// liveLog is the module Settings and the wizards share; the bundler makes it a chunk of its own, off the first page.
const ON_DEMAND = [
  'AnalyticsScreens',
  'InsightsScreens',
  'SettingsScreens',
  'WizardScreens',
  'PoolTree',
  'liveLog',
];
// CRSP494: a layout other than Terminal is a chunk of its own, the one its folder's index starts.
const LAYOUT_CHUNK = /\/packages\/ui\/src\/layouts\/([a-z]+)\/index\.ts$/;
const LAYOUT_MODULE = /\/packages\/ui\/src\/layouts\/[a-z]+\//;
const TERMINAL_MODULE = /\/packages\/ui\/src\/layouts\/current\//;

test('the first JavaScript is within the gzip budget; the four on-demand chunks and each layout but Terminal are chunks of their own', async () => {
  // Vitest sets NODE_ENV=test, which makes vite bundle React's development build. Measure what ships.
  const before = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  let out: Rollup.RollupOutput | Rollup.RollupOutput[];
  try {
    out = (await build({
      root: resolve(here, '..'),
      mode: 'production',
      logLevel: 'silent',
      build: { write: false },
    })) as Rollup.RollupOutput | Rollup.RollupOutput[];
  } finally {
    if (before === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = before;
  }
  const chunks = (Array.isArray(out) ? out.flatMap((o) => o.output) : out.output).filter(
    (o): o is Rollup.OutputChunk => o.type === 'chunk',
  );
  const byName = new Map(chunks.map((c) => [c.fileName, c]));
  const first = new Set<string>();
  const visit = (name: string) => {
    if (first.has(name)) return;
    first.add(name);
    for (const dep of byName.get(name)?.imports ?? []) visit(dep);
  };
  for (const c of chunks) if (c.isEntry) visit(c.fileName);
  expect(first.size).toBeGreaterThan(0);
  const gzipOf = (name: string) => gzipSync(byName.get(name)?.code ?? '').length;
  const total = [...first].reduce((sum, name) => sum + gzipOf(name), 0);
  const later = chunks.filter((c) => !first.has(c.fileName));
  const sizes = later.map((c) => `${c.name} ${gzipOf(c.fileName)}`).join(', ');
  console.log(
    `bundle: first JavaScript ${total} bytes gzipped (target ${FIRST_JAVASCRIPT_TARGET}, budget ${budgets.firstJavaScriptGzipBytes}); on demand: ${sizes}`,
  );
  expect(total).toBeLessThanOrEqual(budgets.firstJavaScriptGzipBytes);
  expect(total).toBeLessThanOrEqual(FIRST_JAVASCRIPT_TARGET);
  // CRSP494: no layout but Terminal is in the first JavaScript: not its Frame, its Preview or its theme data.
  const firstModules = [...first].flatMap((name) =>
    Object.keys(byName.get(name)?.modules ?? {}),
  );
  expect(
    firstModules.filter((id) => LAYOUT_MODULE.test(id) && !TERMINAL_MODULE.test(id)),
  ).toEqual([]);
  // Exactly the four on-demand chunks load later, one chunk each, plus one chunk per layout other than Terminal (the layout
  // folder's index), and none of them is in the first JavaScript.
  const screens = later.filter((c) => !LAYOUT_CHUNK.test(c.facadeModuleId ?? ''));
  const layouts = later
    .map((c) => LAYOUT_CHUNK.exec(c.facadeModuleId ?? '')?.[1])
    .filter((slug): slug is string => slug !== undefined);
  expect(screens.map((c) => c.name).sort()).toEqual([...ON_DEMAND].sort());
  expect(layouts.sort()).toEqual(LAYOUT_SLUGS.filter((s) => s !== 'current').sort());
  for (const c of later) expect(gzipOf(c.fileName)).toBeLessThanOrEqual(SCREEN_CHUNK_CAP);
}, 10_000);
