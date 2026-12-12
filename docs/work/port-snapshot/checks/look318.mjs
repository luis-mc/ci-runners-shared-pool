import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const BASE = 'http://127.0.0.1:5291';
const log = (n, c, d = '') => console.log('ASSERT', n, c ? 'OK' : 'FAIL', d);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
const open = async (url, w, sel = '.ds-view-frame', t = 300) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}t=${t}&pause=1`); await p.waitForSelector(sel, { timeout: 15000, state: 'attached' }).catch(() => {}); await p.waitForLoadState('networkidle'); await p.waitForSelector('.ds-view-frame > .ds-page-controls', { state: 'attached', timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400); };
const L = ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet'];
const PAGES = [['/pool/timeline', 'Timeline', true], ['/pool/board', 'Board', true], ['/pool/history', 'History', true], ['/pool/timeline?show=jobs', 'Jobs timeline', true], ['/pool/board?show=jobs', 'Jobs board', true], ['/pool/history?show=jobs', 'Jobs history', true], ['/pool/radar', 'Radar', false], ['/pool/map', 'Pool map', false]];
const sep = (u, l) => `${u}${u.includes('?') ? '&' : '?'}layout=${l}`;

// 1. line 1 = switch + Full screen, line 2 = filters (below, never on line 1).
async function lines() {
  return p.evaluate(() => {
    const f = document.querySelector('.ds-view-frame'); const rows = [...f.querySelectorAll(':scope > .ds-page-controls')];
    const fb = f.querySelector('.ds-view-frame__button button'); const sw = f.querySelector('.ds-segmented');
    const q = (e) => e.getBoundingClientRect();
    const fq = q(fb); const cy = (r) => (r.top + r.bottom) / 2;
    const filt = f.querySelector('.ds-filter-bar'); const fl = filt ? q(filt) : null;
    const items = [...(filt ? filt.querySelectorAll('.ds-filter, .ds-chip, .ds-list-toolbar__count, .ds-filter-bar__on, .ds-button') : [])].map((e) => q(e)).filter((r) => r.width > 0);
    const line1 = rows[0] ? q(rows[0]) : null;
    return {
      rows: rows.length, fs: [fq.top, fq.bottom], sw: sw ? [q(sw).top, q(sw).bottom] : null, fl: fl ? [fl.top, fl.bottom] : null, line1: line1 ? [line1.top, line1.bottom] : null,
      swSameLine: sw ? Math.abs(cy(q(sw)) - cy(fq)) < fq.height / 2 : true,
      filtersBelow: items.every((r) => r.top >= fq.bottom - 1) && (!sw || items.every((r) => r.top >= q(sw).bottom - 1)),
      filtersExist: !!filt,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
}
for (const l of L) for (const [u, name, hasSwitch] of PAGES) {
  await open(sep(u, l), 1300);
  const r = await lines();
  log(`${l}@1300 ${name}: switch and Full screen on one line, filters on a line below`, r.rows >= 2 && r.swSameLine && r.filtersBelow && r.filtersExist && (!hasSwitch || r.sw !== null), JSON.stringify(r));
  if (hasSwitch && u === '/pool/board') await p.screenshot({ path: OUT + `look318-board-${l}-1300.png`, clip: { x: 0, y: 0, width: 1300, height: 700 } });
}
for (const l of ['current', 'terminal']) for (const [u, name, hasSwitch] of PAGES) {
  await open(sep(u, l), 393);
  const r = await lines();
  log(`${l}@393 ${name}: switch and Full screen share a line, filters below, no sideways scroll`, r.rows >= 2 && r.swSameLine && r.filtersBelow && r.filtersExist && r.overflow <= 0, JSON.stringify(r));
  if (u === '/pool/board') await p.screenshot({ path: OUT + `look318-board-${l}-393.png` });
}

// 2. a count never equals the highlighted chip's number.
const countCheck = () => p.evaluate(() => {
  const f = document.querySelector('.ds-view-frame'); const c = f.querySelector('.ds-list-toolbar__count'); if (!c) return { count: null, lit: [] };
  const lit = [...f.querySelectorAll('.ds-chip[aria-pressed="true"], .ds-chip[data-selected], .ds-chip[aria-current], button[aria-pressed="true"]')].map((e) => (/(\d+)\s*$/.exec(e.textContent.trim()) || [])[1]).filter(Boolean);
  const lead = (/^\s*(\d+)/.exec(c.textContent) || [])[1];
  return { count: c.textContent.trim(), lit, same: lead !== undefined && lit.includes(lead), rows: f.querySelectorAll(':scope > .ds-page-controls').length };
});
for (const [u, t] of [['/pool/timeline', 300], ['/pool/timeline?state=running', 300], ['/pool/timeline?show=jobs', 300], ['/pool/timeline?show=jobs&state=running', 300], ['/pool/timeline?state=failed', 610], ['/pool/history', 300], ['/pool/history?show=jobs', 300], ['/pool/board', 300], ['/pool/board?state=failed', 610]]) {
  for (const l of ['current', 'radar']) {
    await open(sep(u, l), 1300, '.ds-view-frame', t); const r = await countCheck();
    log(`${l} ${u} t=${t}: the count is not the highlighted chip's number`, !r.same, JSON.stringify(r));
  }
}
// the lit All chip with a count that adds information stays
await open(sep('/pool/timeline?repo=moobable', 'current'), 1300); { const r = await countCheck(); log('a count that differs from the chip stays (repository filter on)', r.count === null || !r.same, JSON.stringify(r)); }

// 3. tab row not glued to what is above it, in every layout.
const tabGap = () => p.evaluate(() => {
  const tabs = [...document.querySelectorAll('.ds-tabs')].find((e) => /sections$/.test(e.getAttribute('aria-label') || '') && e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none'); if (!tabs) return { none: true };
  const t = tabs.getBoundingClientRect(); const space = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ds-space-2')) || 8;
  let best = -Infinity, who = '';
  for (const e of document.querySelectorAll('body *')) {
    if (e.contains(tabs) || tabs.contains(e)) continue; const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 1) continue;
    if (r.bottom > t.top + 0.5 || r.right <= t.left || r.left >= t.right) continue; if (e.closest('.ds-tabs') === tabs) continue;
    const cs = getComputedStyle(e); const paints = (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none' || parseFloat(cs.borderBottomWidth) > 0 || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    if (!paints || cs.visibility === 'hidden') continue; if (r.bottom > best) { best = r.bottom; who = e.tagName + '.' + String(e.className).slice(0, 30); }
  }
  return { gap: Math.round((t.top - best) * 10) / 10, who, space };
});
for (const l of L) for (const [u, w] of [['/pool/board', 1300], ['/pool/timeline', 1300], ['/pool/board', 393]]) {
  await open(sep(u, l), w); const r = await tabGap();
  log(`${l}@${w} ${u}: the section tab row is at least a token space (${r.space}px) under the line above`, r.none || r.gap >= r.space, JSON.stringify(r));
  if (l === 'gates' && w === 1300 && u === '/pool/board') await p.screenshot({ path: OUT + 'look318-gates-tabs.png', clip: { x: 0, y: 100, width: 1300, height: 500 } });
}

// 4. the frame title does not touch the control row above it, in every layout.
for (const l of L) for (const w of [1300, 393]) for (const [u, name] of [['/pool/timeline', 'Timeline'], ['/pool/history', 'History'], ['/pool/timeline?show=jobs', 'Jobs timeline']]) {
  await open(sep(u, l), w);
  const r = await p.evaluate(() => {
    const f = document.querySelector('.ds-view-frame'); const t = f.querySelector('.ds-view-frame__body .ds-pane__title'); if (!t) return { none: true };
    const tr = t.getBoundingClientRect(); const rows = [...f.querySelectorAll(':scope > .ds-page-controls')]; const last = rows[rows.length - 1].getBoundingClientRect();
    const boxes = [...rows[rows.length - 1].querySelectorAll('button, input, select, .ds-filter, .ds-chip, .ds-segmented')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    const lowest = Math.max(...boxes.map((r) => r.bottom), last.bottom - 0);
    return { gap: Math.round((tr.top - Math.max(...boxes.map((r) => r.bottom))) * 10) / 10, rowBottom: Math.round(last.bottom), titleTop: Math.round(tr.top) };
  });
  log(`${l}@${w} ${name}: the frame title box is a token space clear of the control row`, r.none || r.gap >= 8, JSON.stringify(r));
  if (l === 'current' && w === 1300 && u === '/pool/timeline') await p.screenshot({ path: OUT + 'look318-terminal-title.png', clip: { x: 0, y: 380, width: 1300, height: 300 } });
}

// 5 (A). With a filter on, the filter line is ONE row at 1300 in every layout and every Pool view (Clear shows).
const filterOn = async () => { let sel = p.locator('.ds-view-frame select').first(); if (!(await sel.waitFor({ state: 'attached', timeout: 10000 }).then(() => true, () => false))) { await p.reload(); await p.waitForLoadState('networkidle'); sel = p.locator('.ds-view-frame select').first(); await sel.waitFor({ state: 'attached', timeout: 15000 }); } const opts = await sel.locator('option').count(); await sel.selectOption({ index: Math.min(1, opts - 1) }); await p.waitForFunction(() => /filter on|filters on/.test(document.querySelector('.ds-view-frame')?.textContent || ''), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(250); };
const oneRow = () => p.evaluate(() => {
  const f = document.querySelector('.ds-view-frame'); const rows = [...f.querySelectorAll(':scope > .ds-page-controls')]; const line = rows[rows.length - 1]; const fb = line.querySelector('.ds-filter-bar'); if (!fb) return { none: true };
  const items = [...fb.querySelectorAll('.ds-filter, .ds-chip, .ds-list-toolbar__count, .ds-filter-bar__on, .ds-button, .ds-search, .ds-input')].filter((e) => !e.closest('.ds-filter') || e.classList.contains('ds-filter')).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
  const tops = items.map((r) => (r.top + r.bottom) / 2), bots = items.map((r) => r.bottom); const clear = [...fb.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Clear');
  return { spread: Math.round(Math.max(...tops) - Math.min(...tops)), h: Math.round(Math.max(...bots) - Math.min(...items.map((r) => r.top))), clear: !!clear, overflow: document.documentElement.scrollWidth - innerWidth, right: Math.round(Math.max(...items.map((r) => r.right))), lineRight: Math.round(line.getBoundingClientRect().right) };
});
for (const l of L) for (const [u, name] of PAGES) {
  await open(sep(u, l), 1300); await filterOn(); const r = await oneRow();
  log(`${l}@1300 ${name}: with a filter on, the filter line is one row and Clear shows`, r.none ? false : r.spread <= 4 && r.clear && r.overflow <= 0 && r.right <= r.lineRight + 1, JSON.stringify(r));
  if (name === 'History' || name === 'Board') await p.screenshot({ path: OUT + `look318-filterline-${name.toLowerCase()}-${l}.png`, clip: { x: 0, y: 250, width: 1300, height: 450 } });
}

// 6 (B). Full screen shows the filter controls, working and in step with the page.
for (const l of ['current', 'radar', 'bulletin', 'gates']) for (const [u, name] of PAGES) {
  await open(sep(u, l), 1300);
  await p.locator('.ds-view-frame__button button').click(); await p.waitForSelector('.ds-view-frame[data-full]', { timeout: 8000 }); await p.waitForTimeout(400);
  const a = await p.evaluate(() => { const f = document.querySelector('.ds-view-frame[data-full]'); const fb = f.querySelector('.ds-filter-bar'); const r = fb?.getBoundingClientRect(); const sel = f.querySelector('select'); const body = f.querySelector('.ds-view-frame__body').getBoundingClientRect(); return { has: !!fb && r.width > 0 && r.height > 0, inView: !!r && r.top >= 0 && r.bottom <= innerHeight, above: !!r && r.bottom <= body.top + 14, selects: f.querySelectorAll('select').length, bodyH: Math.round(body.height) }; });
  log(`${l} ${name}: full screen shows the filter controls above the view`, a.has && a.inView && a.above && a.selects >= 1 && a.bodyH > 200, JSON.stringify(a));
  const before = await p.evaluate(() => document.querySelector('.ds-view-frame__body').innerText.length + '|' + location.search);
  const sel = p.locator('.ds-view-frame[data-full] select').first(); const opts = await sel.locator('option').count(); await sel.selectOption({ index: Math.min(1, opts - 1) }); await p.waitForTimeout(500);
  const c = await p.evaluate(() => ({ on: /filter on|filters on/.test(document.querySelector('.ds-view-frame').textContent), still: !!document.querySelector('.ds-view-frame[data-full]'), after: document.querySelector('.ds-view-frame__body').innerText.length + '|' + location.search }));
  log(`${l} ${name}: a filter changed in full screen filters the view and stays on`, c.on && c.still && c.after !== before, JSON.stringify({ before, ...c }));
  if (name === 'Board' || name === 'Radar') await p.screenshot({ path: OUT + `look318-full-${name.toLowerCase().replace(' ', '')}-${l}.png` });
  await p.keyboard.press('Escape'); await p.evaluate(() => document.exitFullscreen?.().catch(() => {})); await p.waitForTimeout(300);
}

// 7 (C). "N filter on" is readable: contrast at least 4.5:1 against its background, in every layout.
const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
for (const l of L) {
  await open(sep('/pool/history', l), 1300); await filterOn();
  const r = await p.evaluate(() => { const e = document.querySelector('.ds-filter-bar__count'); if (!e) return null; const parse = (s) => (s.match(/[\d.]+/g) || []).map(Number); const fg = parse(getComputedStyle(e).color); let bg = [0, 0, 0, 0]; let n = e; while (n) { const c = parse(getComputedStyle(n).backgroundColor); if (c.length >= 3 && (c[3] === undefined || c[3] > 0.5)) { bg = c; break; } n = n.parentElement; } return { fg: fg.slice(0, 3), bg: bg.slice(0, 3), alpha: fg[3] ?? 1 }; });
  const ratio = r ? (() => { const a = lum(r.fg) + 0.05, b2 = lum(r.bg.length ? r.bg : [0, 0, 0]) + 0.05; return Math.max(a, b2) / Math.min(a, b2); })() : 0;
  log(`${l}: the "filter on" text has a contrast of at least 4.5:1`, !!r && ratio >= 4.5 && r.alpha === 1, JSON.stringify({ ...r, ratio: Math.round(ratio * 10) / 10 }));
}

// 8. One frame for every Pool view: the same border, radius, padding and title style, at the same top.
const frameOf = () => p.evaluate(() => {
  const f = document.querySelector('.ds-view-frame__body > .ds-pane') || document.querySelector('main .ds-pane:not([data-plain])'); if (!f) return null;
  const cs = getComputedStyle(f); const t = f.querySelector('.ds-pane__title'); const ts = t ? getComputedStyle(t) : null; const r = f.getBoundingClientRect(); const fr = document.querySelector('.ds-view-frame')?.getBoundingClientRect();
  return { border: [cs.borderTopWidth, cs.borderTopStyle, cs.borderTopColor, cs.borderLeftWidth, cs.borderLeftColor].join(' '), radius: cs.borderRadius, padding: cs.padding, bg: cs.backgroundColor, title: ts ? [ts.fontSize, ts.fontWeight, ts.color, ts.fontFamily.slice(0, 20), ts.textTransform, ts.lineHeight].join(' ') : 'none', top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), fromFrame: fr ? Math.round(r.top - fr.top) : null };
});
for (const l of L) {
  const seen = {};
  for (const [u, name] of [['/pool/repositories', 'Repositories'], ['/pool/timeline', 'Timeline'], ['/pool/board', 'Board'], ['/pool/radar', 'Radar'], ['/pool/map', 'Pool map'], ['/pool/history', 'History'], ['/pool/timeline?show=jobs', 'Jobs timeline'], ['/pool/board?show=jobs', 'Jobs board'], ['/pool/history?show=jobs', 'Jobs history']]) {
    await open(sep(u, l), 1300, name === 'Repositories' ? 'main .ds-pane' : '.ds-view-frame__body > .ds-pane'); seen[name] = await frameOf();
  }
  const keys = ['border', 'radius', 'padding', 'title', 'left', 'width']; const base = seen['Timeline'];
  const bad = Object.entries(seen).flatMap(([n, v]) => !v ? [n + ': no frame'] : keys.filter((k) => !(k === 'padding' || k === 'width' || k === 'left') || n !== 'Repositories').filter((k) => v[k] !== base[k]).map((k) => `${n}.${k}=${v[k]} vs ${base[k]}`));
  const tops = Object.entries(seen).filter(([n, v]) => n !== 'Repositories' && v).map(([n, v]) => v.fromFrame);
  const topsAbs = [...new Set(Object.entries(seen).filter(([n, v]) => n !== 'Repositories' && !n.startsWith('Jobs') && v && n !== 'Radar' && n !== 'Pool map').map(([n, v]) => v.top))];
  log(`${l}@1300: all Pool views draw the same frame (border, radius, padding, title style, width)`, bad.length === 0, bad.slice(0, 4).join(' | '));
  log(`${l}@1300: the frame starts the same distance under the control lines in every view`, new Set(tops).size === 1, JSON.stringify([...new Set(tops)]) + ' abs ' + JSON.stringify(topsAbs));
}
// the same in full screen
for (const l of ['current', 'bulletin', 'gates']) {
  const seen = {};
  for (const [u, name] of [['/pool/timeline', 'Timeline'], ['/pool/board', 'Board'], ['/pool/radar', 'Radar'], ['/pool/map', 'Pool map'], ['/pool/history', 'History']]) {
    await open(sep(u, l), 1300, '.ds-view-frame__body > .ds-pane'); await p.locator('.ds-view-frame__button button').click(); await p.waitForSelector('.ds-view-frame[data-full]'); await p.waitForTimeout(400); seen[name] = await frameOf();
    await p.keyboard.press('Escape'); await p.evaluate(() => document.exitFullscreen?.().catch(() => {}));
  }
  const keys = ['border', 'radius', 'padding', 'title', 'left', 'width', 'top']; const base = seen['Timeline'];
  const bad = Object.entries(seen).flatMap(([n, v]) => !v ? [n + ': no frame'] : keys.filter((k) => v[k] !== base[k]).map((k) => `${n}.${k}=${v[k]} vs ${base[k]}`));
  log(`${l} full screen: all Pool views draw the same frame at the same top`, bad.length === 0, bad.slice(0, 4).join(' | '));
}

// 9. Toggles read as on/off: aria-pressed, a look that differs (fill or border, plus a mark that is not colour), clicking flips both.
const togLook = (sel, i) => p.evaluate(([sel, i]) => { const e = document.querySelectorAll(sel)[i]; if (!e) return null; const cs = getComputedStyle(e); const m = getComputedStyle(e, '::before').content; return { pressed: e.getAttribute('aria-pressed'), bg: cs.backgroundColor, bd: cs.borderTopColor, weight: cs.fontWeight, mark: m, text: e.textContent.trim().slice(0, 24) }; }, [sel, i]);
for (const l of L) {
  for (const [u, sel, n, name] of [['/pool/radar', '.ds-view-frame .ds-filter[data-group="toggle"] .ds-chip[data-toggle]', 3, 'Radar motion'], ['/pool/board', '.ds-view-frame .ds-chip[data-toggle]', 1, 'Board Failed']]) {
    await open(sep(u, l), 1300, sel);
    const cnt = await p.locator(sel).count(); log(`${l}@1300 ${name}: at least ${n} toggle chip(s)${n === 3 ? ' under a "Motion" name' : ''}`, cnt >= n && (n !== 3 || /Motion/.test(await p.locator('.ds-filter[data-group="toggle"] .ds-filter__name').innerText())), `count=${cnt}`);
    for (let i = 0; i < cnt; i++) {
      const a = await togLook(sel, i); await p.locator(sel).nth(i).click(); await p.waitForTimeout(250); const b2 = await togLook(sel, i);
      const lookDiffers = a && b2 && (a.bg !== b2.bg || a.bd !== b2.bd) && a.mark !== b2.mark;
      log(`${l}@1300 ${name} #${i + 1} (${a?.text}): aria-pressed flips, look and mark differ, click flips both`, !!a && !!b2 && a.pressed !== b2.pressed && lookDiffers, JSON.stringify({ a, b: b2 }));
      await p.locator(sel).nth(i).click(); await p.waitForTimeout(150);
      const c = await togLook(sel, i); log(`${l}@1300 ${name} #${i + 1}: clicking again restores`, c.pressed === a.pressed && c.bg === a.bg && c.mark === a.mark, JSON.stringify(c));
    }
    if (name === 'Radar motion') await p.screenshot({ path: OUT + `look318-toggles-${l}.png`, clip: { x: 0, y: 380, width: 1300, height: 220 } });
  }
}
log('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close();
