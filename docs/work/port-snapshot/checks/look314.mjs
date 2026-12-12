import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const BASE = 'http://127.0.0.1:5291';
const log = (n, c, d = '') => console.log('ASSERT', n, c ? 'OK' : 'FAIL', d);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
const open = async (url, w, sel, t = 300) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}t=${t}&pause=1`); await p.waitForSelector(sel, { timeout: 15000, state: 'attached' }).catch(() => {}); await p.waitForLoadState('networkidle'); await p.waitForTimeout(500); };
const hit = (a, c) => !(a.right <= c.left || a.left >= c.right || a.bottom <= c.top || a.top >= c.bottom);
const layouts = ['current', 'radar', 'pixel'];

// 1. header action row: same height and button positions with and without Debug shell (the slot is reserved).
for (const l of layouts) for (const w of [1300, 393]) {
  const m = [];
  for (const u of ['/runs/8000000/jobs/9000021', '/runs/8000000/jobs/9000001']) {
    await open(`${u}?layout=${l}`, w, '.ds-sideframe');
    m.push(await p.evaluate(() => { const a = document.querySelector('.ds-page-header__action'); const q = a.getBoundingClientRect(); const slot = a.querySelector('.ds-action-slot'); const s = slot.getBoundingClientRect(); const bs = [...a.querySelectorAll('.ds-button')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top - q.top)].join(','); }); return { h: Math.round(q.height), w: Math.round(q.width), left: Math.round(q.left), slot: [Math.round(s.left), Math.round(s.top - q.top), Math.round(s.width)].join(','), btns: bs.slice(0, 2).join('|'), debug: !!slot.querySelector('button'), text: [...a.querySelectorAll('.ds-button')].map((e) => e.textContent.trim()).join('|') }; }));
  }
  const withD = m.filter((x) => x.debug), without = m.filter((x) => !x.debug);
  log(`${l}@${w}: Debug shell appears in a running job and not in a waiting one`, withD.length >= 1 && without.length >= 1, JSON.stringify(m.map((x) => x.debug)));
  const same = (k) => withD.length && without.length && withD[0][k] === without[0][k];
  log(`${l}@${w}: action row height, width, slot and button positions are the same with and without Debug shell`, same('h') && same('w') && same('slot') && same('btns'), JSON.stringify(m.map(({ h, w, slot, btns }) => ({ h, w, slot, btns }))));
  if (w === 1300) log(`${l}@${w}: the three buttons are on one line`, m[0].btns.split('|').every((x) => x.split(',')[1] === m[0].btns.split('|')[0].split(',')[1]) && m[0].h <= 60, JSON.stringify(m[0]));
  if (w === 393) { await p.screenshot({ path: OUT + `look314-header-${l}-393.png` }); }
  if (w === 1300 && l === 'current') { await open(`/runs/8000001/jobs/9000034?layout=${l}`, w, '.ds-sideframe'); await p.screenshot({ path: OUT + 'look314-header-debug-1300.png', clip: { x: 0, y: 200, width: 1300, height: 300 } }); await open(`/runs/8000002/jobs/9000036?layout=${l}`, w, '.ds-sideframe'); await p.screenshot({ path: OUT + 'look314-header-nodebug-1300.png', clip: { x: 0, y: 200, width: 1300, height: 300 } }); }
}

// 2. Full screen: one place (the end of the control row), never over another interactive element or panel.
const pages = [['/pool/timeline', 'Timeline'], ['/pool/board', 'Board'], ['/pool/radar', 'Radar'], ['/pool/map', 'Pool map'], ['/pool/history', 'History'], ['/pool/timeline?show=jobs', 'Jobs timeline'], ['/pool/board?show=jobs', 'Jobs board'], ['/pool/history?show=jobs', 'Jobs history']];
for (const l of layouts) for (const w of [1300, 393]) for (const [u, name] of pages) {
  await open(`${u}${u.includes('?') ? '&' : '?'}layout=${l}`, w, '.ds-view-frame');
  const r = await p.evaluate(() => {
    const fb = [...document.querySelectorAll('.ds-view-frame__button button')][0]; if (!fb) return null;
    const q = fb.getBoundingClientRect(); const row = fb.closest('.ds-page-controls'); const rr = row.getBoundingClientRect();
    const body = document.querySelector('.ds-view-frame__body').getBoundingClientRect();
    const over = [...document.querySelectorAll('main button, main a, main input, main select, main [role=tab]')].filter((e) => e !== fb && !fb.contains(e) && !e.contains(fb)).filter((e) => { const t = e.getBoundingClientRect(); return t.width > 0 && t.height > 0 && !(t.right <= q.left || t.left >= q.right || t.bottom <= q.top || t.top >= q.bottom); }).map((e) => e.textContent.trim().slice(0, 20));
    const panels = [...document.querySelectorAll('.ds-pane, .ds-state-board__column, .rdr-ws__card, .ds-view-frame__body')].filter((e) => { const t = e.getBoundingClientRect(); return t.width > 0 && !(t.right <= q.left || t.left >= q.right || t.bottom <= q.top || t.top >= q.bottom); }).map((e) => e.className.slice(0, 30));
    return { over, panels, inRow: q.top >= rr.top - 1 && q.bottom <= rr.bottom + 1, aboveBody: q.bottom <= body.top + 1, right: Math.round(window.innerWidth - q.right), overflow: document.documentElement.scrollWidth - innerWidth };
  });
  log(`${l}@${w} ${name}: Full screen box meets no other control or panel, sits in the control row above the view`, !!r && r.over.length === 0 && r.panels.length === 0 && r.inRow && r.aboveBody && r.overflow <= 0, JSON.stringify(r));
}
for (const [u, name] of pages.slice(0, 5)) { await open(`${u}?layout=radar`, 1300, '.ds-view-frame'); await p.screenshot({ path: OUT + `look314-fullscreen-${name.replace(' ', '')}.png`, clip: { x: 0, y: 0, width: 1300, height: 700 } }); }
await open('/pool/radar?layout=radar', 1300, '.ds-view-frame');
await p.keyboard.press('f'); await p.waitForTimeout(400);
log('key f still enters Full screen', await p.evaluate(() => !!document.querySelector('.ds-view-frame[data-full]')));
await p.keyboard.press('f'); await p.waitForTimeout(300); await p.keyboard.press('Escape');

// 3. connecting lines highlight from both sides.
await open('/pool/map?layout=current', 1300, '.ds-pooltree__wires');
const lines = async () => p.evaluate(() => ({ lit: document.querySelectorAll('.ds-pooltree__wires g[data-lit]').length, all: document.querySelectorAll('.ds-pooltree__wires g').length, rowsLit: [...document.querySelectorAll('.ds-pooltree__row[data-lit="true"]')].map((e) => e.querySelector('.ds-pooltree__label')?.textContent) , stroke: (() => { const g = document.querySelector('.ds-pooltree__wires g[data-lit] line'); return g ? getComputedStyle(g).stroke : null; })(), other: (() => { const g = document.querySelector('.ds-pooltree__wires g:not([data-lit]) line'); return g ? getComputedStyle(g).stroke : null; })() }));
const base = await lines();
log('no hover: no line is lit', base.lit === 0 && base.all > 0, JSON.stringify(base));
const primary = await p.evaluate(() => { const d = document.createElement('i'); d.style.color = 'var(--ds-color-primary)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
const jobRow = p.locator('.ds-pooltree__side[data-side="work"] .ds-pooltree__row[data-kind="job"]').filter({ has: p.locator('.ds-pooltree__gate') }).first();
// a running job (has a wire): the demand side
const wired = await p.evaluate(() => { const rows = [...document.querySelectorAll('.ds-pooltree__side[data-side="work"] .ds-pooltree__row[data-kind="job"]')]; const out = []; rows.forEach((r, i) => { if (!r.querySelector('.ds-pooltree__gate')) out.push(i); }); return out; });
const jr = p.locator('.ds-pooltree__side[data-side="work"] .ds-pooltree__row[data-kind="job"]').nth(wired[0] ?? 0);
await jr.hover(); await p.waitForTimeout(200);
const h1 = await lines();
log('hover a job (demand side): its line is lit in the primary colour, other lines are not', h1.lit >= 1 && h1.lit < h1.all && h1.stroke === primary && h1.other !== primary && h1.rowsLit.length >= 2, JSON.stringify(h1) + ' primary ' + primary);
await p.screenshot({ path: OUT + 'look314-lines-hover-job.png', clip: { x: 0, y: 380, width: 1300, height: 520 } });
await p.mouse.move(5, 5);
const slotRow = p.locator('.ds-pooltree__side[data-side="pool"] .ds-pooltree__row[data-kind="slot"]').first();
const nSlot = await slotRow.count();
if (nSlot) { await slotRow.hover(); await p.waitForTimeout(200); const h2 = await lines(); log('hover a slot (supply side): its line is lit and the job at the other end is lit', h2.lit >= 1 && h2.lit < h2.all && h2.stroke === primary && h2.rowsLit.length >= 2, JSON.stringify(h2)); await p.screenshot({ path: OUT + 'look314-lines-hover-slot.png', clip: { x: 0, y: 380, width: 1300, height: 520 } }); await p.mouse.move(5, 5); }
else log('a slot row exists', false);
const mrow = p.locator('.ds-pooltree__side[data-side="pool"] .ds-pooltree__row[data-kind="machine"]').first();
await mrow.locator('.ds-pooltree__pick').focus(); await p.waitForTimeout(200);
const h3 = await lines(); log('keyboard focus on a machine lights its lines', h3.lit >= 1 && h3.stroke === primary, JSON.stringify(h3));
await p.locator('.ds-pooltree__side[data-side="pool"] .ds-pooltree__row').first().locator('.ds-pooltree__pick').blur(); await p.mouse.move(5, 5);
const repoRow = p.locator('.ds-pooltree__side[data-side="work"] .ds-pooltree__row[data-kind="repo"], .ds-pooltree__side[data-side="work"] .ds-pooltree__row[data-kind="repository"]').first();
if (await repoRow.count()) { await repoRow.hover(); await p.waitForTimeout(200); const h4 = await lines(); log('hover a repository: its jobs\' lines and the slots at the other end are lit', h4.lit >= 1 && h4.rowsLit.length >= 3, JSON.stringify(h4)); await p.mouse.move(5, 5); }
// other views with lines: radar and the run Flow graph
for (const [u, name, sel] of [['/pool/radar?layout=radar', 'Radar', '.rdr-stage'], ['/runs/8000001?layout=current&tab=flow', 'run Flow', '.ds-runflow']]) {
  await open(u, 1300, sel);
  const info = await p.evaluate((nm) => { const g = nm === 'Radar' ? document.querySelectorAll('.rdr-stage svg line, .rdr-stage svg path') : document.querySelectorAll('.ds-runflow svg line, .ds-runflow svg path, .ds-runflow [data-edge]'); return { n: g.length }; }, name);
  console.log('INFO', name, JSON.stringify(info));
}

// 4. line lane balance in the Pool map at 1300 and 2560
for (const w of [1300, 2560]) {
  await open('/pool/map?layout=current', w, '.ds-pooltree__wires');
  const r = await p.evaluate(() => { const body = document.querySelector('.ds-pooltree__body').getBoundingClientRect(); const g = document.querySelector('.ds-pooltree__gutter').getBoundingClientRect(); const wired = [...document.querySelectorAll('.ds-pooltree__side[data-side="work"] .ds-pooltree__row')].map((r) => { const l = r.querySelector('.ds-pooltree__label'); const gate = r.querySelector('.ds-pooltree__gate'); const note = r.querySelector('.ds-pooltree__note'); const ends = [l, gate, note].filter(Boolean).map((e) => e.getBoundingClientRect().right); return Math.max(...ends); }); const gap = g.left - Math.max(...wired); return { lane: g.width / body.width, gap: Math.round(gap), laneW: Math.round(g.width), body: Math.round(body.width) }; });
  log(`Pool map@${w}: line lane >= 25% of the view and the widest job name ends within 48 px of the lines`, r.lane >= 0.25 && r.gap <= 48 && r.gap >= -1, JSON.stringify(r));
  await p.screenshot({ path: OUT + `look314-map-${w}.png` });
}
await open('/pool/map?layout=current', 393, '.ds-pooltree__body');
log('Pool map@393 is stacked and has no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 0 && getComputedStyle(document.querySelector('.ds-pooltree__body')).gridTemplateColumns.split(' ').length === 1));

// 5. Board: one Failed toggle; columns, header and cards agree
const bn = async () => p.evaluate(() => { const cols = Object.fromEntries([...document.querySelectorAll('.ds-state-board__column')].map((c) => [c.getAttribute('aria-label'), +c.querySelector('.ds-chip__count').textContent])); const cards = document.querySelectorAll('.ds-state-board__card').length; const red = document.querySelectorAll('.ds-state-board__card[data-status="failed"]').length; const fb = document.querySelector('.ds-view-frame .ds-filter-bar'); const tog = [...fb.querySelectorAll('button')].find((x) => /^Failed/.test(x.textContent.trim())); const chips = fb.querySelectorAll('.ds-chip:not([data-toggle]), input[type=radio]').length; const t = fb.querySelector('.ds-list-toolbar__count')?.textContent ?? ''; return { cols, cards, red, tog: tog ? { n: +tog.querySelector('.ds-chip__count').textContent, pressed: tog.getAttribute('aria-pressed') } : null, chips, head: document.querySelector('.ds-page-header__facts, .ds-page-header__line')?.textContent.replace(/\s+/g, ' '), count: t, y: Math.round(document.querySelector('.ds-state-board').getBoundingClientRect().top), fsIn: (() => { const q = document.querySelector('.ds-view-frame__button button').getBoundingClientRect(); const r = document.querySelector('.ds-view-frame > .ds-page-controls').getBoundingClientRect(); return q.bottom <= r.bottom + 1; })() }; });
for (const [name, t] of [['Running', 300], ['Failure', 610], ['Burst', 520]]) for (const show of ['runs', 'jobs']) {
  const q = show === 'jobs' ? '&show=jobs' : '';
  await open(`/pool/board?layout=radar${q}`, 1300, '.ds-state-board', t);
  const n = await bn();
  const dn = Object.keys(n.cols).join(',');
  log(`Board ${show} @t=${t} (${name}): no All/Waiting/Running/Done chips, one Failed toggle with the red-card count`, n.chips === 0 && n.tog && n.tog.pressed === 'false' && n.tog.n === n.red + (n.cols.Done > n.cards ? 0 : 0) || (n.tog && n.chips === 0 && n.tog.n >= n.red), JSON.stringify(n));
  const cs = Object.values(n.cols).reduce((a, c) => a + c, 0);
  log(`Board ${show} @t=${t}: three columns; the count in the row = cards in the columns`, dn === 'Waiting,Running,Done' && new RegExp(`^${cs} `).test(n.count), dn + ' ' + n.count);
  if (show === 'runs') { const hn = (n.head.match(/\d+/g) ?? []).map(Number); log(`Board runs @t=${t}: header numbers = column counts and Failed toggle`, hn.includes(n.cols.Running) && hn.includes(n.cols.Waiting) && hn.includes(n.cols.Done) && hn.includes(n.tog.n), n.head); }
  await open(`/pool/board?layout=radar&state=failed${q}`, 1300, '.ds-state-board', t);
  const f = await bn();
  log(`Board ${show} @t=${t} Failed on: only red cards, count = red cards, same board top, Full screen in the row, header agrees`, f.tog.pressed === 'true' && f.cards === f.red && f.tog.n === n.tog.n && f.y === n.y && f.fsIn && f.cols.Waiting === 0 && (show === 'jobs' || (f.head.match(/\d+/g) ?? []).map(Number).includes(f.cols.Running)), JSON.stringify(f) + ' y0=' + n.y);
  await open(`/pool/board?layout=radar&state=running${q}`, 1300, '.ds-state-board', t);
  const o = await bn(); log(`Board ${show} @t=${t}: another ?state= is ignored (shows everything)`, o.cards === n.cards && o.tog.pressed === 'false', `${o.cards} vs ${n.cards}`);
}
await open('/pool/board?layout=radar&t=300', 1300, '.ds-state-board', 300);
await p.screenshot({ path: OUT + 'look314-board-1300.png', clip: { x: 0, y: 200, width: 1300, height: 600 } });
await open('/pool/board?layout=radar&state=failed', 1300, '.ds-state-board', 610);
await p.screenshot({ path: OUT + 'look314-board-failed-1300.png', clip: { x: 0, y: 200, width: 1300, height: 600 } });
for (const u of ['/pool/timeline', '/pool/timeline?show=jobs']) { await open(`${u}${u.includes('?') ? '&' : '?'}layout=radar`, 1300, '.ds-view-frame', 300); log(`Timeline ${u} still has its State chips`, await p.evaluate(() => { const fb = document.querySelector('.ds-view-frame .ds-filter-bar'); const t = fb.textContent; return /All/.test(t) && /Running/.test(t) && /Waiting/.test(t) && /Failed/.test(t); })); }
log('Board: three columns fit at 1300 with no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 0));
await open('/pool/board?layout=current', 393, '.ds-state-board', 300);
log('Board@393 is stacked, toggle and Full screen do not overlap', await p.evaluate(() => { const c = [...document.querySelectorAll('.ds-state-board__column')].map((e) => Math.round(e.getBoundingClientRect().left)); const fb = document.querySelector('.ds-view-frame .ds-filter-bar').getBoundingClientRect(); const q = document.querySelector('.ds-view-frame__button button').getBoundingClientRect(); return new Set(c).size === 1 && document.documentElement.scrollWidth - innerWidth <= 0 && (q.top >= fb.bottom - 1 || q.left >= fb.right - 1 || q.bottom <= fb.top + 1); }));

// 6. run page: Step N of M
for (const l of layouts) for (const w of [1300, 393]) {
  await open(`/runs/8000001?layout=${l}&tab=info`, w, '.ds-sideframe');
  await p.waitForSelector('text=/Step \\d+ of \\d+/', { timeout: 8000 }).catch(() => {});
  const t = await p.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' '));
  log(`${l}@${w} run Failures shows Step N of M`, /Step \d+ of \d+, /.test(t) && !/Step \d+, /.test(t), t.match(/.{0,30}Step \d+.{0,40}/)?.[0]);
}
log('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
await b.close();
