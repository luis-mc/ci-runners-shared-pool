// LOOK303 (D531): state colours. For every layout x colour scheme x mode, on pages that show all states, the marks of each state
// (row edge, bar, status word, glyph) must carry that state's token; multi-colour schemes keep five distinct state colours,
// single-colour looks keep one colour with an animated stripe on running (and a solid done).
import { createRequire } from 'node:module';
import { de76, ratio, hue } from './lib303.mjs';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const BASE = 'http://127.0.0.1:5291';
const only = process.argv[2]; // optional layout filter
const LAYOUTS = ['current', 'radar', 'bulletin', 'phosphor', 'neon', 'gates', 'prompt', 'mission', 'pixel', 'sheet'].filter((l) => !only || l === only);
const SCHEMES = ['phosphor', 'tokyo-night', 'catppuccin', 'gruvbox', 'solarized', 'nord', 'terminal-green', 'terminal-amber', 'terminal-ice', 'terminal-btop', 'terminal-dracula', 'terminal-mocha', 'vt100-green', 'ibm-amber', 'micro-c64', 'radar-default', 'bulletin-default', 'phosphor-default', 'neon-default', 'gates-default', 'prompt-default', 'mission-default', 'pixel-default', 'sheet-default'];
// Single-colour looks (D531). Dracula and Mocha are multi-colour: their palettes have distinct hues (green, cyan, red, yellow, purple).
const MONO = new Set(['phosphor', 'terminal-green', 'terminal-amber', 'terminal-ice', 'terminal-btop', 'vt100-green', 'ibm-amber', 'phosphor-default']);
const PAGES = [
  { url: '/runs/8000001/jobs/9000034', ready: '.ds-jobslist__row[data-status="running"]' },
  { url: '/runs/8000002', ready: '.ds-jobslist__row' },
  { url: '/jobs', ready: '.ds-row-timeline__track' },
  { url: '/runs', ready: '.ds-row-timeline__track, .ds-row-timeline__runtrack' },
];
const STATE_COLOUR = { ok: 'done', running: 'running', failed: 'problem', waiting: 'needs-you', off: 'neutral' };
let okN = 0, failN = 0;
const log = (name, c, d = '') => { c ? okN++ : failN++; console.log('ASSERT', name, c ? 'OK' : 'FAIL', c ? '' : d); };

// Runs in the page: applies the scheme and mode like themeRoot.applyThemeRoot, then reads the marks.
const apply = ([s, mode]) => {
  const root = document.documentElement;
  root.setAttribute('data-scheme', s); root.setAttribute('data-theme-id', s);
  root.setAttribute('data-theme', mode); root.setAttribute('data-mode', mode);
  if (s.startsWith('terminal-')) { root.setAttribute('data-theme-name', 'terminal'); const pal = s.slice(9); if (pal === 'green') root.removeAttribute('data-pal'); else root.setAttribute('data-pal', pal); }
  else if (['vt100-green', 'ibm-amber', 'micro-c64'].includes(s) || s.endsWith('-default')) { root.setAttribute('data-theme-name', 'terminal'); root.removeAttribute('data-pal'); }
  else { root.setAttribute('data-theme-name', s); root.removeAttribute('data-pal'); }
};
const read = () => {
  const root = document.documentElement;
  const probe = document.createElement('i'); root.appendChild(probe);
  const rgb = (v) => { probe.style.color = ''; probe.style.color = v; return getComputedStyle(probe).color; };
  const tok = {};
  for (const n of ['done', 'running', 'problem', 'needs-you', 'neutral', 'page', 'surface', 'primary']) tok[n] = rgb(`var(--ds-color-${n})`);
  probe.remove();
  const marks = [];
  const push = (kind, el, st, pseudo) => {
    const c = getComputedStyle(el, pseudo);
    const edge = kind === 'edge' && !pseudo;
    marks.push({ kind, st, colour: kind === 'word' || kind === 'glyph' ? c.color : edge ? c.borderInlineStartColor : c.backgroundColor, image: c.backgroundImage, anim: c.animationName, play: c.animationPlayState });
  };
  const sel = (q, f) => document.querySelectorAll(q).forEach(f);
  sel('.ds-jobslist__row[data-status]', (e) => { const st = e.dataset.status; if (st === 'running') push('edge-stripe', e, st, '::before'); else push('edge', e, st); });
  sel('.ds-row-timeline__job[data-status] .ds-row-timeline__bar, .ds-row-timeline__track[data-status] .ds-row-timeline__bar', (e) => push('bar', e, e.closest('[data-status]').dataset.status));
  sel('.ds-row-timeline__runtrack[data-status] .ds-row-timeline__runbar', (e) => push('bar', e, e.closest('[data-status]').dataset.status));
  sel('.ds-timeline__item[data-state="running"], .bov-span[data-state="running"], .pov-span[data-state="running"]', (e) => { const c = getComputedStyle(e); marks.push({ kind: 'span', st: 'running', colour: e.classList.contains('pov-span') ? c.borderTopColor : c.backgroundColor, image: c.backgroundImage, anim: c.animationName }); });
  sel('.ds-row-timeline__wait', (e) => { const c = getComputedStyle(e); marks.push({ kind: 'wait', st: 'waiting', colour: c.borderBlockStartColor, image: c.backgroundImage, anim: c.animationName }); });
  sel('.ds-status[data-status]', (e) => push('word', e, e.dataset.status));
  sel('.ds-status[data-status="running"]', (e) => push('word-stripe', e, 'running', '::after'));
  sel('.ds-row-timeline__job[data-status] .ds-row-timeline__glyph', (e) => push('glyph', e, e.closest('[data-status]').dataset.status));
  return { tok, marks };
};

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1300, height: 900 } });
const p = await ctx.newPage();
const hex = (rgbs) => rgbs;
const rgbArr = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
const toHex = (s) => '#' + rgbArr(s).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
for (const layout of LAYOUTS) {
  const results = new Map(); // key scheme|mode -> { toks, problems[] }
  for (const pg of PAGES) {
    await p.goto(`${BASE}${pg.url}?layout=${layout}&t=184&pause=1`);
    await p.waitForSelector(pg.ready, { timeout: 15000, state: 'attached' });
    await p.waitForTimeout(pg.optional ? 1200 : 400);
    for (const s of SCHEMES) for (const mode of ['dark', 'light']) {
      await p.evaluate(apply, [s, mode]);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const { tok, marks } = await p.evaluate(read);
      const key = `${s}|${mode}`;
      const r = results.get(key) ?? { tok, problems: [], seen: new Set() };
      results.set(key, r);
      for (const m of marks) {
        r.seen.add(m.st + ':' + m.kind);
        const want = tok[STATE_COLOUR[m.st]];
        if (!want) continue;
        if (m.kind === 'bar' && m.st === 'waiting') continue; // a waiting bar is the hatched wait part, checked below
        const stripeKind = m.kind === 'edge-stripe' || m.kind === 'word-stripe';
        if (stripeKind) {
          // running's second mark: the stripe pseudo-element. Its colour is the running colour; in a one-colour look it has the stripe and moves.
          if (m.colour !== tok.running) r.problems.push(`${pg.url} running ${m.kind} colour ${toHex(m.colour)} != running ${toHex(tok.running)}`);
          if (MONO.has(s)) {
            if (!/gradient/.test(m.image)) r.problems.push(`${pg.url} ${m.kind} has no stripe`);
            if (m.anim === 'none') r.problems.push(`${pg.url} ${m.kind} stripe does not move`);
          }
          continue;
        }
        if (m.kind === 'edge' && m.st === 'running') continue;
        if (m.colour !== want) r.problems.push(`${pg.url} ${m.st} ${m.kind} ${toHex(m.colour)} != ${STATE_COLOUR[m.st]} ${toHex(want)}`);
        if (m.kind === 'span' && MONO.has(s) && !/gradient/.test(m.image)) r.problems.push(`${pg.url} running span has no stripe`);
        if (m.kind === 'bar') {
          if (m.st === 'running' && MONO.has(s)) { if (!/gradient/.test(m.image)) r.problems.push(`${pg.url} running bar has no stripe`); if (m.anim === 'none') r.problems.push(`${pg.url} running bar stripe does not move`); }
          if (m.st === 'ok' && /gradient/.test(m.image)) r.problems.push(`${pg.url} done bar is not solid`);
        }
      }
    }
  }
  for (const s of SCHEMES) for (const mode of ['dark', 'light']) {
    const r = results.get(`${s}|${mode}`);
    const dark = results.get(`${s}|dark`);
    if (mode === 'light' && (['vt100-green', 'ibm-amber', 'micro-c64'].includes(s) || toHex(r.tok.page) === toHex(dark.tok.page))) continue; // the scheme has no light form (the 80s machines are dark only)
    const t = Object.fromEntries(Object.entries(r.tok).map(([k, v]) => [k, toHex(v)]));
    const name = `${layout}/${s}/${mode}`;
    const issues = [...new Set(r.problems)];
    if (!MONO.has(s)) {
      const five = ['done', 'running', 'problem', 'needs-you', 'neutral'];
      for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { const d = de76(t[five[i]], t[five[j]]); if (d <= 20) issues.push(`${five[i]}/${five[j]} too close (dE ${d.toFixed(1)})`); }
      const dh = Math.abs(hue(t.running) - hue(t.done)); if (Math.min(dh, 360 - dh) < 40) issues.push(`running and done have the same hue`);
    } else if (t.running !== t.primary) issues.push(`mono look: running ${t.running} is not its accent colour ${t.primary}`);
    for (const n of ['running', 'neutral']) for (const bg of ['page', 'surface']) if (ratio(t[n], t[bg]) < 4.5) issues.push(`${n} on ${bg} is ${ratio(t[n], t[bg]).toFixed(2)}:1`);
    if (![...r.seen].some((x) => x.startsWith('running:'))) issues.push('no running mark on any page');
    log(name, issues.length === 0, issues.slice(0, 4).join(' ; '));
  }
}
// CRT: every strength keeps the stripe (mono looks, every layout); reduced motion keeps the stripe and stops the motion.
const crtLog = async (ctxX, tag) => {
  const pp = await ctxX.newPage();
  for (const layout of LAYOUTS) {
    await pp.goto(`${BASE}/runs/8000001/jobs/9000034?layout=${layout}&t=184&pause=1`);
    await pp.waitForSelector('.ds-jobslist__row[data-status="running"]');
    for (const s of ['vt100-green', 'phosphor']) for (const crt of ['off', 'subtle', 'full']) {
      await pp.evaluate(apply, [s, 'dark']);
      await pp.evaluate((c) => document.documentElement.setAttribute('data-crt', c), crt);
      await pp.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const r = await pp.evaluate(() => { const e = document.querySelector('.ds-jobslist__row[data-status="running"]'); const c = getComputedStyle(e, '::before'); const bar = document.querySelector('.ds-row-timeline__job[data-status="running"] .ds-row-timeline__bar'); const cb = bar && getComputedStyle(bar); const rc = e.getBoundingClientRect(); const top = document.elementsFromPoint(rc.left + 4, rc.top + rc.height / 2).map((x) => x.className?.toString?.() ?? ''); return { img: c.backgroundImage, anim: c.animationName, op: c.opacity, vis: c.visibility, bimg: cb?.backgroundImage ?? 'gradient', banim: cb?.animationName ?? 'x', top: top.slice(0, 2) }; });
      const issues = [];
      if (!/gradient/.test(r.img)) issues.push('edge stripe missing');
      if (!/gradient/.test(r.bimg)) issues.push('bar stripe missing');
      if (tag === 'reduced') { if (r.anim !== 'none' || (r.banim !== 'none' && r.banim !== 'x')) issues.push('motion not stopped'); }
      else if (r.anim === 'none') issues.push('stripe does not move');
      if (r.vis === 'hidden' || r.op === '0') issues.push('hidden');
      log(`${tag}/${layout}/${s}/crt-${crt}`, issues.length === 0, issues.join(' ; '));
    }
  }
  await pp.close();
};
await crtLog(ctx, 'crt');
const ctx2 = await b.newContext({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
await crtLog(ctx2, 'reduced');
// Owner's sample.
await p.goto(`${BASE}/runs/8000001/jobs/9000034?layout=current&scheme=vt100-green&crt=subtle`);
await p.waitForSelector('.ds-jobslist__row[data-status="running"]'); await p.waitForTimeout(600);
const sample = await p.evaluate(() => { const g = (q, ps) => { const e = document.querySelector(q); return e ? getComputedStyle(e, ps) : null; }; const run = g('.ds-jobslist__row[data-status="running"]', '::before'), ok = g('.ds-jobslist__row[data-status="ok"]'), bar = g('.ds-row-timeline__job[data-status="running"] .ds-row-timeline__bar'), res = g('.ds-status[data-status="running"]', '::after'); return { runEdge: run?.backgroundImage.includes('gradient'), okEdge: ok?.borderInlineStartColor, okImg: ok?.backgroundImage, bar: bar?.backgroundImage.includes('gradient'), res: res?.backgroundImage.includes('gradient'), legend: document.querySelector('.ds-row-timeline__legend')?.textContent }; });
log('sample vt100-green crt subtle: running row edge striped', sample.runEdge);
log('sample: done row edge solid', sample.okImg === 'none');
log('sample: running step bar striped', sample.bar);
// LOOK309: the job view no longer has a Result block (LOOK306/307); a running status word is on the Pool Runs list.
await p.goto(`${BASE}/runs?layout=current&scheme=vt100-green&crt=subtle&t=184&pause=1`);
await p.waitForSelector('.ds-status[data-status="running"]'); await p.waitForTimeout(400);
const resStripe = await p.evaluate(() => /gradient/.test(getComputedStyle(document.querySelector('.ds-status[data-status="running"]'), '::after').backgroundImage));
log('sample: running status word striped', resStripe);
log('sample: legend words updated (LOOK309 swatches)', /Waiting.*Running.*Done.*Failed.*Not started/.test(sample.legend), sample.legend);
// Screenshots: one single-colour, one multi-colour look, dark and light.
for (const [layout, s, mode, tag] of [['current', 'vt100-green', 'dark', 'mono-dark'], ['current', 'phosphor', 'light', 'mono-light'], ['radar', 'tokyo-night', 'dark', 'multi-dark'], ['radar', 'gruvbox', 'light', 'multi-light']]) {
  await p.goto(`${BASE}/runs/8000001/jobs/9000034?layout=${layout}&t=184&pause=1`);
  await p.waitForSelector('.ds-jobslist__row[data-status="running"]');
  await p.evaluate(apply, [s, mode]); await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}state-${tag}.png` });
}
console.log(`SUMMARY ${okN} OK, ${failN} FAIL`);
await b.close();
process.exit(failN ? 1 : 0);
