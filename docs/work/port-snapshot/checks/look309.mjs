// LOOK309 (D538, D539, D540): the Run Summary bar is the run's state; a failed mark in a one-colour look where colour alone cannot tell it has a cross-hatch;
// the timeline legend shows five real swatches.
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const BASE = 'http://127.0.0.1:5291';
const only = process.argv[2];
const LAYOUTS = ['current', 'radar', 'bulletin', 'phosphor', 'neon', 'gates', 'prompt', 'mission', 'pixel', 'sheet'].filter((l) => !only || l === only);
const SCHEMES = ['phosphor', 'tokyo-night', 'catppuccin', 'gruvbox', 'solarized', 'nord', 'terminal-green', 'terminal-amber', 'terminal-ice', 'terminal-btop', 'terminal-dracula', 'terminal-mocha', 'vt100-green', 'ibm-amber', 'micro-c64', 'radar-default', 'bulletin-default', 'phosphor-default', 'neon-default', 'gates-default', 'prompt-default', 'mission-default', 'pixel-default', 'sheet-default'];
const MONO = new Set(['phosphor', 'terminal-green', 'terminal-amber', 'terminal-ice', 'terminal-btop', 'vt100-green', 'ibm-amber', 'phosphor-default']);
// One-colour looks where failed is within 40 degrees of hue of done or waiting (LOOK309 rule): these carry --ds-color-problem-alt.
const ALT = new Set(['phosphor', 'terminal-amber', 'terminal-btop', 'ibm-amber', 'phosphor-default']);
const RUNS = [['8000001', 'failed', 'problem'], ['8000002', 'running', 'running'], ['8000003', 'waiting', 'needs-you'], ['8000004', 'ok', 'done']];
let okN = 0, failN = 0;
const log = (name, c, d = '') => { c ? okN++ : failN++; if (!c) console.log('ASSERT', name, 'FAIL', d); };
const apply = ([s, mode]) => {
  const root = document.documentElement;
  root.setAttribute('data-scheme', s); root.setAttribute('data-theme-id', s);
  root.setAttribute('data-theme', mode); root.setAttribute('data-mode', mode);
  if (s.startsWith('terminal-')) { root.setAttribute('data-theme-name', 'terminal'); const pal = s.slice(9); if (pal === 'green') root.removeAttribute('data-pal'); else root.setAttribute('data-pal', pal); }
  else if (['vt100-green', 'ibm-amber', 'micro-c64'].includes(s) || s.endsWith('-default')) { root.setAttribute('data-theme-name', 'terminal'); root.removeAttribute('data-pal'); }
  else { root.setAttribute('data-theme-name', s); root.removeAttribute('data-pal'); }
};
const tokens = () => {
  const root = document.documentElement;
  const probe = document.createElement('i'); root.appendChild(probe);
  const tok = {};
  for (const n of ['done', 'running', 'problem', 'needs-you', 'neutral', 'page']) { probe.style.color = ''; probe.style.color = `var(--ds-color-${n})`; tok[n] = getComputedStyle(probe).color; }
  tok.alt = getComputedStyle(root).getPropertyValue('--ds-color-problem-alt').trim();
  probe.remove();
  return tok;
};
const paint = (el, pseudo) => { const c = getComputedStyle(el, pseudo); return { bg: c.backgroundColor, img: c.backgroundImage, edge: c.borderInlineStartColor, bt: c.borderBlockStartStyle, w: c.width }; };
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1300, height: 900 } })).newPage();
const rgbKey = (s) => s;
for (const layout of LAYOUTS) {
  const issues = new Map(); // key -> [problems]
  const add = (k, m) => { if (!issues.has(k)) issues.set(k, []); issues.get(k).push(m); };
  // 1. Run Summary bar on four runs.
  for (const [id, st, token] of RUNS) {
    await p.goto(`${BASE}/runs/${id}?layout=${layout}&t=184&pause=1`);
    await p.waitForSelector('[data-lead]', { timeout: 15000 });
    await p.waitForTimeout(300);
    for (const s of SCHEMES) for (const mode of ['dark', 'light']) {
      await p.evaluate(apply, [s, mode]);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const r = await p.evaluate(([tokensSrc]) => {
        const tok = (new Function('return ' + tokensSrc))()();
        const lead = document.querySelector('[data-lead]');
        const c = getComputedStyle(lead);
        const q = getComputedStyle(lead, '::before');
        const row = document.querySelector('.ds-jobslist__row[data-status]:not([data-lead])');
        return { tok, status: lead.dataset.status, edge: c.borderInlineStartColor, before: { img: q.backgroundImage, col: q.backgroundColor, anim: q.animationName, content: q.content } };
      }, [tokens.toString()]);
      const key = `${s}/${mode}`;
      if (r.status !== st) add(key, `run ${id}: lead data-status ${r.status} != ${st}`);
      if (st === 'running') {
        if (r.before.col !== r.tok.running) add(key, `run ${id}: lead stripe colour != running`);
        if (MONO.has(s) && !/gradient/.test(r.before.img)) add(key, `run ${id}: lead has no stripe in a one-colour look`);
      } else if (r.edge !== r.tok[token]) add(key, `run ${id}: lead edge ${r.edge} != ${token} ${r.tok[token]}`);
      if (st === 'failed' && ALT.has(s) && !/gradient/.test(r.before.img)) add(key, `run ${id}: lead failed edge has no cross-hatch`);
    }
  }
  // 2. Failed marks: pattern in ALT looks, plain elsewhere; differ from done.
  for (const [url, ready] of [['/runs/8000001/jobs/9000034', '.ds-row-timeline__job[data-status="failed"] .ds-row-timeline__bar, .ds-jobslist__row[data-status="failed"]'], ['/jobs', '.ds-row-timeline__track']]) {
    await p.goto(`${BASE}${url}?layout=${layout}&t=184&pause=1`);
    await p.waitForSelector(ready, { timeout: 15000, state: 'attached' }).catch(() => {});
    await p.waitForTimeout(400);
    for (const s of SCHEMES) for (const mode of ['dark', 'light']) {
      await p.evaluate(apply, [s, mode]);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const r = await p.evaluate(() => {
        const g = (q, ps) => { const e = document.querySelector(q); if (!e) return null; const c = getComputedStyle(e, ps); return { bg: c.backgroundColor, img: c.backgroundImage, w: c.width }; };
        return {
          failBar: g('.ds-row-timeline__job[data-status="failed"] .ds-row-timeline__bar, .ds-row-timeline__runtrack[data-status="failed"] .ds-row-timeline__runbar'),
          doneBar: g('.ds-row-timeline__job[data-status="ok"] .ds-row-timeline__bar, .ds-row-timeline__runtrack[data-status="ok"] .ds-row-timeline__runbar'),
          failEdge: g('.ds-jobslist__row[data-status="failed"]:not([data-lead])', '::before'),
          failWord: g('.ds-status[data-status="failed"]', '::after'),
          alt: getComputedStyle(document.documentElement).getPropertyValue('--ds-color-problem-alt').trim(),
        };
      });
      const key = `${s}/${mode}`;
      const dark0 = ['vt100-green', 'ibm-amber', 'micro-c64'].includes(s) && mode === 'light';
      if (dark0) continue;
      const wantAlt = ALT.has(s);
      if (wantAlt !== (r.alt !== 'initial' && r.alt !== '')) add(key, `problem-alt is ${r.alt || 'unset'}, want ${wantAlt ? 'set' : 'unset'}`);
      for (const [name, m] of [['failed bar', r.failBar], ['failed edge', r.failEdge]]) {
        if (!m) continue;
        const hatched = /gradient/.test(m.img);
        if (wantAlt && !hatched) add(key, `${url} ${name} has no cross-hatch`);
        if (!wantAlt && hatched) add(key, `${url} ${name} is hatched but its colour tells failed`);
        if (name === 'failed bar' && r.doneBar && wantAlt && m.bg === r.doneBar.bg && m.img === r.doneBar.img) add(key, `${url} failed bar paint equals done`);
      }
      if (r.failWord && wantAlt && !/gradient/.test(r.failWord.img)) add(key, `${url} failed word underline has no pattern`);
    }
  }
  // 3. Legend: five swatches, each paint equals the mark of its state.
  for (const url of ['/jobs', '/runs/8000001/jobs/9000034']) {
    await p.goto(`${BASE}${url}?layout=${layout}&t=184&pause=1`);
    await p.waitForSelector('.ds-row-timeline__legend', { timeout: 15000, state: 'attached' }).catch(() => {});
    await p.waitForTimeout(1200);
    for (const s of SCHEMES) for (const mode of ['dark', 'light']) {
      if (['vt100-green', 'ibm-amber', 'micro-c64'].includes(s) && mode === 'light') continue;
      await p.evaluate(apply, [s, mode]);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const r = await p.evaluate(() => {
        const leg = document.querySelector('.ds-row-timeline__legend');
        if (!leg) return null;
        const sw = [...leg.querySelectorAll('.ds-state-swatch')].map((e) => { const m = e.querySelector('.ds-state-swatch__mark'); const c = getComputedStyle(m); return { word: e.textContent.trim(), st: e.dataset.status ?? (e.hasAttribute('data-forecast') ? 'forecast' : ''), bg: c.backgroundColor, img: c.backgroundImage, bt: c.borderBlockStartStyle, w: c.width, h: c.height }; });
        const m = (q) => { const e = document.querySelector(q); if (!e) return null; const c = getComputedStyle(e); return { bg: c.backgroundColor, img: c.backgroundImage, bt: c.borderBlockStartStyle }; };
        const real = {
          waiting: m('.ds-row-timeline__wait'),
          running: m('.ds-row-timeline__job[data-status="running"] .ds-row-timeline__bar'),
          ok: m('.ds-row-timeline__job[data-status="ok"] .ds-row-timeline__bar'),
          failed: m('.ds-row-timeline__job[data-status="failed"] .ds-row-timeline__bar'),
          forecast: m('.ds-row-timeline__job[data-forecast] .ds-row-timeline__bar'),
        };
        return { sw, real, text: leg.textContent };
      });
      const key = `${s}/${mode}`;
      if (!r) { add(key, `${url}: no legend`); continue; }
      const want = ['Waiting', 'Running', 'Done', 'Failed', 'Not started'];
      if (r.sw.length !== 5 || r.sw.some((x, i) => x.word !== want[i])) add(key, `${url}: legend swatches ${r.sw.map((x) => x.word).join('/')}`);
      for (const x of r.sw) {
        if (x.w === 'auto' || x.w === '0px') add(key, `${url}: ${x.word} swatch has no size`);
        const re = r.real[x.st];
        if (re && (re.bg !== x.bg || re.img !== x.img || re.bt !== x.bt)) add(key, `${url}: ${x.word} swatch paint != its bar (${x.bg} ${x.img.slice(0, 20)} vs ${re.bg} ${re.img.slice(0, 20)})`);
      }
      const bySt = Object.fromEntries(r.sw.map((x) => [x.st, x]));
      if (bySt.waiting && !/gradient/.test(bySt.waiting.img)) add(key, `${url}: Waiting swatch is not hatched`);
      if (bySt.ok && /gradient/.test(bySt.ok.img)) add(key, `${url}: Done swatch is not solid`);
      if (bySt.running && MONO.has(s) && !/gradient/.test(bySt.running.img)) add(key, `${url}: Running swatch has no stripe in a one-colour look`);
      if (bySt.failed && ALT.has(s) && !/gradient/.test(bySt.failed.img)) add(key, `${url}: Failed swatch has no cross-hatch`);
      if (bySt.failed && bySt.ok && bySt.failed.bg === bySt.ok.bg && bySt.failed.img === bySt.ok.img) add(key, `${url}: Failed swatch paint equals Done`);
      if (!/Dashed line: now/.test(r.text) && url === '/jobs') { /* the now line is shown on the timeline view only */ }
      if (url !== '/jobs' && !/Press a step to open its log/.test(r.text)) add(key, `${url}: legend words lost`);
    }
  }
  // 4. Expand all / Collapse all sit in the ruler row (1300 px), their centre inside it, the tick labels clear of them.
  if (['current', 'radar', 'pixel', 'phosphor'].includes(layout)) for (const url of ['/runs', '/jobs', '/runs/8000001/jobs/9000034']) {
    await p.goto(`${BASE}${url}?layout=${layout}&t=184&pause=1`);
    await p.waitForSelector('.ds-row-timeline__axis .ds-expand-all', { timeout: 15000, state: 'attached' }).catch(() => {});
    await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const ax = document.querySelector('.ds-row-timeline__axis'); const btns = [...document.querySelectorAll('.ds-row-timeline__axis .ds-expand-all .ds-button')];
      if (!ax || btns.length !== 2) return null;
      const a = ax.getBoundingClientRect(); const ticks = [...ax.querySelectorAll('.ds-row-timeline__tick')].map((t) => t.getBoundingClientRect());
      const bb = btns.map((x) => x.getBoundingClientRect());
      const hit = bb.some((q) => ticks.some((t) => !(t.right <= q.left || t.left >= q.right || t.bottom <= q.top || t.top >= q.bottom)));
      return { inside: bb.every((q) => { const c = (q.top + q.bottom) / 2; return c >= a.top && c <= a.bottom; }), hit, old: !!document.querySelector('.ds-row-timeline > .ds-row-timeline__fold-all') };
    });
    log(`${layout}${url}: fold buttons in the ruler row`, !!r && r.inside && !r.hit && !r.old, JSON.stringify(r));
  }
  // 5. Run rows: line 1 = where it runs, the bar and the time; line 2 = caret, state, name (the bar's top is above the name's top).
  if (['current', 'radar', 'pixel', 'phosphor'].includes(layout)) for (const [w, url] of [[1300, '/runs'], ...(layout === 'current' ? [[393, '/runs']] : [])]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.goto(`${BASE}${url}?layout=${layout}&t=184&pause=1`);
    await p.waitForSelector('.ds-row-timeline__group[data-run] .ds-row-timeline__runtrack', { timeout: 15000, state: 'attached' }).catch(() => {});
    await p.waitForTimeout(600);
    const alt = await p.evaluate(() => [...document.querySelectorAll('.ds-row-timeline__group[data-run]')].map((g, i) => { const c = getComputedStyle(g); const tinted = c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent'; return { i, tinted, div: parseFloat(c.borderTopWidth) > 0 }; }));
    log(`${layout}${url}@${w}: the Pool Timeline keeps its two-line rows with the alternating tint and dividers`, alt.length > 1 && alt.every((x) => x.tinted === (x.i % 2 === 1) && x.div === (x.i > 0)), JSON.stringify(alt.slice(0, 4)));
    const clash = await p.evaluate(() => { const fb = [...document.querySelectorAll('button')].find((x) => /^full screen/i.test(x.textContent.trim())); if (!fb) return null; const q = fb.getBoundingClientRect(); return [...document.querySelectorAll('.ds-row-timeline__runvalue, .ds-row-timeline__runtrack, .ds-row-timeline__tick')].filter((e) => { const t = e.getBoundingClientRect(); return t.width > 0 && !(t.right <= q.left || t.left >= q.right || t.bottom <= q.top || t.top >= q.bottom); }).length; });
    log(`${layout}${url}@${w}: the Full screen button covers no time, bar or tick`, clash === null || clash === 0, String(clash));
    await p.setViewportSize({ width: 1300, height: 900 });
  }
  // 6. The run Timeline: one line per job like a Steps row (D543, D544).
  if (['current', 'radar', 'pixel', 'phosphor'].includes(layout)) for (const w of layout === 'current' ? [1300, 393] : [1300]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.goto(`${BASE}/runs/8000001?layout=${layout}&t=184&pause=1`);
    await p.waitForSelector('.ds-row-timeline__group[data-run] > .ds-row-timeline__run', { timeout: 15000, state: 'attached' }).catch(() => {});
    await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector('.ds-row-timeline[data-one-line] .ds-row-timeline__caret')?.click());
    await p.waitForTimeout(400);
    const r = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('.ds-row-timeline[data-one-line] .ds-row-timeline__group[data-run] > .ds-row-timeline__run')];
      const out = { n: rows.length, bad: [] };
      const bg = (e) => getComputedStyle(e).backgroundColor;
      const clear = (c) => c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
      rows.forEach((row, i) => {
        const g = row.parentElement, nm = row.querySelector('.ds-row-timeline__runname'), bar = row.querySelector('.ds-row-timeline__runtrack'), val = row.querySelector('.ds-row-timeline__runvalue'), st = row.querySelector('.ds-row-timeline__head .ds-status');
        const R = row.getBoundingClientRect(), mid = (e) => { const q = e.getBoundingClientRect(); return (q.top + q.bottom) / 2; };
        if (!clear(bg(g)) || !clear(bg(row))) { if (!row.parentElement.hasAttribute('data-selected')) out.bad.push(`row ${i} has a tint`); }
        if (!(parseFloat(getComputedStyle(row).borderBottomWidth) > 0)) out.bad.push(`row ${i} has no divider`);
        if (Math.abs(mid(nm) - mid(val)) > 4) out.bad.push(`row ${i} name and time are not on one line`);
        if (innerWidth > 560 && Math.abs(mid(nm) - mid(bar)) > 6) out.bad.push(`row ${i} bar is not on the name line`);
        if (innerWidth <= 560 && bar.getBoundingClientRect().top < nm.getBoundingClientRect().bottom - 1) out.bad.push(`row ${i} bar is not under the name`);
        if (R.height > 60 && innerWidth > 560) out.bad.push(`row ${i} is ${Math.round(R.height)} px high`);
        if (row.querySelector('.ds-status__word')) out.bad.push(`row ${i} shows a status word`);
        if (!st || st.getAttribute('role') !== 'img' || !st.getAttribute('aria-label') || !st.title) out.bad.push(`row ${i} symbol has no accessible name and tooltip`);
        if (!row.title) out.bad.push(`row ${i} has no tooltip`);
        if (row.querySelector('.ds-row-timeline__runmeta, .ds-row-timeline__aside')) out.bad.push(`row ${i} still shows where it runs or when it started`);
      });
      const open = document.querySelector('.ds-row-timeline[data-one-line] .ds-row-timeline__group[data-run]:not([data-folded]) .ds-row-timeline__facts');
      out.facts = open ? open.textContent : '';
      // The same divider and highlight as a Steps row.
      const line = document.querySelector('.ds-row-timeline__line');
      const row0 = rows[0];
      if (line && row0) { const a = getComputedStyle(line), c = getComputedStyle(row0); if (a.borderBottomWidth !== c.borderBottomWidth || a.borderBottomColor !== c.borderBottomColor || a.borderBottomStyle !== c.borderBottomStyle) out.bad.push('divider differs from a Steps row'); out.lineH = Math.round(line.getBoundingClientRect().height); out.rowH = Math.round(row0.getBoundingClientRect().height); if (innerWidth > 560 && Math.abs(out.lineH - out.rowH) > 2) out.bad.push(`height ${out.rowH} != Steps row ${out.lineH}`); }
      const g0 = row0 && row0.parentElement; if (g0) { g0.setAttribute('data-selected', ''); const sel = getComputedStyle(row0); out.sel = sel.backgroundColor + '|' + sel.boxShadow; g0.removeAttribute('data-selected'); }
      const openLine = document.querySelector('.ds-row-timeline__job[data-open] .ds-row-timeline__line'); if (openLine) { const o = getComputedStyle(openLine); if (out.sel !== o.backgroundColor + '|' + o.boxShadow) out.bad.push('picked row highlight differs from an open Steps row'); }
      return out;
    });
    log(`${layout}/runs/8000001@${w}: run Timeline rows are one line, symbol only, like Steps rows`, r.n >= 6 && r.bad.length === 0 && /started/.test(r.facts) && / on |^on /.test(r.facts), JSON.stringify(r).slice(0, 300));
    await p.setViewportSize({ width: 1300, height: 900 });
  }
  for (const s of SCHEMES) for (const mode of ['dark', 'light']) {
    if (['vt100-green', 'ibm-amber', 'micro-c64'].includes(s) && mode === 'light') continue;
    const key = `${s}/${mode}`;
    const list = [...new Set(issues.get(key) ?? [])];
    log(`${layout}/${key}`, list.length === 0, list.slice(0, 3).join(' ; '));
  }
}
console.log(`SUMMARY ${okN} OK, ${failN} FAIL`);
await b.close();
process.exit(failN ? 1 : 0);
