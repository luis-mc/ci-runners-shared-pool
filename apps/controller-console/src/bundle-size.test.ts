// R6.12, R6.14: the console's first JavaScript (the entry chunk and everything it imports at start) stays within the gzip
// budget. It builds the app in memory, so it needs no dist folder. The number is in apps/controller-console/perf-budgets.json.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import type { Rollup } from 'vite';
import { expect, test } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const budgets = JSON.parse(
  readFileSync(resolve(here, '../perf-budgets.json'), 'utf8'),
) as { firstJavaScriptGzipBytes: number };

// CRSP442 (R6.14): the first JavaScript is the entry and what it imports at start. Analytics, Insights and Settings are
// the only chunks fetched later; each stays under this cap (gzip bytes) so one of them cannot grow into the first page.
const FIRST_JAVASCRIPT_TARGET = 270_000;
const SCREEN_CHUNK_CAP = 40_000;
const ON_DEMAND = ['AnalyticsScreens', 'InsightsScreens', 'SettingsScreens'];

test('the first JavaScript is within the gzip budget and the three screens are chunks of their own', async () => {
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
  // Exactly the three screens load later, one chunk each, and none of them is in the first JavaScript.
  expect(later.map((c) => c.name).sort()).toEqual([...ON_DEMAND].sort());
  for (const c of later) expect(gzipOf(c.fileName)).toBeLessThanOrEqual(SCREEN_CHUNK_CAP);
}, 10_000);
