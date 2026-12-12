import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const BASE = 'http://127.0.0.1:5291';
let fails = 0, oks = 0;
const log = (n, c, d = '') => { c ? oks++ : fails++; console.log('ASSERT', n, c ? 'OK' : 'FAIL', c ? '' : d); };
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const L = ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet'];
const open = async (url, l, w) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}layout=${l}&pause=1`); await p.waitForLoadState('networkidle'); await p.waitForSelector('h1', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(900); };
const first = async (list, sel, ok) => { await open(list, 'current', 1300); return p.evaluate(([sel, ok]) => [...document.querySelectorAll(sel)].map((a) => a.getAttribute('href')).find((h) => new RegExp(ok).test(h)), [sel, ok]); };
const repo = await first('/pool/repositories', 'a[href^="/pool/repositories/"]', '^/pool/repositories/[^/]+/[^/]+$');
const runs = await first('/runs', 'a[href^="/runs/"]', '^/runs/\\d+(\\?|$)');
const jobs = await first('/jobs', 'a[href^="/jobs/"]', '^/jobs/\\d+(\\?|$)');
console.log('pages', repo, runs, jobs);
const pages = [['/pool/machines', 'Machines list'], [repo, 'Repository'], ['/runs', 'Runs list'], [runs, 'Run'], ['/jobs', 'Jobs list'], [jobs, 'Job']].filter(([u]) => u);
const scan = () => p.evaluate(() => {
  const main = document.querySelector('main') || document.body;
  const folds = [...main.querySelectorAll('details, summary, [aria-expanded]')].filter((e) => !(/^(Sort|Filters)/.test(e.textContent.trim()) || e.textContent.trim() === 'Jobs') && !e.closest('header, .ds-page-header') && !/live|usermenu|row-timeline|jobslist|job-log/.test(e.className + e.getAttribute('aria-controls'))).map((e) => e.tagName + '.' + String(e.className).slice(0, 40) + ':' + e.textContent.trim().slice(0, 30));
  const heads = [...main.querySelectorAll('h1,h2,h3')].map((e) => e.textContent.trim());
  const closedDetails = [...main.querySelectorAll('details:not([open])')].length;
  return { folds, heads, more: heads.includes('More'), closedDetails, len: main.innerText.length };
});
for (const w of [1300, 393]) for (const l of L) for (const [u, name] of pages) {
  const tag = `${l}@${w} ${name}`;
  await open(u, l, w);
  const d = await scan();
  log(`${tag}: no details/summary/toggles`, d.folds.length === 0, d.folds.join(' | '));
  log(`${tag}: no More`, !d.more, d.heads.join('|'));
  if (name === 'Machines list') { const rn = await p.evaluate(() => document.querySelectorAll('table a[href^="/pool/runners/"]').length); log(`${tag}: runners visible in rows`, rn > 0, String(rn)); }
}
console.log('oks', oks, 'fails', fails);
await b.close();
