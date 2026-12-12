import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const BASE = 'http://127.0.0.1:5291';
const log = (n, c, d = '') => console.log('ASSERT', n, c ? 'OK' : 'FAIL', d);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
const settle = async () => { await p.waitForLoadState('networkidle'); await p.waitForTimeout(700); };
const open = async (url, w, sel) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}t=300&pause=1`); await p.waitForSelector(sel, { timeout: 20000, state: 'attached' }).catch(() => {}); await settle(); };
const path = () => new URL(p.url()).pathname;
const qs = () => new URL(p.url()).searchParams;
const tab = async (name) => {
  const c = p.getByRole('tab', { name, exact: true }).or(p.getByRole('link', { name, exact: true }));
  for (let i = 0; i < await c.count(); i++) { const e = c.nth(i); if (await e.isVisible()) { await e.click(); await settle(); return true; } }
  return false;
};
const clickFailed = async () => {
  const f = p.getByRole('button', { name: /^Failed/ });
  const vis = async () => { for (let i = 0; i < await f.count(); i++) if (await f.nth(i).isVisible()) return f.nth(i); return null; };
  let b = await vis();
  if (!b) { await p.getByRole('button', { name: /^Filters/ }).first().click(); await p.waitForTimeout(300); b = await vis(); }
  await b.click(); await settle();
  const done = p.getByRole('button', { name: /^Done$/ }); if (await done.count() && await done.first().isVisible()) { await done.first().click(); await settle(); }
};
const menu = async (label, href) => {
  const direct = href ? p.locator(`a[href="${href}"]`) : null;
  if (direct) for (let i = 0; i < await direct.count(); i++) if (await direct.nth(i).isVisible()) { await direct.nth(i).click(); await settle(); return true; }
  const m = p.getByRole('button', { name: /^Menu/i });
  if (await m.count() && await m.first().isVisible()) { await m.first().click(); await p.waitForTimeout(300); }
  const c = p.getByRole('link', { name: label, exact: true }).or(p.getByRole('menuitem', { name: label, exact: true })).or(p.getByRole('tab', { name: label, exact: true })).or(p.getByRole('button', { name: label, exact: true }));
  for (let i = 0; i < await c.count(); i++) if (await c.nth(i).isVisible()) { await c.nth(i).click(); await settle(); return true; }
  return false;
};
const st = () => p.evaluate(() => {
  const bar = document.querySelector('.ds-filter-bar')?.innerText ?? '';
  const url = new URL(location.href).searchParams;
  const folded = !document.querySelector('select.ds-filter__box');
  if (folded) { const chip = [...document.querySelectorAll('.ds-filter-bar__chips button[title^="Repository: "]')][0]; return { repo: chip ? 'luis-mc/' + chip.title.slice(12) : '', machine: '', failed: /State: Failed/i.test(bar) }; }
  const sel = (l) => { const s = [...document.querySelectorAll('select.ds-filter__box')].find((x) => x.labels?.[0]?.textContent === l); return s ? s.value : null; };
  const pressed = (re) => [...document.querySelectorAll('.ds-page-controls button[aria-pressed="true"], .ds-view-frame button[aria-pressed="true"]')].some((x) => re.test(x.textContent.trim()));
  return { repo: sel('Repository'), machine: sel('Machine'), failed: pressed(/^Failed/i) };
});
const wide = await (async () => 0)();
const cases = [['current', 1300], ['pixel', 1300], ['radar', 1300], ['current', 393]];
for (const [l, w] of cases) {
  const tag = `${l}@${w}`;
  const L = `layout=${l}`;
  // 1. Repositories: no expand, press opens Timeline filtered.
  await open(`/repositories?${L}`, w, 'tr[data-list-row]');
  const info = await p.evaluate(() => ({ expandable: document.querySelectorAll('tr[aria-expanded], tr[aria-controls]').length, carets: document.querySelectorAll('.ds-table [aria-expanded]').length, all: /Expand all|Collapse all/i.test(document.body.innerText), rows: document.querySelectorAll('tr[data-list-row]').length }));
  log(`${tag}: Repositories rows have no expand caret, no Expand all or Collapse all`, info.expandable === 0 && info.carets === 0 && !info.all && info.rows > 0, JSON.stringify(info));
  if (l === 'current' && w === 1300) await p.screenshot({ path: OUT + 'look316-repositories.png' });
  const rowText = await p.locator('tr[data-list-row]').first().innerText();
  // press a cell that is not a link (the Active runs cell)
  const cell = p.locator('tr[data-list-row]').first().locator('td').nth(w < 700 ? 2 : 2);
  await p.locator('tr[data-list-row]').first().click({ position: { x: 3, y: 3 } });
  await settle();
  let s = await st();
  log(`${tag}: pressing a repository row opens Timeline with that repository selected`, path() === '/pool/timeline' && s.repo === 'luis-mc/moobable', `${p.url()} ${JSON.stringify(s)} row=${rowText.slice(0, 30).replace(/\s+/g, ' ')}`);
  // Enter on the focused row and the name link
  await open(`/repositories?${L}`, w, 'tr[data-list-row]');
  await p.locator('tr[data-list-row]').nth(1).focus(); await p.keyboard.press('Enter'); await settle();
  s = await st();
  log(`${tag}: Enter on the focused row opens Timeline with that repository`, path() === '/pool/timeline' && s.repo === 'luis-mc/dev-standards', `${p.url()} ${JSON.stringify(s)}`);
  await open(`/repositories?${L}`, w, 'tr[data-list-row]');
  await p.locator('tr[data-list-row]').first().locator('a').first().click(); await settle();
  s = await st(); const hist = await p.evaluate(() => history.length);
  log(`${tag}: the name link opens Timeline with that repository`, path() === '/pool/timeline' && s.repo === 'luis-mc/moobable', `${p.url()}`);

  // 2. Timeline: State Failed, then Board / History / Radar / Pool map.
  await clickFailed();
  s = await st();
  log(`${tag}: Timeline has Repository moobable and State Failed`, s.repo === 'luis-mc/moobable' && s.failed && qs().get('state') === 'failed', `${p.url()} ${JSON.stringify(s)}`);
  const ok1 = await tab('Board'); s = await st();
  log(`${tag}: Board shows Failed on and moobable`, ok1 && path() === '/pool/board' && s.repo === 'luis-mc/moobable' && s.failed && qs().get('repo') === 'luis-mc/moobable', `${p.url()} ${JSON.stringify(s)}`);
  if (l === 'current' && w === 1300) await p.screenshot({ path: OUT + 'look316-board.png' });
  const ok2 = await tab('History'); s = await st();
  log(`${tag}: History keeps moobable and Failed`, ok2 && path() === '/pool/history' && s.repo === 'luis-mc/moobable' && s.failed, `${p.url()} ${JSON.stringify(s)}`);
  const ok3 = await tab('Radar'); s = await st();
  log(`${tag}: Radar applies the repository`, ok3 && path() === '/pool/radar' && s.repo === 'luis-mc/moobable', `${p.url()} ${JSON.stringify(s)}`);
  const ok4 = await tab('Pool map'); s = await st();
  log(`${tag}: Pool map applies the repository`, ok4 && path() === '/pool/map' && s.repo === 'luis-mc/moobable', `${p.url()} ${JSON.stringify(s)}`);
  // Repositories tab: ignores repo but keeps it for the next view
  const ok5 = await tab('Repositories');
  const ok6 = await tab('Timeline'); s = await st();
  log(`${tag}: Repositories keeps the filters for the next view (Timeline still has moobable and Failed)`, ok5 && ok6 && s.repo === 'luis-mc/moobable' && s.failed, `${p.url()} ${JSON.stringify(s)}`);
  // Board toggle off clears Failed everywhere
  await tab('Board'); await clickFailed();
  await tab('Timeline'); s = await st();
  log(`${tag}: turning Failed off on the Board turns State Failed off on Timeline`, !s.failed && s.repo === 'luis-mc/moobable' && !qs().get('state'), `${p.url()} ${JSON.stringify(s)}`);
  await clickFailed();
  // 3. reload keeps them
  await tab('Board'); await p.reload(); await settle(); await p.waitForSelector('.ds-state-board', { timeout: 15000 }).catch(() => {});
  s = await st();
  log(`${tag}: reload keeps the filters`, path() === '/pool/board' && s.repo === 'luis-mc/moobable' && s.failed, `${p.url()} ${JSON.stringify(s)}`);
  // 4. leaving Pool resets (in-app round trip: the page is not reloaded, so the kept state is the one under test)
  await tab('Timeline');
  const left = await menu('Doctor', '/doctor');
  log(`${tag}: Doctor opened from Pool`, left && path() === '/doctor', p.url());
  const back = await menu('Pool', null);
  const t2 = await tab('Timeline'); s = await st();
  log(`${tag}: Doctor and back to Pool resets the filters`, back && t2 && s.repo === '' && !s.failed && !qs().get('repo') && !qs().get('state'), `${p.url()} ${JSON.stringify(s)}`);
}

// 5. Jobs board: header numbers = column counts = Failed toggle count.
for (const [l, w] of cases) {
  await open(`/pool/board?show=jobs&layout=${l}`, w, '.ds-state-board');
  await p.waitForTimeout(1000);
  const fl = p.getByRole('button', { name: /^Filters/ });
  if (await fl.count() && await fl.first().isVisible()) { await fl.first().click(); await p.waitForTimeout(300); }
  const r = await p.evaluate(() => {
    const head = document.querySelector('.ds-page-header')?.innerText.replace(/\s+/g, ' ') ?? '';
    const num = (w) => { const m = head.match(new RegExp(`(\\d+) ${w}`, 'i')); return m ? Number(m[1]) : null; };
    const col = (n) => { const c = [...document.querySelectorAll('.ds-state-board__column')].find((x) => x.getAttribute('aria-label') === n); return c ? Number(c.querySelector('.ds-chip__count')?.textContent) : null; };
    const tog = [...document.querySelectorAll('.ds-page-controls button[aria-pressed], .ds-filter-bar button[aria-pressed]')].find((x) => /^Failed/i.test(x.textContent.trim()));
    return { head, running: num('running'), waiting: num('waiting'), done: num('done'), failed: num('failed'), cW: col('Waiting'), cR: col('Running'), cD: col('Done'), toggle: tog ? Number(tog.textContent.replace(/\D/g, '')) : null, stuckInHead: /stuck/i.test(head) };
  });
  log(`${l}@${w}: Jobs board header (${r.head}) = column counts = Failed toggle`, r.running === r.cR && r.waiting === r.cW && r.done === r.cD && r.failed === r.toggle && r.failed !== null && !r.stuckInHead && /running.*waiting.*done.*failed/i.test(r.head), JSON.stringify(r));
  if (w === 1300 && l === 'current') await p.screenshot({ path: OUT + 'look316-jobs-board.png', clip: { x: 0, y: 0, width: 1300, height: 600 } });
}
// stuck mark on a card of the Jobs board (when a job is stuck in the data)
await open('/pool/board?show=jobs&layout=current', 1300, '.ds-state-board');
console.log('INFO stuck cards:', await p.evaluate(() => [...document.querySelectorAll('.ds-state-board__card')].filter((c) => /stuck/i.test(c.textContent)).length));
log('no page error', errs.length === 0, errs.join(' | ').slice(0, 300));
await b.close();
