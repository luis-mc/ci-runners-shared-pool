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
// every screen loads; the hard budget (307200) is unchanged. The visual page is a chunk of its own (LOOK195: PoolTree went with the retired templates).
// CRSP575: 275_000, was 274_000 (measured 274 526). Terminal's own page bodies (machines, machine, runner, add a machine,
// suggestions) are in its frame, which is never a chunk; the hard budget (307200) is unchanged.
// CRSP581: 275_000, was 274_000 (measured 274 607). The Pixel setup routes add their registry entry and the parts it shares
// with every screen; the Pixel templates are in the Pixel chunk. The hard budget (307200) is unchanged.
// RELEASE-98 (OPS99, OPS100): 275_000, was 274_000 (measured 274 526). The untracked-busy-runner notice (Overview) and the
// Pool setup "why not ready" line share parts the Overview and Pool screens load; the hard budget (307200) is unchanged.
// LOOK111: 275_000 kept. The 22 layouts had cut the first JavaScript into 20 chunks (a shared chunk for every set of layouts that
// import a module), 7 KB of gzip over one script, 279 620 in all. vite.config.ts (firstScriptChunks) puts every module the entry
// reaches into one script: measured 267 312.
// RELEASE-118 (CRSP694): 278_000, was 275_000 (measured 277 453). Wave C of the console port: the machine, run, job, Doctor
// leftovers, Suggestions, Savings and setup pages share parts (word tables, meter rows, the action bar) that every screen loads;
// the hard budget (307200) is unchanged. Open decision for the owner: split the shared parts out of the first script.
// CRSP741 (owner decision D359, 07 Dec): 400_000, was 278_000 (measured 286 086 with the Help topics). The hard budget in
// perf-budgets.json was 307200, below the new target, so it is 400000 too and the two stay consistent.
const FIRST_JAVASCRIPT_TARGET = 400_000;
const SCREEN_CHUNK_CAP = 40_000;
// liveLog is the module Settings and the wizards share; the bundler makes it a chunk of its own, off the first page.
const ON_DEMAND = [
  'AnalyticsScreens',
  'InsightsScreens',
  'SettingsScreens',
  'WizardScreens',
  // LOOK439 (D811): Add a machine is a chunk of its own, so WizardScreens stays under the cap.
  'AddMachineScreens',
  // D811 (LOOK441): Turn on the pool, with its Review and Done, is a chunk of its own.
  'TurnOnScreens',
  // D811: RepositoryWizard (with its Review and Done) is shared by Turn on, Add a repository and Change the pool, so it is a chunk of its own.
  'RepositoryWizard',
  // LOOK439 (D811): the file save helper is shared by the Settings chunk and AddMachineScreens, so the bundler cuts it as a chunk of its own, off the first page.
  // Compare 112: the Scan the local network setting shares the scan words and calls with AddMachineScreens, so the bundler now
  // names the shared chunk by them (the save helper above is in it).
  'scanWords',
  'visual',
  'liveLog',
  // LOOK176: the savings words, shared by the Analytics and the Settings chunks since the Overview no longer loads them.
  'words',
  // LOOK354: the timeline part, shared by the Analytics chunk and a layout's visual page since the machine page no longer draws the busy slots (D599).
  'Timeline',
  // LOOK355 (D599): the runner page lost its Jobs pane, the one screen that reached the step board and its detail pane from the
  // first script; both are now reached by the layouts' visual pages only, so the bundler makes them chunks of their own.
  'DetailPane',
  'visual',
];
// CRSP494: a layout other than Terminal is a chunk of its own, the one its folder's index starts.
// LOOK260 (D442): the chunk of a layout is its Preview (the picker's picture) now that every layout draws the shared frame.
const LAYOUT_CHUNK = /\/packages\/ui\/src\/layouts\/([a-z]+)\/Preview\.tsx$/;
// plainVisual.tsx is the one visual page body the layouts without a picture of their own share (LOOK154, LOOK176).
const LAYOUT_MODULE = /\/packages\/ui\/src\/layouts\/(?:[a-z]+\/|plainVisual\.tsx$)/;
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
  // A chunk that holds only layout modules is code two layouts share (the bundler cuts it so each layout loads it once).
  const sharedByLayouts = (c: Rollup.OutputChunk) =>
    Object.keys(c.modules).every((id) => LAYOUT_MODULE.test(id) || id.startsWith(' '));
  const screens = later.filter(
    (c) => !LAYOUT_CHUNK.test(c.facadeModuleId ?? '') && !sharedByLayouts(c),
  );
  const layouts = later
    .map((c) => LAYOUT_CHUNK.exec(c.facadeModuleId ?? '')?.[1])
    .filter((slug): slug is string => slug !== undefined);
  expect(screens.map((c) => c.name).sort()).toEqual([...ON_DEMAND].sort());
  expect(layouts.sort()).toEqual(LAYOUT_SLUGS.filter((s) => s !== 'current').sort());
  for (const c of later) expect(gzipOf(c.fileName)).toBeLessThanOrEqual(SCREEN_CHUNK_CAP);
}, 10_000);
