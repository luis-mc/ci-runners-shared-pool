import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const BASE = 'http://127.0.0.1:5291';
let fails = 0, oks = 0;
const log = (n, c, d = '') => { c ? oks++ : fails++; console.log('ASSERT', n, c ? 'OK' : 'FAIL', c ? '' : d); };
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const L = ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet'];
const q = '&preset=imagefail&problem=image';
const open = async (url, l, w) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}layout=${l}&pause=1${q}`); await p.waitForLoadState('networkidle'); await p.waitForSelector('h1', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800); };
const first = async (list, ok) => { await open(list, 'current', 1300); return p.evaluate((ok) => [...document.querySelectorAll('table a')].map((a) => a.getAttribute('href')).find((h) => h && new RegExp(ok).test(h)), ok); };
const machine = await first('/pool/machines', '^/pool/machines/[^/]+$(?<!/add)');
const runner = await first('/pool/runners', '^/pool/runners/[^/]+$');
const repo = await first('/pool/repositories', '^/pool/repositories/[^/]+/[^/]+$');
const pages = ['/pool/repositories', '/pool/configuration', '/pool/configuration/github', '/pool/configuration/images', '/pool/configuration/cloud', '/pool/machines', '/pool/machines/issues', '/pool/machines/defaults', '/pool/runners', '/pool/runners/issues', machine, runner, repo].filter((x) => x && !/\/add$/.test(x));
const measure = () => p.evaluate(() => {
  const bad = [];
  for (const box of document.querySelectorAll('.ds-hscroll__box')) {
    const r = box.getBoundingClientRect();
    if (box.scrollWidth > box.clientWidth + 1) bad.push(`scroll ${box.scrollWidth}/${box.clientWidth} ${box.querySelector('caption')?.textContent ?? ''}`);
    for (const btn of box.querySelectorAll('.ds-table__action button, .ds-table__action a')) { const b = btn.getBoundingClientRect(); if (b.width > 0 && (b.right > r.right + 1 || b.left < r.left - 1)) { bad.push('action outside the frame'); break; } }
  }
  return { bad, n: document.querySelectorAll('.ds-hscroll__box table').length };
});
let tables = 0;
for (const w of [1300, 1900]) for (const l of L) for (const u of pages) {
  await open(u, l, w);
  const tabs = await p.evaluate(() => [...document.querySelectorAll('[role=tablist]')].map((t) => [...t.querySelectorAll('[role=tab]')].map((x) => x.textContent.trim())));
  const inner = (tabs[tabs.length - 1] ?? []);
  const steps = [null, ...(u === '/pool/configuration/images' ? inner : [])];
  for (const tab of steps) {
    if (tab) { await p.getByRole('tab', { name: tab, exact: true }).first().click().catch(() => {}); await p.waitForTimeout(500); }
    const m = await measure(); tables += m.n;
    log(`${l}@${w} ${u}${tab ? ' > ' + tab : ''}: no needless scroll, actions inside`, m.bad.length === 0, m.bad.join(' | '));
  }
}
console.log('tables measured', tables, 'oks', oks, 'fails', fails);
await b.close();
