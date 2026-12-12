// LOOK315 + LOOK319 + LOOK320: the Radar's motion like an air-traffic screen: blips lit by the sweep, trails of moved jobs, progress rings, each with its own switch; no flow dots.
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const BASE = 'http://127.0.0.1:5291';
const log = (n, c, d = '') => console.log('ASSERT', n, c ? 'OK' : 'FAIL', d);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
const open = async (layout, w, t, extra = '') => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}/pool/radar?layout=${layout}&t=${t}&pause=1${extra}`); await p.waitForSelector('.rdr-svg', { timeout: 30000 }); await p.waitForSelector('.rdr-motion', { timeout: 10000, state: 'attached' }).catch(() => {}); await p.waitForFunction(() => document.querySelectorAll('.rdr-tok').length > 0, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400); };
const sw = (name) => p.getByRole('button', { name, exact: true });
const KINDS = [['Trails', '.rdr-trail'], ['Progress rings', '.rdr-arc'], ['Sweep', '.rdr-sweep'], ['Pulse', '.rdr-pulse']];
const num = (s) => Number(s);
const S = 478;
// 9. LOOK321: the load bar says which load it shows, with a tooltip; no overlap with the name, wedges or other labels
const loadCheck = () => p.evaluate(() => {
  const svg = document.querySelector('.rdr-svg');
  const rc = (e) => { const r = e.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; };
  const hit = (a, b) => a.x0 < b.x1 - 0.5 && b.x0 < a.x1 - 0.5 && a.y0 < b.y1 - 0.5 && b.y0 < a.y1 - 0.5;
  const ms = [...document.querySelectorAll('.rdr-machine')].map((g) => ({ g, load: g.querySelector('.rdr-load'), name: g.querySelector('.rdr-name'), num: g.querySelector('.rdr-num') })).filter((m) => m.load);
  const out = { n: ms.length, bad: [], overlaps: [] };
  const cells = [...document.querySelectorAll('.rdr-cell path')];
  const ctm = svg.getScreenCTM().inverse();
  const others = [...document.querySelectorAll('.rdr-ring-labels text, .rdr-band text, .rdr-callout text')];
  ms.forEach((m, i) => {
    const t = m.num.textContent.trim();
    const title = m.load.querySelector('title')?.textContent ?? '';
    const aria = m.load.getAttribute('aria-label') ?? '';
    const okText = /^(CPU|Mem) \d+%/.test(t) || /^(C|M) \d+%/.test(t) || t === '–';
    const okTip = t === '–' ? title === 'Load not reported' : (/^(CPU|Memory) \d+%( of an? \d+% limit( for crsp| — over)|, no limit set)$/.test(title));
    if (!okText || !okTip || aria !== title) out.bad.push({ t, title, aria });
    const r = rc(m.num);
    if (m.name && hit(r, rc(m.name))) out.overlaps.push(['name', t]);
    ms.forEach((o, j) => { if (j !== i && (hit(r, rc(o.num)) || hit(r, rc(o.name)) || hit(r, rc(o.g.querySelector('.rdr-body rect'))))) out.overlaps.push(['machine', t, o.num.textContent]); });
    if (hit(r, rc(m.g.querySelector('.rdr-body rect')))) out.overlaps.push(['box', t]);
    others.forEach((o) => { if (hit(r, rc(o))) out.overlaps.push(['label', t, o.textContent.slice(0, 20)]); });
    let wedge = 0;
    for (let a = 0; a <= 6; a++) for (let b = 0; b <= 2; b++) {
      const pt = svg.createSVGPoint(); pt.x = r.x0 + ((r.x1 - r.x0) * a) / 6; pt.y = r.y0 + ((r.y1 - r.y0) * (b + 0.5)) / 3;
      const q = pt.matrixTransform(ctm);
      if (cells.some((c) => c.isPointInFill(q))) wedge++;
    }
    if (wedge) out.overlaps.push(['wedge', t, wedge]);
  });
  return out;
});
for (const l of ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet']) {
  for (const w of [1300, 393]) {
    await open(l, w, S + 2);
    const r = await loadCheck();
    log(`LOOK321 ${l}@${w}: every machine's load reads CPU/Mem n% (or a dash), tooltip names the limit and equals the accessible name`, r.n > 0 && r.bad.length === 0, JSON.stringify(r.bad.slice(0, 3)) + ` machines=${r.n}`);
    log(`LOOK321 ${l}@${w}: the load label overlaps no name, box, wedge or other label`, r.overlaps.length === 0, JSON.stringify(r.overlaps.slice(0, 4)));
  }
}
await b.close();
