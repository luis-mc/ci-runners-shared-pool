import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const BASE = 'http://127.0.0.1:5291';
let okN = 0, failN = 0;
const ok = (n, c, d = '') => { c ? okN++ : failN++; console.log('ASSERT', n, c ? 'OK' : 'FAIL', d); };
const b = await chromium.launch();
const errors = [];
const TABS = ['Repositories', 'Timeline', 'Board', 'Radar', 'Pool map', 'History'];
const poolTabs = (p) => p.evaluate(() => {
  const t = document.querySelector('[role=tablist][aria-label="Pool sections"]');
  if (!t) return null;
  return [...t.querySelectorAll('[role=tab]')].map(x => ({ t: x.textContent.trim(), on: x.getAttribute('aria-selected') === 'true' || x.getAttribute('aria-current') === 'page' }));
});
const rest = (p) => { const u = new URL(p.url()); return u.pathname + u.search; };
async function ready(p) { await p.waitForSelector('h1'); await p.waitForSelector('[role=tablist][aria-label="Pool sections"]'); await p.waitForTimeout(500); }

async function layoutRun(l, width) {
  const p = await b.newPage({ viewport: { width, height: 900 } });
  p.on('console', m => m.type() === 'error' && errors.push(`${l}@${width}: ${m.text()}`));
  p.on('pageerror', e => errors.push(`${l}@${width}: ${e.message}`));
  const q = `layout=${l}&t=184&pause=1`;
  const tag = `${l}@${width}`;
  await p.goto(`${BASE}/pool/timeline?${q}`); await ready(p);
  const tabs = await poolTabs(p);
  ok(`${tag} Pool tab row reads exactly the six tabs`, tabs && JSON.stringify(tabs.map(x => x.t)) === JSON.stringify(TABS), JSON.stringify(tabs?.map(x => x.t)));
  for (const [view, label] of [['timeline', 'Timeline'], ['board', 'Board'], ['history', 'History'], ['radar', 'Radar'], ['map', 'Pool map']]) {
    await p.goto(`${BASE}/pool/${view}?${q}`); await ready(p);
    const t = await poolTabs(p);
    ok(`${tag} /pool/${view} lights ${label} only`, t && t.filter(x => x.on).map(x => x.t).join() === label, JSON.stringify(t?.filter(x => x.on)));
    ok(`${tag} /pool/${view} has an h1`, !!(await p.locator('h1').first().innerText()));
  }
  // the switch
  for (const view of ['timeline', 'board', 'history']) {
    await p.goto(`${BASE}/pool/${view}?${q}`); await ready(p);
    const sw = p.locator('[role=group][aria-label=Show]');
    await sw.first().waitFor();
    ok(`${tag} /pool/${view} Runs is pressed by default`, (await sw.getByRole('button', { name: 'Runs', exact: true }).getAttribute('aria-pressed')) === 'true');
    const runsH1 = await p.locator('h1').first().innerText();
    const runsRows = await p.locator('a[href^="/runs/"]').count();
    await sw.getByRole('button', { name: 'Jobs', exact: true }).click();
    await p.waitForURL(/show=jobs/);
    await p.waitForFunction(() => document.querySelector('h1')?.textContent.trim() === 'Jobs');
    await p.waitForTimeout(500);
    ok(`${tag} /pool/${view} Jobs click sets ?show=jobs, path kept, review params kept`, rest(p).startsWith(`/pool/${view}?`) && new URL(p.url()).searchParams.get('layout') === l, rest(p));
    ok(`${tag} /pool/${view} Jobs heading changed from "${runsH1}"`, (await p.locator('h1').first().innerText()).trim().toLowerCase() === 'jobs');
    ok(`${tag} /pool/${view} tab still lit after switch`, (await poolTabs(p)).filter(x => x.on).map(x => x.t).join() === view[0].toUpperCase() + view.slice(1));
    const jobLinks = await p.locator('a[href*="/jobs/"]').count();
    ok(`${tag} /pool/${view}?show=jobs shows job rows (job links ${jobLinks})`, jobLinks > 0 || view === 'board', `${jobLinks}`);
    await sw.getByRole('button', { name: 'Runs', exact: true }).click();
    await p.waitForFunction(() => !/show=jobs/.test(location.search));
    ok(`${tag} /pool/${view} Runs click drops show`, !new URL(p.url()).searchParams.has('show'), rest(p));
  }
  // run page
  await p.goto(`${BASE}/pool/timeline?${q}`); await ready(p);
  await p.waitForSelector('a[href^="/runs/"]');
  const href = await p.locator('a[href^="/runs/"]').first().getAttribute('href');
  const runPath = new URL(href, BASE).pathname;
  await p.goto(`${BASE}${runPath}?${q}`); await p.waitForSelector('[role=tablist][aria-label="Pool sections"]'); await p.waitForTimeout(600);
  const t = await poolTabs(p);
  ok(`${tag} run page ${runPath}: Timeline lit`, t && t.filter(x => x.on).map(x => x.t).join() === 'Timeline', JSON.stringify(t?.filter(x => x.on)));
  // D493 + LOOK310 (owner 11 Dec): no breadcrumb anywhere; the lit Timeline tab is the way up.
  ok(`${tag} run page has no breadcrumb`, (await p.locator('nav[aria-label="You are here"], .ds-breadcrumbs, [data-frame-crumb]').count()) === 0);
  await p.close();
}

for (const l of ['current', 'radar', 'mission', 'terminal']) await layoutRun(l, 1300);
await layoutRun('current', 393);

// old addresses (one page, current layout)
{
  const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  p.on('console', m => m.type() === 'error' && errors.push(`redirects: ${m.text()}`));
  const R = 'layout=terminal&scheme=dark&crt=1&preset=idle&problem=0&t=184&pause=1';
  const cases = [
    ['/runs', '/pool/timeline'], ['/runs?view=board', '/pool/board'], ['/runs?view=steps', '/pool/board'],
    ['/runs/history', '/pool/history'], ['/runs/board', '/pool/board'], ['/runs/timeline', '/pool/timeline'],
    ['/runs?view=radar', '/pool/radar'], ['/runs?view=map', '/pool/map'],
    ['/jobs', '/pool/timeline', 'jobs'], ['/jobs?view=board', '/pool/board', 'jobs'], ['/jobs/history', '/pool/history', 'jobs'],
    ['/jobs/issues', '/pool/timeline', 'jobs', 'failed'], ['/jobs/board', '/pool/board', 'jobs'], ['/jobs/timeline', '/pool/timeline', 'jobs'],
    ['/jobs?view=radar', '/pool/radar'], ['/jobs?view=map', '/pool/map'],
  ];
  for (const [from, to, show, state] of cases) {
    const sep = from.includes('?') ? '&' : '?';
    await p.goto(`${BASE}${from}${sep}${R}&repo=luis-mc%2Fmoobable&result=failed`);
    await p.waitForURL(u => u.pathname === to, { timeout: 8000 }).catch(() => {});
    const u = new URL(p.url());
    const keep = ['layout', 'scheme', 'crt', 'preset', 'problem', 't', 'pause', 'repo', 'result'].every(k => u.searchParams.has(k));
    const showOk = show ? u.searchParams.get('show') === 'jobs' : !u.searchParams.has('show');
    const stOk = state ? u.searchParams.get('state') === state : true;
    ok(`redirect ${from} -> ${to}${show ? '?show=jobs' : ''}${state ? '&state=' + state : ''}`, u.pathname === to && keep && showOk && stOk && !u.searchParams.has('view'), rest(p));
  }
  await p.goto(`${BASE}/jobs/9000036?layout=current&t=184&pause=1&step=2`);
  await p.waitForURL(/\/runs\/\d+\/jobs\/9000036/);
  const u = new URL(p.url());
  ok('/jobs/9000036 still lands on /runs/<run>/jobs/9000036 with query', /^\/runs\/\d+\/jobs\/9000036$/.test(u.pathname) && u.searchParams.get('step') === '2' && u.searchParams.get('layout') === 'current', rest(p));
  await p.goto(`${BASE}/pool/timeline?layout=current&t=184&pause=1`); await ready(p);
  await p.screenshot({ path: `${OUT}pool304-timeline-runs.png` });
  await p.goto(`${BASE}/pool/timeline?layout=current&t=184&pause=1&show=jobs`); await p.waitForFunction(() => document.querySelector('h1')?.textContent.trim() === 'Jobs'); await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}pool304-timeline-jobs.png` });
  await p.goto(`${BASE}/pool/board?layout=current&t=184&pause=1`); await ready(p);
  await p.screenshot({ path: `${OUT}pool304-board-runs.png` });
  await p.goto(`${BASE}/pool/board?layout=current&t=184&pause=1&show=jobs`); await p.waitForFunction(() => document.querySelector('h1')?.textContent.trim() === 'Jobs'); await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}pool304-board-jobs.png` });
  await p.close();
}
ok('no console errors', errors.length === 0, errors.slice(0, 5).join(' || '));
console.log(`SUMMARY look304 OK=${okN} FAIL=${failN}`);
await b.close();
