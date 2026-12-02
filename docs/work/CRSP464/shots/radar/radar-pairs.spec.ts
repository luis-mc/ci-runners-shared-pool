// CRSP508: shoots the app side of the Radar pairs from the prototype's own demo pool (radar-data.ts), dark, text size 100,
// at 1300 and 393 px, with the clock frozen at the prototype's "Data as of". Writes <route>-<width>-app.png and .json (the
// layout skeleton). The last test runs the drift check (pair.py check) and fails when a route is over its threshold.
// Env: SHOTS_DIR (out), RADAR_PROTO_DATA (json), RADAR_CONSOLE_DIST (built console), RADAR_TOOLS (dir of the harness),
// SHOTS_ROUTES (optional comma list), RADAR_ENFORCE=0 to skip the drift test.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';
import { insightsApi } from './insights-fixtures';
import { reviewApi } from './review-fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';
import { AS_OF, IDS, overview, radarApi } from './radar-data';

test.use({ launchOptions: { executablePath: process.env.PW_CHROME } });
const TOOLS = resolve(process.env.RADAR_TOOLS ?? '.');
const OUT = resolve(process.env.SHOTS_DIR ?? 'test-results/radar-shots');
const DIST = resolve(process.env.RADAR_CONSOLE_DIST ?? 'apps/controller-console/dist');
const cfg = JSON.parse(readFileSync(join(TOOLS, 'routes.json'), 'utf8')) as {
  widths: number[];
  routes: { name: string; app: string }[];
};
const skeleton = readFileSync(join(TOOLS, 'skeleton-eval.js'), 'utf8');
const EXEMPT = JSON.parse(readFileSync(join(TOOLS, 'exempt.json'), 'utf8')) as Record<string, { name: string; app: string }[]>;
const exemptOf = (route: string) => (EXEMPT[route] ?? []).map((e) => ({ name: e.name, sel: e.app }));
const only = process.env.SHOTS_ROUTES ? process.env.SHOTS_ROUTES.split(',') : undefined;
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };

let base = '';
let server: ReturnType<typeof createServer>;
test.beforeAll(async () => {
  expect(existsSync(join(DIST, 'index.html')), 'build the console first').toBe(true);
  server = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]!);
    const file = join(DIST, path);
    const known = path !== '/' && existsSync(file) && extname(file) !== '';
    const target = known ? file : join(DIST, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'text/html' });
    res.end(readFileSync(target));
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  mkdirSync(OUT, { recursive: true });
});
test.afterAll(() => server.close());

for (const r of cfg.routes)
  for (const width of cfg.widths) {
    if (only && !only.includes(r.name)) continue;
    test(`radar ${r.name} ${width}`, async ({ page }) => {
      const mock = radarApi(insightsApi(jobsAndDoctor(reviewApi(signedIn()))));
      await mock.install(page);
      // The event stream stays open with the one snapshot the page loaded (an EventSource stand-in; a fulfilled route
      // would end the stream and the page would show "Live updates paused").
      await page.addInitScript(
        (data) => {
          const Real = window.EventSource;
          class Open {
            onopen: ((e: unknown) => void) | null = null;
            onerror: ((e: unknown) => void) | null = null;
            onmessage: ((e: { data: string; lastEventId?: string }) => void) | null = null;
            readyState = 1;
            private ls: Record<string, ((e: { data: string; lastEventId?: string }) => void)[]> = {};
            constructor() {
              setTimeout(() => {
                this.onopen?.({});
                for (const f of this.ls['snapshot'] ?? []) f({ data, lastEventId: '1' });
                this.onmessage?.({ data, lastEventId: '1' });
              }, 0);
            }
            addEventListener(t: string, f: (e: { data: string; lastEventId?: string }) => void) {
              (this.ls[t] ??= []).push(f);
            }
            close() {}
          }
          window.EventSource = function (url: string, init?: EventSourceInit) {
            return String(url).includes('/api/v1/events') ? new Open() : new Real(url, init);
          } as unknown as typeof EventSource;
        },
        JSON.stringify({ id: '1', type: 'snapshot', at: AS_OF, snapshot: overview }),
      );
      const misses: string[] = [];
      page.on('response', (res) => {
        if (res.status() === 404 && res.url().includes('/api/v1/')) misses.push(new URL(res.url()).pathname);
      });
      await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
      await page.clock.setFixedTime(AS_OF);
      await page.setViewportSize({ width, height: 900 });
      const url = r.app.replace('{machine}', IDS.machine).replace('{run}', String(IDS.run)).replace('{runnerMachine}', IDS.runnerMachine);
      await page.goto(base + url);
      await page.waitForLoadState('networkidle');
      await page.locator('h1').first().waitFor();
      await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
      await page.evaluate(() => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))));
      await page.waitForTimeout(400);
      const name = `${r.name}-${width}-app`;
      if (process.env.DUMP_SEL)
        writeFileSync(join(OUT, `${name}.dump.txt`), await page.evaluate((sel) => { const e = document.querySelector(sel); const out: string[] = []; for (let n: Element | null = e; n; n = n.parentElement) { const cs = getComputedStyle(n); out.push(`${n.tagName.toLowerCase()}.${n.className} pos=${cs.position} disp=${cs.display}`); } return out.join('\n'); }, process.env.DUMP_SEL));
      await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: true });
      await page.evaluate((e) => { (window as unknown as { __RADAR_EXEMPT__: unknown }).__RADAR_EXEMPT__ = e; }, exemptOf(r.name));
      writeFileSync(join(OUT, `${name}.json`), JSON.stringify(await page.evaluate(skeleton)));
      writeFileSync(join(OUT, `${name}.misses.txt`), [...new Set(misses)].join('\n'));
    });
  }

test('drift check: every shot is within the threshold of its prototype shot', () => {
  test.skip(process.env.RADAR_ENFORCE === '0', 'RADAR_ENFORCE=0');
  const args = [join(TOOLS, 'pair.py'), 'check', OUT, ...(only ? [`--routes=${only.join(',')}`] : [])];
  // Exit code non-zero (an Error here) when a route drifts more than the threshold.
  execFileSync(process.env.RADAR_PY ?? 'python3', args, { stdio: 'inherit' });
});
