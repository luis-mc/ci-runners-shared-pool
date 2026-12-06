// CRSP410: how long every console page takes to show its data, and what its API calls cost.
// Run against a controller seeded with `crsp-seed` (see docs/guides/perf-measuring.md):
//   node scripts/perf/measure-console.mjs --base http://127.0.0.1:18090 --cookie <session cookie> [--opens 5] [--json out.json]
// For each route it opens the page `--opens` times in headless Chromium. Open 1 is cold; open 2 is the warm number
// (the second open); all warm opens feed the API timing table. "Data shown" is the first moment the main region has
// content, no "Loading" text is left and no API call is in flight. The live stream is left out of the call table.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const base = arg('base', 'http://127.0.0.1:18090');
const cookie = arg('cookie', '');
const opens = Number(arg('opens', '5'));
const out = arg('json', '');
const only = arg('only', '');
const job = arg('job', '100010'); // a finished job id of the seed
const run = arg('run', '900011'); // its run
const openJob = arg('open-job', '');

const routes = [
  '/',
  '/setup/shared',
  '/setup/pool',
  '/setup/pool/runners',
  '/setup/shared/images',
  '/setup/pool/sizes',
  '/setup/repositories',
  '/setup/repositories/perf-org/repo1',
  '/setup/pool/machines/m1',
  '/setup/pool/machines/m2',
  '/setup/pool/runners/r-1-1',
  '/pool',
  '/pool/live',
  '/pool/queue',
  '/pool/jobs',
  '/pool/machines',
  `/pool/runs/${run}`,
  `/pool/jobs/${job}`,
  '/pool/machines/m1',
  '/analytics',
  '/analytics/tests',
  '/analytics/guardrails',
  '/analytics/insights',
  '/analytics/savings',
  '/analytics/compare',
  '/analytics/charts',
  '/analytics/elsewhere',
  '/doctor',
  '/notices',
  '/help',
  '/settings/access',
  '/settings/repositories',
  '/settings/console',
  '/settings/themes',
  '/settings/networking',
  '/settings/updates',
  '/settings/data',
  '/settings/audit',
  '/setup/shared/registry/budgets',
  '/setup/shared/registry/mirror',
].filter((r) => !only || r.includes(only));
if (openJob) routes.push(`/pool/jobs/${openJob}`);

const settle = () =>
  new Promise((resolve) => {
    let calm = 0;
    const tick = () => {
      const main = document.querySelector('main') ?? document.body;
      const text = main.innerText ?? '';
      const busy =
        window.__inflight > 0 ||
        /\bLoading\b/.test(text) ||
        main.querySelector('[aria-busy="true"]');
      if (!busy && text.trim().length > 30 && document.querySelector('h1')) calm++;
      else calm = 0;
      if (calm >= 3) return resolve(performance.now() - 60);
      if (performance.now() > 20000) return resolve(-1);
      setTimeout(tick, 20);
    };
    tick();
  });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
await ctx.addCookies([{ name: 'crsp_session', value: cookie, url: base }]);
await ctx.addInitScript(() => {
  window.__inflight = 0;
  const f = window.fetch;
  window.fetch = (...a) => {
    const u = String(a[0]?.url ?? a[0]);
    if (u.includes('/live') || u.includes('/events')) return f(...a);
    window.__inflight++;
    return f(...a).finally(() => {
      window.__inflight--;
    });
  };
});

const pct = (v, p) => {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)] : 0;
};
const results = [];
for (const route of routes) {
  const page = await ctx.newPage();
  const times = [];
  const starts = []; // per open: [first API call start, last API call start], ms after the navigation began
  const calls = new Map();
  let cur = 0;
  page.on('requestfinished', async (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith('/api/') || /\/(live|events|stream)\b/.test(u.pathname))
      return;
    const t = req.timing();
    const res = await req.response();
    let size = 0;
    try {
      size = (await res.body()).length;
    } catch {
      /* body gone */
    }
    const wire = req.sizes ? (await req.sizes()).responseBodySize : size;
    const key = `${req.method()} ${u.pathname}${u.search.replace(/(\d{10,})/g, 'N')}`;
    const c = calls.get(key) ?? [];
    c.push({
      open: cur,
      ms: t.responseEnd - t.requestStart,
      size,
      wire,
      status: res.status(),
    });
    calls.set(key, c);
  });
  for (let i = 0; i < opens; i++) {
    cur = i;
    await page.goto('about:blank');
    await page.goto(base + route, { waitUntil: 'commit' });
    await page.waitForLoadState('domcontentloaded');
    times.push(await page.evaluate(settle));
    starts.push(
      await page.evaluate(() => {
        const t = performance
          .getEntriesByType('resource')
          .filter(
            (e) => e.name.includes('/api/') && !/\/(live|events|stream)\b/.test(e.name),
          )
          .map((e) => e.startTime);
        return t.length ? [Math.min(...t), Math.max(...t)] : [-1, -1];
      }),
    );
  }
  await page.close();
  const apis = [...calls.entries()].map(([key, c]) => {
    const warm = c.filter((x) => x.open >= 1);
    return {
      key,
      n: c.length / opens,
      p95: pct(
        warm.map((x) => x.ms),
        0.95,
      ),
      max: Math.max(...warm.map((x) => x.ms), 0),
      kb: Math.max(...c.map((x) => x.size)) / 1024,
      wireKb: Math.max(...c.map((x) => x.wire)) / 1024,
      status: c[0].status,
    };
  });
  results.push({
    route,
    cold: times[0],
    warm: times[1],
    warmAll: times.slice(1),
    firstApi: starts[1]?.[0] ?? -1,
    lastApi: starts[1]?.[1] ?? -1,
    apis,
  });
  const slow = apis.filter((a) => a.p95 > 200 || a.wireKb > 50);
  console.log(
    `${route.padEnd(34)} cold ${String(Math.round(times[0])).padStart(6)} ms  warm ${String(Math.round(times[1])).padStart(6)} ms  api first ${String(Math.round(starts[1][0])).padStart(5)} last ${String(Math.round(starts[1][1])).padStart(5)} ms  calls ${apis.length}` +
      (slow.length
        ? '  SLOW: ' +
          slow
            .map(
              (a) =>
                `${a.key} p95=${Math.round(a.p95)}ms ${a.kb.toFixed(0)}KB (${a.wireKb.toFixed(0)}KB on the wire)`,
            )
            .join('; ')
        : ''),
  );
}
await browser.close();
if (out) writeFileSync(out, JSON.stringify(results, null, 2));
