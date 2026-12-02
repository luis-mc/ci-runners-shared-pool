// Shoots the LOOK76 prototype (Radar layout, dark, text size 100) for the pair harness.
// Env: PROTO_DIST (built apps/console-concepts/dist), OUT (directory), PW_FROM (a directory whose node_modules has
// @playwright/test), ROUTES (optional comma list), WIDTHS (optional comma list).
// Writes <route>-<width>-proto.png and <route>-<width>-proto.json (the layout skeleton) per route and width.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const need = (n) => {
  const v = process.env[n];
  if (!v) throw new Error(`set ${n}`);
  return v;
};
const dist = resolve(need('PROTO_DIST'));
const out = resolve(need('OUT'));
const { chromium } = createRequire(join(resolve(need('PW_FROM')), 'x.js'))('@playwright/test');
const cfg = JSON.parse(readFileSync(join(here, 'routes.json'), 'utf8'));
const skeleton = readFileSync(join(here, 'skeleton-eval.js'), 'utf8');
const EXEMPT = JSON.parse(readFileSync(join(here, 'exempt.json'), 'utf8'));
const exemptOf = (route) => (EXEMPT[route] ?? []).map((e) => ({ name: e.name, sel: e.proto }));
const only = process.env.ROUTES?.split(',');
const widths = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : cfg.widths;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};
// The review scaffolding of the prototype is not ported: the gallery bar (layout and theme pickers, page numbers,
// the Gallery link) and the skip link. Hidden for the shot only.
const HIDE = '.shell-bar, .shell-bar-room, .kit-skip { display: none !important; }';
const PREFS = { layout: 'radar', theme: 'default', mode: 'dark', graphs: 'blocks', textSize: 100 };

const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const file = join(dist, path);
  const known = path !== '/' && existsSync(file) && extname(file) !== '';
  const target = known ? file : join(dist, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'text/html' });
  res.end(readFileSync(target));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(
  process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
);
try {
  for (const r of cfg.routes) {
    if (only && !only.includes(r.name)) continue;
    for (const width of widths) {
      const ctx = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme: 'dark',
        timezoneId: 'UTC',
        locale: 'en-US',
        reducedMotion: 'reduce',
      });
      const page = await ctx.newPage();
      await page.addInitScript(
        (p) => window.localStorage.setItem('crsp.console-concepts.prefs', JSON.stringify(p)),
        PREFS,
      );
      await page.clock.setFixedTime(cfg.asOf);
      await page.goto(`${base}/l/radar/${r.proto}?mode=dark`);
      await page.waitForLoadState('networkidle');
      await page.addStyleTag({ content: HIDE });
      await page.locator('h1').first().waitFor();
      await page.evaluate(
        () => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))),
      );
      await page.waitForTimeout(400);
      const name = `${r.name}-${width}-proto`;
      await page.screenshot({ path: join(out, `${name}.png`), fullPage: true });
      await page.evaluate((e) => { window.__RADAR_EXEMPT__ = e; }, exemptOf(r.name));
      writeFileSync(join(out, `${name}.json`), JSON.stringify(await page.evaluate(skeleton)));
      console.log(`proto ${name}`);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
