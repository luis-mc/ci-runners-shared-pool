// LOOK322: reference renders of the prototype snapshot (plan section 4). One browser, sequential, no fixed sleeps.
// Usage: node render-reference.mjs <outDir> [--no-png393-lists] [--only=<slug-substring>]
// Needs the prototype review build on http://127.0.0.1:5291. Edit PROTO_PKG to point Playwright at a checkout that has @playwright/test.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const PROTO_PKG = process.env.PROTO_PKG || 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json';
const require = createRequire(PROTO_PKG);
const { chromium } = require('@playwright/test');
const BASE = process.env.BASE || 'http://127.0.0.1:5291';
const OUT = path.resolve(process.argv[2] || 'reference');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const NO_PNG_LISTS_393 = process.argv.includes('--no-png393-lists');
const LAYOUTS = ['current', 'radar', 'pixel', 'bulletin'];
const WIDTHS = [[1300, 900], [393, 852]];
const RUN = '8000001', JOB = '9000034', REPO = 'luis-mc/ci-runners-shared-pool';

// [slug, path, release, t]; ids marked $ are found on the list page first.
const ROUTES = [
  ['overview', '/', 'B', 300], ['repositories-live', '/repositories', 'B', 184],
  ['pool-timeline-runs', '/pool/timeline', 'B', 184], ['pool-timeline-jobs', '/pool/timeline?show=jobs', 'B', 184],
  ['pool-board-runs', '/pool/board', 'B', 184], ['pool-board-jobs', '/pool/board?show=jobs', 'B', 184],
  ['pool-history-runs', '/pool/history', 'B', 184], ['pool-history-jobs', '/pool/history?show=jobs', 'B', 184],
  ['pool-radar', '/pool/radar', 'B', 300], ['pool-map', '/pool/map', 'B', 300],
  ['run', `/runs/${RUN}`, 'B', 300], ['run-info', `/runs/${RUN}?tab=info`, 'B', 300], ['run-flow', `/runs/${RUN}?tab=flow`, 'B', 300],
  ['run-job', `/runs/${RUN}/jobs/${JOB}`, 'B', 300], ['run-job-info', `/runs/${RUN}/jobs/${JOB}?tab=info`, 'B', 300],
  ['checks', '/runs/checks/$sha', 'B', 300],
  ['setup-repositories', '/pool/repositories', 'C', 300], ['setup-repository', `/pool/repositories/${REPO}`, 'C', 300],
  ['setup-repository-add', '/pool/repositories/add', 'C', 300], ['setup-repository-remove', `/pool/repositories/${REPO}/remove`, 'C', 300],
  ['setup-repositories-change', '/pool/repositories/change', 'C', 300], ['setup-repositories-turn-on', '/pool/repositories/turn-on', 'C', 300],
  ['setup-configuration', '/pool/configuration', 'C', 300], ['setup-configuration-sizes', '/pool/configuration/sizes', 'C', 300],
  ['setup-configuration-github', '/pool/configuration/github', 'C', 300], ['setup-configuration-github-rename', '/pool/configuration/github/rename', 'C', 300],
  ['setup-configuration-cloud', '/pool/configuration/cloud', 'C', 300],
  ...['images', 'builds', 'profiles', 'caches', 'mirror', 'retention', 'scans', 'settings'].map((t) => [`setup-images-${t}`, `/pool/configuration/images${t === 'images' ? '' : '?tab=' + t}`, 'C', 300]),
  ['setup-image', '/pool/configuration/images/$image', 'C', 300],
  ['setup-registry-image', '/pool/configuration/registry/$regimage', 'C', 300], ['setup-registry-replace', '/pool/configuration/registry/$regimage/replace', 'C', 300],
  ['setup-machines', '/pool/machines', 'C', 300], ['setup-machines-defaults', '/pool/machines/defaults', 'C', 300], ['setup-machines-issues', '/pool/machines/issues', 'C', 300],
  ['setup-machines-add', '/pool/machines/add', 'C', 300], ['setup-machine', '/pool/machines/$machine', 'C', 300],
  ['setup-machine-restart', '/pool/machines/$machine/restart', 'C', 300], ['setup-machine-ready', '/pool/machines/$machine/ready', 'C', 300],
  ['setup-runners', '/pool/runners', 'C', 300], ['setup-runners-add', '/pool/runners/add', 'C', 300], ['setup-runners-issues', '/pool/runners/issues', 'C', 300],
  ['setup-runner', '/pool/runners/$runner', 'C', 300],
];
const DETAIL = new Set(['run', 'run-info', 'run-flow', 'run-job', 'run-job-info', 'checks']);

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const ready = async () => {
  await p.waitForLoadState('networkidle');
  await p.waitForSelector('h1', { timeout: 20000 }).catch(() => {});
  // settle: fonts loaded, then the main text unchanged over two animation frames (no fixed sleep)
  await p.evaluate(async () => {
    await document.fonts.ready;
    const len = () => (document.querySelector('main') || document.body).innerText.length;
    let last = -1, same = 0, n = 0;
    while (same < 3 && n++ < 120) { await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50))); const l = len(); same = l === last ? same + 1 : 0; last = l; }
  });
};
const go = async (url, layout, t) => {
  await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}layout=${layout}&t=${t}&pause=1`);
  await ready();
};
const href = (sel, re) => p.evaluate(([s, r]) => [...document.querySelectorAll(s)].map((a) => a.getAttribute('href')).filter((h) => h && new RegExp(r).test(h))[0] || null, [sel, re.source]);

// discover the ids once
const ids = {};
await go('/pool/machines', 'current', 300);
ids.machine = await p.evaluate(() => [...document.querySelectorAll('a')].map((a) => a.getAttribute('href')).filter((h) => h && /^\/pool\/machines\/[^/?]+$/.test(h) && !/add|defaults|issues/.test(h))[0]?.split('/').pop() || '');
await go('/pool/runners', 'current', 300);
ids.runner = await p.evaluate(() => [...document.querySelectorAll('a')].map((a) => a.getAttribute('href')).filter((h) => h && /^\/pool\/runners\/[^/?]+$/.test(h) && !/add|issues/.test(h))[0]?.split('/').pop() || '');
ids.image = 'img_m1_linux'; ids.regimage = 'img_docsv4'; // demo fixtures (demo/fixtures.ts, demo/registry-fixtures.ts): the lists show no link
await go(`/runs/${RUN}`, 'current', 300);
ids.sha = await p.evaluate(() => [...document.querySelectorAll('a')].map((a) => a.getAttribute('href')).filter((h) => h && /^\/runs\/checks\/[^/?]+/.test(h))[0]?.split('/')[3]?.split('?')[0] || '');
console.log('ids', JSON.stringify(ids));

const metrics = () => p.evaluate(() => {
  const txt = (e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
  const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)]; };
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const tables = [...document.querySelectorAll('table')].filter(vis).map((t) => ({
    heads: [...t.querySelectorAll('thead th')].map(txt),
    rows: t.querySelectorAll('tbody tr').length, box: box(t),
  }));
  const h = document.documentElement;
  return {
    url: location.pathname + location.search,
    title: document.title,
    h1: [...document.querySelectorAll('h1')].filter(vis).map(txt),
    paneTitles: [...document.querySelectorAll('.ds-pane__title')].filter(vis).map(txt),
    headings: [...document.querySelectorAll('h2,h3')].filter(vis).map((e) => `${e.tagName.toLowerCase()}:${txt(e)}`),
    buttons: [...document.querySelectorAll('button, a.ds-button, [role=button]')].filter(vis).map((e) => ({ text: txt(e) || e.getAttribute('aria-label') || '', box: box(e), disabled: e.disabled || e.getAttribute('aria-disabled') === 'true' })),
    tables,
    rowCount: document.querySelectorAll('[class*=row-timeline__line], [class*=ds-row-list], tbody tr').length,
    tabRows: [...document.querySelectorAll('[role=tablist]')].filter(vis).map((l) => ({ tabs: [...l.querySelectorAll('[role=tab]')].map((t) => ({ text: txt(t), selected: t.getAttribute('aria-selected') === 'true', box: box(t) })), box: box(l) })),
    status: [...document.querySelectorAll('.ds-action-bar__status')].filter(vis).map(txt),
    actionBar: [...document.querySelectorAll('.ds-action-bar')].filter(vis).map((e) => ({ text: txt(e), box: box(e) })),
    overflowX: h.scrollWidth > h.clientWidth + 1 || document.body.scrollWidth > h.clientWidth + 1,
    scrollWidth: h.scrollWidth, clientWidth: h.clientWidth, pageHeight: h.scrollHeight,
  };
});

let n = 0, pngBytes = 0, skipped = [];
for (const layout of LAYOUTS) for (const [w, hgt] of WIDTHS) {
  await p.setViewportSize({ width: w, height: hgt });
  for (const [slug, tmpl, rel, t] of ROUTES) {
    if (ONLY && !slug.includes(ONLY)) continue;
    const url = tmpl.replace(/\$(\w+)/g, (_, k) => ids[k] || '');
    if ([...tmpl.matchAll(/\$(\w+)/g)].some((m) => !ids[m[1]])) { skipped.push(`${layout}/${w}/${slug}: no id for ${tmpl}`); continue; }
    const dir = path.join(OUT, layout, String(w)); fs.mkdirSync(dir, { recursive: true });
    await go(url, layout, t);
    const m = await metrics(); m.release = rel; m.layout = layout; m.viewport = [w, hgt]; m.slug = slug;
    fs.writeFileSync(path.join(dir, `${slug}.json`), JSON.stringify(m, null, 1));
    if (w === 393 && NO_PNG_LISTS_393 && !DETAIL.has(slug)) { skipped.push(`${layout}/${w}/${slug}: png dropped (size)`); }
    else { const png = path.join(dir, `${slug}.png`); await p.screenshot({ path: png, fullPage: true }); pngBytes += fs.statSync(png).size; }
    n++;
  }
}
console.log('renders', n, 'png MB', (pngBytes / 1048576).toFixed(1)); console.log(skipped.join('\n'));
await b.close();
