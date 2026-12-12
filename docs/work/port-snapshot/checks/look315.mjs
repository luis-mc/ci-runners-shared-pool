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
const shot = async (name) => { await p.setViewportSize({ width: 1300, height: 1400 }); const r = p.getByRole('button', { name: 'Reset' }); if (await r.count()) await r.first().click(); await p.waitForTimeout(400); await p.locator('.rdr-stage').screenshot({ path: OUT + name }); };
const tr = (s) => { const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(s ?? ''); return m ? { x: num(m[1]), y: num(m[2]) } : null; };
const snap = (sel) => p.evaluate((q) => { const e = document.querySelector(q); return e ? { tr: e.getAttribute('transform'), at: e.dataset.at, phase: e.dataset.phase, pct: e.dataset.pct, over: e.dataset.over, angle: e.dataset.angle, dash: e.querySelector?.('.rdr-arc__fill')?.getAttribute('stroke-dasharray'), stroke: e.querySelector?.('.rdr-arc__fill') ? getComputedStyle(e.querySelector('.rdr-arc__fill')).stroke : null, tokOpacity: null } : null; }, sel);
const tok = (id) => p.evaluate((jid) => { const e = document.querySelector(`.rdr-tok[data-jid="${jid}"]`); if (!e) return null; return { x: Number(e.style.getPropertyValue('--x')), y: Number(e.style.getPropertyValue('--y')), docked: e.dataset.docked === 'true', flight: e.hasAttribute('data-flight'), opacity: getComputedStyle(e).opacity }; }, id);
const colour = (v) => p.evaluate((n) => { const d = document.createElement('i'); d.style.color = `var(${n})`; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; }, v);
const centre = () => p.evaluate(() => { const c = document.querySelector('.rdr-rings .rdr-gate > circle'); return { x: Number(c.getAttribute('cx')), y: Number(c.getAttribute('cy')) }; });
const gateRadii = () => p.evaluate(() => [...document.querySelectorAll('.rdr-rings .rdr-gate > circle')].map((c) => Number(c.getAttribute('r'))));

// the jobs of the sample data used below (found with pick315.mjs): 4204 waits from t=516, runs from t=652 for 211 s, usually 158 s
const JQ = 'job:4204', Q = 516; // waits from t=516
const J = 'job:4213', S = 478, TYP = 152; // a runner takes it at t=478; it usually takes 152 s
const JO = 'job:4272', SO = 567, TYPO = 134; // usually 134 s; at t=717 it has run 150 s

// 1. each switch exists and toggles its motion
await open('radar', 1300, S + 2);
for (const [name, sel] of KINDS) {
  const bt = sw(name);
  log(`switch "${name}" exists in the filter line, on by default`, (await bt.count()) === 1 && (await bt.getAttribute('aria-pressed')) === 'true');
  log(`"${name}" on: ${sel} is drawn`, (await p.locator(sel).count()) > 0, String(await p.locator(sel).count()));
}
log('no Flow or Jobs travel switch, and no flow dots, links or flash anywhere', (await sw('Flow').count()) === 0 && (await sw('Jobs travel').count()) === 0 && (await p.locator('.rdr-flow, .rdr-flow__dot, .rdr-flow__link, .rdr-flash').count()) === 0);
log('Trails on: the moving job is drawn flying too (.rdr-fly), blips are drawn (.rdr-blip)', (await p.locator('.rdr-fly').count()) > 0 && (await p.locator('.rdr-blip').count()) > 0);
const lineY = await p.evaluate(() => [...document.querySelectorAll('.ds-page-controls button')].filter((e) => /^(Trails|Progress rings|Sweep|Pulse)/.test(e.textContent.trim())).map((e) => Math.round(e.getBoundingClientRect().top)));
const filtY = await p.evaluate(() => Math.round(document.querySelector('.ds-page-controls select').getBoundingClientRect().top));
log('the four switches sit in the filter line, with the filters (same row as the selects)', lineY.length === 4 && lineY.every((y) => Math.abs(y - filtY) < 20), JSON.stringify({ lineY, filtY }));
await shot('look319-all-on.png');
for (const [name, sel] of KINDS) {
  await sw(name).click(); await p.waitForTimeout(250);
  log(`"${name}" off: ${sel} is gone and the button is not pressed`, (await p.locator(sel).count()) === 0 && (await sw(name).getAttribute('aria-pressed')) === 'false', String(await p.locator(sel).count()));
  for (const [n2, s2] of KINDS) if (n2 !== name) log(`  "${name}" off leaves ${s2} drawn`, (await p.locator(s2).count()) > 0);
  if (name === 'Trails') log('  trails off: no flying job, the job token is back where its state puts it (not hidden)', (await p.locator('.rdr-fly').count()) === 0 && (await tok(J))?.flight === false && (await tok(J))?.opacity !== '0');
  if (name === 'Sweep') log('  sweep off: no blips are drawn', (await p.locator('.rdr-blip').count()) === 0);
  await sw(name).click(); await p.waitForTimeout(250);
  log(`"${name}" on again: ${sel} is back`, (await p.locator(sel).count()) > 0);
}

// 2. travel: a waiting job flies from its repository to the ring of its gate; a job a runner took flies inward to its slot
{
  const cen = await centre(); const radii = await gateRadii(); const rim = await p.evaluate(() => Number(document.querySelector('.rdr-rim').getAttribute('r')));
  const dist = (pt) => Math.hypot(pt.x - cen.x, pt.y - cen.y);
  // queue phase
  const seen = [];
  for (const t of [Q + 1, Q + 3, Q + 20]) { await open('radar', 1300, t); const f = await snap(`.rdr-fly[data-job="${JQ}"]`); const k = await tok(JQ); seen.push({ t, f, k, d: f ? dist(tr(f.tr)) : k ? dist(k) : null, hidden: k?.flight }); }
  log('queue: the waiting job is drawn flying at t+1 and t+3 (phase queue), not at t+20', seen[0].f?.phase === 'queue' && seen[1].f?.phase === 'queue' && seen[2].f === null, JSON.stringify(seen.map((s) => [s.t, s.f?.phase, s.d && Math.round(s.d)])));
  log('queue: its position differs between the two seconds and moves inward (towards its gate ring)', seen[0].f && seen[1].f && Math.hypot(tr(seen[0].f.tr).x - tr(seen[1].f.tr).x, tr(seen[0].f.tr).y - tr(seen[1].f.tr).y) > 5 && seen[1].d < seen[0].d && seen[0].d <= rim + 25, JSON.stringify(seen.map((s) => s.d && Math.round(s.d))) + ' rim ' + rim);
  log('queue: the static token is hidden while it flies, shown after', seen[0].hidden === true && seen[0].k && (await Promise.resolve(true)) && seen[2].hidden === false, JSON.stringify(seen.map((s) => s.hidden)));
  log('queue: when it has arrived it sits on the ring of its gate (distance from the centre = a gate ring radius)', radii.some((r) => Math.abs(r - seen[2].d) < 1.5), `${seen[2].d} in ${radii}`);
  // pick phase
  const pk = [];
  for (const t of [S + 1, S + 3, S + 8]) { await open('radar', 1300, t); const f = await snap(`.rdr-fly[data-job="${J}"]`); const k = await tok(J); pk.push({ t, f, k }); }
  const slot = pk[2].k;
  log('pick: the job a runner took is drawn flying at t+1 and t+3 (phase pick), docked at t+8', pk[0].f?.phase === 'pick' && pk[1].f?.phase === 'pick' && pk[2].f === null && slot?.docked === true, JSON.stringify(pk.map((s) => [s.t, s.f?.phase, s.k?.docked])));
  const d1 = Math.hypot(tr(pk[0].f.tr).x - slot.x, tr(pk[0].f.tr).y - slot.y), d2 = Math.hypot(tr(pk[1].f.tr).x - slot.x, tr(pk[1].f.tr).y - slot.y);
  log('pick: its position differs between the two seconds and gets nearer its slot', Math.abs(d1 - d2) > 5 && d2 < d1, `${Math.round(d1)} ${Math.round(d2)}`);
  log('pick: the position matches its state: it started on the rim ring side (outside the gate rings) and ends in the slot of its machine', d1 > Math.min(...radii) * 0.5 && pk[2].k.opacity !== '0' && pk[0].k.flight === true, `d1 ${Math.round(d1)}`);
  await open('radar', 1300, S + 3); await shot('look319-travel.png');
}

// 3. progress ring: grows with t, full and warning colour past the usual length
{
  const rows = [];
  for (const dt of [40, 100]) { await open('radar', 1300, S + dt); const a = await snap(`.rdr-arc[data-job="${J}"]`); rows.push({ dt, a }); }
  await open('radar', 1300, SO + 150); rows.push({ dt: 150, a: await snap(`.rdr-arc[data-job="${JO}"]`) });
  const want = (dt) => Math.min(100, (dt / TYP) * 100);
  log('progress: the arc grows with t (40 s, 100 s) and its length is the elapsed time against the usual length', num(rows[0].a?.pct) < num(rows[1].a?.pct) && Math.abs(num(rows[0].a.pct) - want(40)) < 3 && Math.abs(num(rows[1].a.pct) - want(100)) < 3, JSON.stringify(rows.map((r) => r.a?.pct)));
  log('progress: the drawn arc (stroke-dasharray) follows the value', rows.every((r) => r.a && Math.abs(num(r.a.dash.split(' ')[0]) - num(r.a.pct)) < 0.2), JSON.stringify(rows.map((r) => r.a?.dash)));
  const warn = await colour('--ds-color-needs-you'), prim = await colour('--ds-color-primary');
  log('progress: past the usual length (150 s of 134 s) the arc is full and shows the warning colour token', num(rows[2].a?.pct) === 100 && rows[2].a.over === 'true' && rows[2].a.stroke === warn, JSON.stringify(rows[2].a) + ' ' + warn);
  log('progress: under the usual length it is the primary colour, not over', rows[1].a.over === undefined && rows[1].a.stroke === prim, rows[1].a.stroke + ' ' + prim);
  await open('radar', 1300, S + 60); const a2 = await snap(`.rdr-arc[data-job="${JO}"]`);
  log('progress: a runner that is not the first has its own arc', (await p.locator('.rdr-arc').count()) > 1, String(await p.locator('.rdr-arc').count()));
  const busy = await p.evaluate(() => ({ arcs: document.querySelectorAll('.rdr-arc').length, docked: document.querySelectorAll('.rdr-tok[data-docked="true"]').length }));
  log('progress: one arc for each busy runner (docked job)', busy.arcs > 0 && busy.arcs <= busy.docked, JSON.stringify(busy));
  await open('radar', 1300, S + 100); await shot('look319-progress.png');
  await open('radar', 1300, SO + 150); await shot('look319-progress-over.png');
}

// 4. blips lit by the sweep, trails of jobs that moved inward
{
  const lvl = async (t) => { await open('radar', 1300, t); return p.evaluate(() => { const c = document.querySelector('.rdr-rings .rdr-gate > circle'); const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy'); const sw = +document.querySelector('.rdr-sweep').dataset.angle; return [...document.querySelectorAll('.rdr-blip')].map((e) => { const a = ((Math.atan2(+e.getAttribute('cx') - cx, cy - +e.getAttribute('cy')) * 180) / Math.PI + 360) % 360; const behind = (((sw - a) % 360) + 360) % 360; return { job: e.dataset.job, behind, op: Number(e.getAttribute('opacity')), bright: Number(e.dataset.bright) }; }); }); };
  for (const t of [S + 20, S + 23]) {
    const bl = await lvl(t);
    const bl0 = bl; const atSweep = bl.filter((x) => x.behind >= 2).reduce((m, x) => (x.behind < m.behind ? x : m)), far = bl.reduce((m, x) => (Math.abs(x.behind - 180) < Math.abs(m.behind - 180) ? x : m));
    log(`blips @t=${t}: a blip at the sweep (${atSweep.behind.toFixed(0)} deg behind) is brighter than a blip 180 degrees away (${far.behind.toFixed(0)})`, bl.length > 5 && atSweep.behind < 40 && Math.abs(far.behind - 180) < 40 && atSweep.op > far.op + 0.2, JSON.stringify({ atSweep, far }));
    log(`blips @t=${t}: the highlight fades in a quarter turn: brightness = 0.12 + 0.88 x (1 - degrees behind the sweep / 90) down to the floor, so only blips near the sweep line are bright`, bl.length > 5 && bl.filter((x) => x.behind >= 2).every((x) => Math.abs(x.op - (0.12 + 0.88 * Math.max(0, 1 - x.behind / 90))) < 0.03) && bl.filter((x) => x.behind > 95).length > 3, JSON.stringify(bl.map((x) => [Math.round(x.behind), x.op])));
    log(`blips @t=${t}: brightness falls as the sweep leaves a blip (never fully dark, never above 1)`, bl.every((x) => x.op >= 0.1 && x.op <= 1) && [...bl].filter((x) => x.behind >= 2).sort((x, y) => x.behind - y.behind).every((x, i, arr) => i === 0 || x.op <= arr[i - 1].op + 0.001));
  }
  await shot('look319-blips.png');
  // trails
  const geoOf = () => p.evaluate(() => { const c = document.querySelector('.rdr-rings .rdr-gate > circle'); return { cx: +c.getAttribute('cx'), cy: +c.getAttribute('cy'), rim: +document.querySelector('.rdr-rim').getAttribute('r') }; });
  for (const [id, ts, name] of [[J, [S + 3, S + 8], 'picked job'], [JQ, [Q + 3, Q + 8], 'queued job']]) {
    const rr = [];
    for (const t of ts) { await open('radar', 1300, t); const g = await geoOf(); rr.push(await p.evaluate(({ id, g }) => { const pts = [...document.querySelectorAll(`.rdr-trail[data-job="${id}"] .rdr-trail__pt`)].map((e) => ({ r: Math.hypot(+e.getAttribute('cx') - g.cx, +e.getAttribute('cy') - g.cy), op: Number(e.getAttribute('opacity')) })); const tk = document.querySelector(`.rdr-tok[data-jid="${id}"]`); const fly = document.querySelector(`.rdr-fly[data-job="${id}"]`); let cur = null; if (fly) { const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(fly.getAttribute('transform')); cur = Math.hypot(+m[1] - g.cx, +m[2] - g.cy); } else if (tk) cur = Math.hypot(+tk.style.getPropertyValue('--x') - g.cx, +tk.style.getPropertyValue('--y') - g.cy); return { pts, cur }; }, { id, g })); }
    for (const [i, t] of ts.entries()) {
      const x = rr[i];
      log(`${name} @t=${t}: a trail of >= 2 ghost points between its previous ring (the rim side) and its current position`, x.pts.length >= 2 && x.pts.filter((q) => q.r > x.cur - 1 && q.r < 400).length >= 2, JSON.stringify({ n: x.pts.length, cur: Math.round(x.cur), rs: x.pts.map((q) => Math.round(q.r)) }));
      log(`${name} @t=${t}: the ghost points fade (older points are fainter)`, x.pts.every((q) => q.op > 0 && q.op <= 1) && new Set(x.pts.map((q) => q.op)).size > 1, JSON.stringify(x.pts.map((q) => q.op)));
    }
    log(`${name}: the track fades with time (later = fainter points)`, rr[1].pts.length > 0 && Math.max(...rr[1].pts.map((q) => q.op)) < Math.max(...rr[0].pts.map((q) => q.op)) + 0.001);
  }
  await open('radar', 1300, S + 8); await shot('look319-trails.png');
  await open('radar', 1300, Q + 3); await shot('look319-trails-queue.png');
  log('no streaming dots anywhere (.rdr-flow*)', (await p.locator('.rdr-flow, .rdr-flow__dot').count()) === 0);
}

// 5. sweep
{
  const a = [];
  for (const t of [S + 20, S + 22]) { await open('radar', 1300, t); a.push(await p.evaluate(() => { const g = document.querySelector('.rdr-sweep'); const l = g.querySelector('line'); const c = document.querySelector('.rdr-rings .rdr-gate > circle'); const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy'); const x = +l.getAttribute('x2'), y = +l.getAttribute('y2'); return { data: +g.dataset.angle, drawn: ((Math.atan2(x - cx, cy - y) * 180) / Math.PI + 360) % 360, trail: !!g.querySelector('.rdr-sweep__trail') }; })); }
  log('sweep: a line with a trail is present and turns with the clock (30 degrees a second)', a[0].trail && Math.abs((((a[1].data - a[0].data) % 360) + 360) % 360 - 60) < 1.5, JSON.stringify(a));
  log('sweep: the drawn line points where its angle says', a.every((x) => Math.min(Math.abs(x.data - x.drawn), 360 - Math.abs(x.data - x.drawn)) < 3));
  await shot('look319-sweep.png');
  await open('radar', 1300, S + 20);
  await sw('Sweep').click(); await p.waitForTimeout(300);
  log('sweep off: no sweep and no blips', (await p.locator('.rdr-sweep, .rdr-blip').count()) === 0);
}

// 6. hover/focus lights repository -> job -> machine only
{
  await open('radar', 1300, S + 20);
  const lit = () => p.evaluate(() => ({ lines: document.querySelectorAll('.rdr-wires line').length, lit: [...document.querySelectorAll('.rdr-n[data-nid]')].filter((e) => !e.closest('[data-dim="true"]')).map((e) => e.dataset.nid).sort(), dimMotion: document.querySelectorAll('.rdr-motion [data-dim="true"]').length, motion: document.querySelectorAll('.rdr-motion .rdr-blip, .rdr-motion .rdr-arc').length }));
  { const r = p.getByRole('button', { name: 'Reset' }); if (await r.count()) { await r.first().click(); await p.waitForTimeout(250); } }
  const none = await lit(); log('nothing hovered: no route line is drawn', none.lines === 0, JSON.stringify(none.lines));
  const wj = await p.evaluate(() => [...document.querySelectorAll('.rdr-tok:not([data-docked]) .rdr-n')].map((e) => e.dataset.nid).filter((id) => !document.querySelector('.rdr-tok[data-flight] .rdr-n[data-nid="' + id + '"]'))[0]);
  await p.locator(`.rdr-n[data-nid="${wj}"]`).first().hover(); await p.waitForTimeout(250);
  const a = await lit();
  log('hover a waiting job: its repository and the job are lit, one line, nothing else', a.lines === 1 && a.lit.length === 2 && a.lit.includes(wj) && a.lit.some((id) => id.startsWith('repo:')), JSON.stringify(a.lit));
  log('hover a waiting job: the blips and rings of the other jobs dim', a.dimMotion > 0, String(a.dimMotion));
  await p.mouse.move(5, 5); await p.waitForTimeout(150);
  const slot = await p.evaluate(() => [...document.querySelectorAll('.rdr-cell[data-held="true"]')].map((e) => e.dataset.nid)[0]);
  await p.locator(`.rdr-n[data-nid="${slot}"]`).first().hover({ force: true }); await p.waitForTimeout(250);
  const m = await lit();
  log('hover a slot of a running job: its repository, slot and machine are lit, a line from repository to slot, no other node', m.lines >= 1 && m.lit.length === 3 && m.lit.includes(slot) && m.lit.some((id) => id.startsWith('repo:')) && m.lit.some((id) => id.startsWith('machine:')), JSON.stringify(m.lit));
  await shot('look319-hover.png');
  await p.mouse.move(5, 5);
}

// 7. reduced motion: no sweep, no fading; blips steady, tracks a static faint line; the arc keeps its value
{
  await p.emulateMedia({ reducedMotion: 'reduce' });
  const sig = [];
  for (const t of [S + 2, S + 100]) {
    await open('radar', 1300, t);
    const r = await p.evaluate(() => ({ fly: document.querySelectorAll('.rdr-fly').length, sweep: document.querySelectorAll('.rdr-sweep').length, flow: document.querySelectorAll('.rdr-flow, .rdr-flow__dot, .rdr-flash').length, pts: document.querySelectorAll('.rdr-trail__pt').length, lines: document.querySelectorAll('.rdr-trail__line').length, blips: [...document.querySelectorAll('.rdr-blip')].map((e) => e.getAttribute('opacity')), arcs: document.querySelectorAll('.rdr-arc').length, pct: document.querySelector('.rdr-arc[data-job="job:4213"]')?.dataset.pct, hidden: document.querySelectorAll('.rdr-tok[data-flight]').length, anims: document.getAnimations().filter((a) => a.effect?.target?.closest?.('.rdr-svg')).length }));
    sig.push(r);
    log(`reduced motion @t=${t}: no sweep, no flying job, no fading ghost points; blips steady (one opacity); the progress arc is still there`, r.fly === 0 && r.sweep === 0 && r.flow === 0 && r.pts === 0 && r.blips.length > 5 && new Set(r.blips).size === 1 && r.arcs > 0 && r.hidden === 0 && r.anims === 0, JSON.stringify({ ...r, blips: r.blips.length }));
    if (t === S + 100) log('reduced motion: the arc shows its value', num(r.pct) > 50 && num(r.pct) < 70, r.pct);
  }
  await open('radar', 1300, S + 3);
  const tl = await p.evaluate(() => ({ lines: document.querySelectorAll('.rdr-trail__line').length, op: [...document.querySelectorAll('.rdr-trail__line')].map((e) => getComputedStyle(e).opacity), pts: document.querySelectorAll('.rdr-trail__pt').length }));
  log('reduced motion: a job that moved lately has its track as one static faint line (no points)', tl.lines > 0 && tl.pts === 0 && tl.op.every((o) => Number(o) > 0 && Number(o) < 0.6), JSON.stringify(tl));
  await open('radar', 1300, S + 4);
  const tl2 = await p.evaluate(() => document.querySelector('.rdr-trail[data-job="job:4213"] .rdr-trail__line')?.getAttribute('points') ?? '');
  await open('radar', 1300, S + 3);
  const tl1 = await p.evaluate(() => document.querySelector('.rdr-trail[data-job="job:4213"] .rdr-trail__line')?.getAttribute('points') ?? '');
  log('reduced motion: the tracks do not change from one second to the next (static)', tl1 === tl2 && tl1.length > 0);
  await shot('look319-reduced-motion.png');
  await p.emulateMedia({ reducedMotion: 'no-preference' });
}

// 9. LOOK319 add-ons: (a) fast fade (above), (b) continuous hand-off waiting -> running, (c) every wait ring shows jobs, (d) dotted repository line
{
  // (b) job 4311 waits from t=610 and a runner takes it at t=780
  const JH = 'job:4311', SH = 780;
  const rows = [];
  for (let t = SH - 2; t <= SH + 8; t++) {
    await open('radar', 1300, t);
    rows.push({ t, ...(await p.evaluate((id) => { const bl = document.querySelector(`.rdr-blip[data-job="${id}"]`); const pts = [...document.querySelectorAll(`.rdr-trail[data-job="${id}"] .rdr-trail__pt`)].map((e) => [+e.getAttribute('cx'), +e.getAttribute('cy')]); const tk = document.querySelector(`.rdr-tok[data-jid="${id}"]`); const lit = document.querySelector(`.rdr-slot-lit[data-job="${id}"]`); return { blip: bl ? [+bl.getAttribute('cx'), +bl.getAttribute('cy')] : null, pts, slot: tk ? [+tk.style.getPropertyValue('--x'), +tk.style.getPropertyValue('--y')] : null, docked: tk?.dataset.docked === 'true', lit: lit ? Number(lit.getAttribute('opacity')) : null }; }, JH)) });
  }
  log('hand-off: a blip exists at every second from 2 s before a runner takes the job to 8 s after (it never vanishes)', rows.every((r) => r.blip !== null), JSON.stringify(rows.map((r) => [r.t, !!r.blip])));
  const d = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]);
  // live (the clock runs): the blip of the job moves on continuously, also in the second the runner takes it
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto(`${BASE}/pool/radar?layout=radar&t=${SH - 4}`); await p.waitForSelector('.rdr-blip', { timeout: 30000, state: 'attached' });
  await p.evaluate((id) => { window.__bp = []; const t0 = performance.now(); const tick = () => { const bl = document.querySelector(`.rdr-blip[data-job="${id}"]`); window.__bp.push(bl ? [+bl.getAttribute('cx'), +bl.getAttribute('cy')] : null); if (performance.now() - t0 < 16000) setTimeout(tick, 150); else window.__bpDone = true; }; tick(); }, JH);
  await p.waitForFunction(() => window.__bpDone === true, null, { timeout: 30000, polling: 500 });
  const live = await p.evaluate(() => window.__bp);
  const liveSteps = live.slice(1).map((q, i) => (q && live[i] ? Math.hypot(q[0] - live[i][0], q[1] - live[i][1]) : 1e9));
  log('hand-off (live): the blip exists at every sample for 16 s around the moment a runner takes the job, and never jumps more than 60 px between two samples', live.length > 80 && live.every((q) => q !== null) && Math.max(...liveSteps) < 60, JSON.stringify({ n: live.length, max: Math.round(Math.max(...liveSteps)), nulls: live.filter((q) => q === null).length }));
  log('hand-off: it leaves a trail from the second after it was taken (>= 1 ghost point at every second from t+1 to t+8)', rows.filter((r) => r.t > SH && r.t <= SH + 8).every((r) => r.pts.length >= 1), JSON.stringify(rows.map((r) => [r.t, r.pts.length])));
  const end = rows[rows.length - 1];
  log('hand-off: the blip ends in the runner slot, the job is docked there, and the trail ends near the slot', end.docked && d(end.blip, end.slot) < 2 && end.pts.length >= 2 && d(end.pts[end.pts.length - 1], end.slot) < d(end.pts[0], end.slot), JSON.stringify({ slot: end.slot, blip: end.blip, last: end.pts[end.pts.length - 1], first: end.pts[0] }));
  const lits = rows.filter((r) => r.lit !== null);
  log('hand-off: the slot lights once as the job arrives (and fades), not before and not at the end', lits.length >= 2 && lits.every((r) => r.t > SH && r.t < SH + 8) && lits[0].lit > lits[lits.length - 1].lit, JSON.stringify(rows.map((r) => [r.t, r.lit])));
  await open('radar', 1300, SH + 3); await shot('look319-handoff.png');

  // (c) every wait ring shows jobs at most times, and they move inward
  const ringJobs = async (t) => { await open('radar', 1300, t); return p.evaluate(() => { const radii = [...document.querySelectorAll('.rdr-rings .rdr-gate > circle')].map((c) => +c.getAttribute('r')); const c0 = document.querySelector('.rdr-rings .rdr-gate > circle'); const cx = +c0.getAttribute('cx'), cy = +c0.getAttribute('cy'); const by = {}; for (const e of document.querySelectorAll('.rdr-tok:not([data-docked])')) { const r = Math.hypot(+e.style.getPropertyValue('--x') - cx, +e.style.getPropertyValue('--y') - cy); let k = 0, best = 1e9; radii.forEach((q, i) => { if (Math.abs(q - r) < best) { best = Math.abs(q - r); k = i + 1; } }); (by[k] ??= []).push(e.dataset.jid); } const strip = [...document.querySelectorAll('.rdr-gates li')].map((e) => Number(/\s(\d+)/.exec(e.textContent.replace(/\s+/g, ' ').trim())?.[1] ?? 0)); return { by, strip }; }); };
  const seenAt = {};
  for (const t of [10, 100, 300, 520, 700, 900]) {
    const r = await ringJobs(t); seenAt[t] = r;
    log(`wait rings @t=${t}: every ring 1 to 6 shows at least one job (blips on each ring) and the step panel counts at least 1 for steps 1 to 6`, [1, 2, 3, 4, 5, 6].every((g) => (r.by[g] ?? []).length >= 1) && r.strip.slice(0, 6).every((n) => n >= 1), JSON.stringify({ by: Object.fromEntries(Object.entries(r.by).map(([k, v]) => [k, v.length])), strip: r.strip }));
  }
  const a = (await ringJobs(300)).by, c2 = (await ringJobs(324)).by;
  log('wait rings: the jobs move inward over time (the job on ring 1 at t=300 is on ring 2 at t=324)', (a[1] ?? []).some((id) => (c2[2] ?? []).includes(id)) && (a[2] ?? []).some((id) => (c2[3] ?? []).includes(id)), JSON.stringify({ a, c2 }));
  await open('radar', 1300, 300); await shot('look319-rings.png');

  // (d) a highlighted job always shows a dotted connection to its own repository
  await open('radar', 1300, 498);
  { const r = p.getByRole('button', { name: 'Reset' }); if (await r.count()) { await r.first().click(); await p.waitForTimeout(250); } }
  const probe = (jobNid) => p.evaluate((nid) => { const ls = [...document.querySelectorAll('.rdr-wires line[data-k="repo"]')]; const repos = [...document.querySelectorAll('.rdr-repo')].map((g) => { const r = g.querySelector('rect'); return { id: g.dataset.nid, x: +r.getAttribute('x') + 19, y: +r.getAttribute('y') + 19 }; }); const lit = [...document.querySelectorAll('.rdr-repo')].filter((g) => !g.closest('[data-dim="true"]') && g.getAttribute('data-dim') !== 'true').map((g) => g.dataset.nid); const cs = ls[0] ? getComputedStyle(ls[0]) : null; const muted = (() => { const d = document.createElement('i'); d.style.color = 'var(--ds-color-text-muted)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; })(); const near = (x, y) => repos.map((r) => ({ id: r.id, d: Math.hypot(r.x - x, r.y - y) })).sort((a, c) => a.d - c.d); return { n: ls.length, ends: ls.map((l) => ({ a: near(+l.getAttribute('x1'), +l.getAttribute('y1'))[0], b: near(+l.getAttribute('x2'), +l.getAttribute('y2'))[1] })), lit, dash: cs?.strokeDasharray, w: cs ? parseFloat(cs.strokeWidth) : null, stroke: cs?.stroke, muted, paths: document.querySelectorAll('.rdr-wires line[data-k="path"]').length }; }, jobNid);
  const waiting = await p.evaluate(() => [...document.querySelectorAll('.rdr-tok:not([data-docked]) .rdr-n')].map((e) => e.dataset.nid).filter((id) => { const t = document.querySelector(`.rdr-tok[data-jid="${id}"]`); return !t.hasAttribute('data-flight'); }));
  const gates = [];
  for (const id of waiting.slice(0, 40)) { const g = await p.evaluate((nid) => { const c0 = document.querySelector('.rdr-rings .rdr-gate > circle'); const t = document.querySelector(`.rdr-tok[data-jid="${nid}"]`); const r = Math.hypot(+t.style.getPropertyValue('--x') - +c0.getAttribute('cx'), +t.style.getPropertyValue('--y') - +c0.getAttribute('cy')); const radii = [...document.querySelectorAll('.rdr-rings .rdr-gate > circle')].map((c) => +c.getAttribute('r')); return radii.map((q, i) => [Math.abs(q - r), i + 1]).sort((a, c) => a[0] - c[0])[0][1]; }, id); gates.push([id, g]); }
  const picks = [1, 3, 6].map((g) => gates.find((x) => x[1] === g)).filter(Boolean);
  for (const [id, g] of picks) {
    await p.locator(`.rdr-n[data-nid="${id}"]`).first().hover({ force: true }); await p.waitForTimeout(250);
    const r = await probe(id);
    const ownRepo = r.lit[0];
    log(`dotted repository line: a waiting job at ring ${g} joins its own repository with one dotted, thin, muted line and no other repository`, r.n === 1 && r.ends.length === 1 && r.ends[0].a.d < 3 && r.ends[0].b.d > 25 && r.lit.length === 1 && r.dash && r.dash !== 'none' && r.w <= 2 && r.stroke === r.muted, JSON.stringify(r));
  }
  await shot('look319-repo-line-waiting.png');
  // a running job: hover its slot (the running job is drawn inside the slot); the line joins the repository to the slot, and the slot to its machine
  const slotNid = await p.evaluate(() => document.querySelector('.rdr-cell[data-held="true"]')?.dataset.nid);
  await p.mouse.move(5, 5);
  await p.locator(`.rdr-n[data-nid="${slotNid}"]`).first().hover({ force: true }); await p.waitForTimeout(250);
  const rr = await probe(slotNid);
  log('dotted repository line: a running job joins its own repository (dotted, thin, muted) and no other; its slot joins its machine', rr.n === 1 && rr.ends[0].a.d < 3 && rr.ends[0].b.d > 25 && rr.lit.length === 1 && rr.dash !== 'none' && rr.w <= 2 && rr.stroke === rr.muted && rr.paths === 1, JSON.stringify(rr));
  await shot('look319-repo-line-running.png');
  // selected (not hovered) keeps the same line
  await p.mouse.move(5, 5); await p.waitForTimeout(150);
  await p.locator(`.rdr-n[data-nid="${slotNid}"]`).first().click({ force: true }); await p.mouse.move(5, 5); await p.waitForTimeout(250);
  const sel = await probe(slotNid);
  log('dotted repository line: a selected job keeps it (no hover)', sel.n === 1 && sel.dash !== 'none', JSON.stringify(sel.n));
}


// 10. LOOK320: progress outward-in (7 steps: 6 rings + Starting at the runner wedge lip), RUNNING runner sub-wedges, DONE ring, pulse
{
  // the drawing's geometry, read from the page: the centre, each step ring, the band edges, and every runner cell (a wedge)
  const GEO = () => p.evaluate(() => {
    const rings = [...document.querySelectorAll('.rdr-rings .rdr-gate')].map((g) => ({ gate: +g.dataset.gate, r: +g.querySelector(':scope > circle').getAttribute('r'), bad: g.dataset.bad === 'true', open: g.dataset.open === 'true', hot: g.dataset.hot === 'true', stroke: getComputedStyle(g.querySelector(':scope > circle')).stroke, dash: getComputedStyle(g.querySelector(':scope > circle')).strokeDasharray }));
    const c0 = document.querySelector('.rdr-rings .rdr-gate > circle');
    const cx = +c0.getAttribute('cx'), cy = +c0.getAttribute('cy');
    const ang = (x, y) => ((Math.atan2(x - cx, cy - y) * 180) / Math.PI + 360) % 360;
    const cells = [...document.querySelectorAll('.rdr-cell')].map((e) => {
      const n = (e.querySelector('path').getAttribute('d').match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const [ax, ay, ro, , , , , bx, by, , , ri] = n;
      return { nid: e.dataset.nid, machine: e.closest('.rdr-machine')?.querySelector('.rdr-body')?.dataset.nid ?? null, held: e.dataset.held === 'true', starting: e.dataset.starting === 'true', hot: e.dataset.hot === 'true', from: ang(ax, ay), to: ang(bx, by), rIn: ri, rOut: ro };
    });
    return { cx, cy, rings, cells, runOut: +document.querySelector('.rdr-band-edge').getAttribute('r'), doneEdge: +document.querySelector('.rdr-done-edge').getAttribute('r') };
  });
  const angOf = (g, x, y) => ((Math.atan2(x - g.cx, g.cy - y) * 180) / Math.PI + 360) % 360;
  const within = (a, from, to) => { const span = (((to - from) % 360) + 360) % 360; const d = (((a - from) % 360) + 360) % 360; return d <= span + 1e-6; };
  const adiff = (a, c) => { const d = Math.abs((((a - c) % 360) + 360) % 360); return Math.min(d, 360 - d); };
  const inCell = (g, c, x, y) => { const r = Math.hypot(x - g.cx, y - g.cy); return r >= c.rIn - 0.5 && r <= c.rOut + 0.5 && within(angOf(g, x, y), c.from, c.to); };
  const cellCentre = (g, c) => { const span = (((c.to - c.from) % 360) + 360) % 360; const a = ((c.from + span / 2) * Math.PI) / 180; const r = (c.rIn + c.rOut) / 2; return { x: g.cx + r * Math.sin(a), y: g.cy - r * Math.cos(a) }; };
  const panel = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.rdr-gates li')].map((li) => { const b = li.querySelector('button[data-gate]') ?? li; const t = li.textContent.replace(/\s+/g, ' ').trim(); const m = /^(\d)\s*([A-Za-z ]+?)\S?\s*(\d+)/.exec(t); return [m?.[1], { name: m?.[2]?.trim(), n: Number(m?.[3]) }]; })));

  // (a) bands and rings: labels along the rings at rest, number + name + count = the step panel; no wedge gap; no ring 7
  await open('radar', 1300, 300);
  const g = await GEO(); const pn = await panel();
  const lab = await p.evaluate(() => ({
    rings: [...document.querySelectorAll('.rdr-ring-labels .rdr-gate')].map((e) => { const t = e.querySelector('.rdr-gate__label'); const tp = t?.querySelector('textPath'); const r = t?.getBoundingClientRect(); return { gate: +e.dataset.gate, n: t?.querySelector('.rdr-gate__n')?.textContent, name: t?.querySelector('.rdr-gate__name')?.textContent, count: t?.querySelector('.rdr-gate__count')?.textContent, onPath: !!tp, clear: tp?.dataset.clear, vis: r ? r.width > 10 && getComputedStyle(t).visibility !== 'hidden' && getComputedStyle(t).opacity !== '0' : false, box: r && { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } }; }),
    bands: [...document.querySelectorAll('.rdr-band')].map((e) => ({ band: e.dataset.band, text: e.textContent.replace(/\s+/g, ' ').trim(), onPath: !!e.querySelector('textPath'), clear: e.querySelector('textPath')?.dataset.clear })),
    nodes: [...document.querySelectorAll('.rdr-repo > rect, .rdr-tok, .rdr-body > rect')].map((e) => { const r = e.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom, id: e.dataset?.jid ?? e.parentElement?.dataset?.nid }; }),
  }));
  log('LOOK320 bands: WAITING, RUNNING and DONE are named with their count, written along their band edges (no wedge)', ['waiting', 'running', 'done'].every((k) => { const b = lab.bands.find((x) => x.band === k); return b && /^(Waiting|Running|Done) \d+$/i.test(b.text) && b.onPath; }), JSON.stringify(lab.bands));
  log('LOOK320 rings: exactly 6 step rings (steps 1 to 6), none for step 7, each run the full circle (no dash gap)', g.rings.length === 6 && g.rings.map((r) => r.gate).join() === '1,2,3,4,5,6' && g.rings.every((r) => r.dash === 'none'), JSON.stringify(g.rings.map((r) => [r.gate, r.dash])));
  log('LOOK320 rings: each ring shows its number, name and count at rest, along the ring, equal to the step panel', lab.rings.length === 6 && lab.rings.every((r) => r.onPath && r.vis && r.n === String(r.gate) && r.name === pn[r.gate]?.name && Number(r.count) === pn[r.gate]?.n), JSON.stringify({ lab: lab.rings.map((r) => [r.n, r.name, r.count]), pn }));
  const ov = (a, c) => Math.max(0, Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0)) * Math.max(0, Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0));
  const hitsN = lab.rings.flatMap((r) => lab.nodes.filter((n) => ov(r.box, n) > 4).map((n) => [r.gate, n.id]));
  log('LOOK320 rings: no ring label touches a node box (repository, job, machine)', lab.rings.every((r) => r.clear === 'true') && lab.bands.every((b) => b.clear === 'true') && hitsN.length === 0, JSON.stringify({ hitsN, clear: lab.rings.map((r) => r.clear), bands: lab.bands.map((b) => b.clear) }));
  // contrast of the ring words over their chip
  const con = await p.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d', { willReadFrequently: true });
    const rgb = (c) => { x.clearRect(0, 0, 1, 1); x.fillStyle = '#000'; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = ([r, gg, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
    const ratio = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((m, n) => n - m); return (h + 0.05) / (l + 0.05); };
    const chip = rgb(getComputedStyle(document.querySelector('.rdr-arcchip')).stroke);
    const fills = [...document.querySelectorAll('.rdr-ring-labels .rdr-gate__label, .rdr-ring-labels .rdr-gate__label tspan, .rdr-band, .rdr-band tspan')].map((e) => rgb(getComputedStyle(e).fill));
    return Math.min(...fills.map((f) => ratio(f, chip)));
  });
  log('LOOK320 rings: the ring and band words have contrast >= 4.5:1 over their chip', con >= 4.5, con.toFixed(2));

  // (a2) the sweep lights a job and its dotted line to its own repository, fading with its glow
  for (const t of [S + 20, S + 23]) {
    await open('radar', 1300, t);
    const sl = await p.evaluate(() => { const repos = Object.fromEntries([...document.querySelectorAll('.rdr-repo')].map((g) => { const r = g.querySelector('rect'); return [g.dataset.nid, [+r.getAttribute('x') + 19, +r.getAttribute('y') + 19]]; })); const lines = [...document.querySelectorAll('.rdr-sweep-links line')].map((l) => ({ job: l.dataset.job, repo: l.dataset.repo, a: [+l.getAttribute('x1'), +l.getAttribute('y1')], b: [+l.getAttribute('x2'), +l.getAttribute('y2')], op: +l.getAttribute('opacity'), dash: getComputedStyle(l).strokeDasharray })); const blips = [...document.querySelectorAll('.rdr-blip')].map((e) => ({ job: e.dataset.job, at: [+e.getAttribute('cx'), +e.getAttribute('cy')], level: (+e.dataset.bright - 0.12) / 0.88 })); return { repos, lines, blips }; });
    const bright = sl.blips.filter((x) => x.level > 0.5), dark = sl.blips.filter((x) => x.level < 0.01);
    const bad = bright.filter((x) => { const ls = sl.lines.filter((l) => l.job === x.job); if (ls.length !== 1) return true; const l = ls[0]; const rp = sl.repos[l.repo]; return !rp || Math.hypot(rp[0] - l.a[0], rp[1] - l.a[1]) > 1.5 || Math.hypot(x.at[0] - l.b[0], x.at[1] - l.b[1]) > 1.5 || Math.abs(l.op - x.level) > 0.03 || l.dash === 'none'; });
    log(`LOOK320 sweep links @t=${t}: every job in the bright part of the sweep has exactly one dotted line to its own repository, its opacity = its glow; jobs far behind the sweep have none`, bright.length >= 1 && bad.length === 0 && dark.length > 3 && dark.every((x) => !sl.lines.some((l) => l.job === x.job)) && sl.lines.every((l) => l.op <= 1), JSON.stringify({ bright: bright.map((x) => [x.job, +x.level.toFixed(2)]), lines: sl.lines.map((l) => [l.job, l.repo, l.op]), bad: bad.map((x) => x.job) }));
  }
  await open('radar', 1300, S + 20); await shot('look320-sweep-links.png');
  await sw('Sweep').click(); await p.waitForTimeout(250);
  log('LOOK320 sweep links: sweep off draws none', (await p.locator('.rdr-sweep-links line').count()) === 0);
  await p.emulateMedia({ reducedMotion: 'reduce' }); await open('radar', 1300, S + 20);
  log('LOOK320 sweep links: reduced motion draws none', (await p.locator('.rdr-sweep-links line').count()) === 0);
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  // (b) each waiting job on the ring of its step, with its reason mark; step 7 (Starting) at the outer lip of a runner wedge
  const toks = await p.evaluate(() => [...document.querySelectorAll('.rdr-tok:not([data-docked])')].filter((e) => !e.hasAttribute('data-flight')).map((e) => ({ id: e.dataset.jid, gate: +e.dataset.gate, mark: e.dataset.mark, x: +e.style.getPropertyValue('--x'), y: +e.style.getPropertyValue('--y'), glyph: e.querySelector('.rdr-tok__mark')?.textContent })));
  const off = toks.filter((t) => t.gate <= 6).filter((t) => { const r = g.rings.find((q) => q.gate === t.gate)?.r; return !r || Math.abs(Math.hypot(t.x - g.cx, t.y - g.cy) - r) > 1.5 || !t.mark || t.glyph !== t.mark; });
  log('LOOK320 waiting: every waiting job at steps 1 to 6 sits on the ring of its step, with the step\'s reason mark', toks.filter((t) => t.gate <= 6).length >= 6 && off.length === 0, JSON.stringify({ n: toks.length, off }));
  const st = toks.filter((t) => t.gate === 7);
  const lips = st.map((t) => ({ id: t.id, d: Math.hypot(t.x - g.cx, t.y - g.cy), cell: g.cells.find((c) => c.starting && within(angOf(g, t.x, t.y), c.from, c.to)) }));
  log('LOOK320 Starting: step 7 is named "Starting" in the panel and its count = the jobs drawn at a runner wedge\'s outer lip (on the RUNNING band edge, in a free cell marked starting)', pn[7]?.name === 'Starting' && pn[7].n === st.length && st.length >= 1 && lips.every((l) => Math.abs(l.d - g.runOut) < 1.5 && l.cell && !l.cell.held), JSON.stringify({ p7: pn[7], lips }));

  // (c) red where the owner is needed: ring 1 has a job, its ring keeps a red tint at rest (not the muted stroke of the others)
  const prob = await colour('--ds-color-problem');
  const r1 = g.rings.find((r) => r.gate === 1), r3 = g.rings.find((r) => r.gate === 3);
  const restW = await p.evaluate(() => [...document.querySelectorAll('.rdr-rings .rdr-gate > circle')].map((c) => parseFloat(getComputedStyle(c).strokeWidth)));
  const yel = await colour('--ds-color-needs-you'), prim0 = await colour('--ds-color-primary');
  log('LOOK320 rest: the rings are thin and muted (one muted stroke, not yellow, red or primary; width <= 1.5), except a ring whose jobs need you keeps a faint red tint', r1.bad && !g.rings.filter((r) => r.gate !== 1).some((r) => r.bad) && new Set(g.rings.filter((r) => r.gate !== 1).map((r) => r.stroke)).size === 1 && ![yel, prob, prim0].includes(r3.stroke) && r1.stroke !== r3.stroke && r1.stroke !== prob && restW.every((w) => w <= 1.5), JSON.stringify({ r1: r1.stroke, r3: r3.stroke, restW }));
  const restStroke = r3.stroke;
  const stuck = await p.evaluate(() => [...document.querySelectorAll('.rdr-tok[data-gate="1"]')].map((e) => ({ stuck: e.dataset.stuck, ring: !!e.querySelector('.rdr-tok__stuck') })));
  log('LOOK320 stuck: a job at a step that needs you is marked stuck (its own red ring)', stuck.length > 0 && stuck.every((s) => s.stuck === 'true' && s.ring), JSON.stringify(stuck));

  // (d) the pulse: a soft wave from the centre out; brightest ring moves outward between two times; off with its switch
  const pulse = async (t) => { await open('radar', 1300, t); return p.evaluate(() => [...document.querySelectorAll('.rdr-pulse circle')].map((c) => ({ gate: +c.dataset.gate, r: +c.getAttribute('r'), op: +c.getAttribute('opacity'), tone: c.dataset.tone, stroke: getComputedStyle(c).stroke }))); };
  const pa = await pulse(302.5), pb = await pulse(303);
  const top = (xs) => xs.reduce((m, x) => (x.op > m.op ? x : m));
  const ta = top(pa), tb = top(pb);
  log('LOOK320 pulse: at a sampled time the ring at the wave front is brighter than the others (others < 0.75 of it)', ta.op > 0.5 && pa.filter((x) => x !== ta).every((x) => x.op < ta.op) && pa.filter((x) => Math.abs(x.r - ta.r) > 30).every((x) => x.op < ta.op * 0.75), JSON.stringify(pa.map((x) => [x.gate, x.op])));
  log('LOOK320 pulse: the brightest ring moves outward between t=302.5 and t=303 (larger radius)', tb.r > ta.r, JSON.stringify({ a: [ta.gate, ta.r], b: [tb.gate, tb.r] }));
  log('LOOK320 pulse: each ring brightens in its severity colour (red where the owner is needed, yellow where jobs wait)', pb.find((x) => x.gate === 1)?.tone === 'problem' && pb.find((x) => x.gate === 1)?.stroke === prob && pb.filter((x) => x.gate > 1).every((x) => x.tone === 'needs-you' && x.stroke === pb.find((y) => y.gate === 3).stroke) && pb.find((x) => x.gate === 3).stroke === (await colour('--ds-color-needs-you')), JSON.stringify(pb.map((x) => [x.gate, x.tone, x.stroke])));
  const pz = await pulse(302.5);
  log('LOOK320 pulse: frozen clock (pause=1) draws the same wave at the same t', JSON.stringify(pz) === JSON.stringify(pa));
  await sw('Pulse').click(); await p.waitForTimeout(250);
  log('LOOK320 pulse off: no wave (.rdr-pulse gone), the rings stay muted', (await p.locator('.rdr-pulse').count()) === 0 && (await sw('Pulse').getAttribute('aria-pressed')) === 'false');
  await sw('Pulse').click(); await p.waitForTimeout(250);
  await open('radar', 1300, 302.6); await shot('look320-pulse.png');

  // (e) hover: a step box lights its ring and jobs; a ring lights its box; box 7 lights the wedge lips holding starting jobs
  await open('radar', 1300, 300);
  await p.locator('.rdr-gates button[data-gate="3"]').first().hover(); await p.waitForTimeout(200);
  const h1 = await p.evaluate(() => ({ ring: document.querySelector('.rdr-rings .rdr-gate[data-gate="3"]')?.dataset.hot, label: document.querySelector('.rdr-ring-labels .rdr-gate[data-gate="3"]')?.dataset.hot, toks: [...document.querySelectorAll('.rdr-tok[data-gate="3"]')].map((e) => e.dataset.hot), others: document.querySelectorAll('.rdr-tok[data-hot="true"]:not([data-gate="3"])').length }));
  log('LOOK320 hover box 3: its ring, its label and its jobs light, nothing else', h1.ring === 'true' && h1.label === 'true' && h1.toks.length > 0 && h1.toks.every((x) => x === 'true') && h1.others === 0, JSON.stringify(h1));
  await p.mouse.move(5, 5);
  const hit = await p.evaluate(() => { const c = document.querySelector('.rdr-gate-hits .rdr-gate__hit[data-gate="5"]'); const r = +c.getAttribute('r'); const s = c.closest('svg').getScreenCTM(); const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy'); const pt = (a) => ({ x: s.a * (cx + r * Math.sin(a)) + s.e, y: s.d * (cy - r * Math.cos(a)) + s.f }); for (let k = 0; k < 72; k++) { const q = pt((k * 5 * Math.PI) / 180 + 0.7); const el = document.elementFromPoint(q.x, q.y); if (el === c) return q; } return null; });
  if (hit) { await p.mouse.move(hit.x, hit.y); await p.waitForTimeout(200); }
  const h2 = await p.evaluate(() => ({ box: document.querySelector('.rdr-gates button[data-gate="5"]')?.dataset.hot, ring: document.querySelector('.rdr-rings .rdr-gate[data-gate="5"]')?.dataset.hot }));
  log('LOOK320 hover ring 5: its step box in the panel lights too', !!hit && h2.box === 'true' && h2.ring === 'true', JSON.stringify({ hit, h2 }));
  await p.mouse.move(5, 5);
  await p.locator('.rdr-gates button[data-gate="7"]').first().hover(); await p.waitForTimeout(200);
  const h7 = await GEO();
  log('LOOK320 hover box 7: the runner wedges holding a starting job light, no other wedge', h7.cells.some((c) => c.hot) && h7.cells.every((c) => c.hot === c.starting), JSON.stringify(h7.cells.filter((c) => c.hot || c.starting).map((c) => [c.nid, c.hot, c.starting])));
  await p.mouse.move(5, 5);

  // (f) runners: one sub-wedge per runner of each machine
  const per = await p.evaluate(() => [...document.querySelectorAll('.rdr-mslice')].map((e) => ({ m: e.dataset.mid, slots: +e.dataset.slots, cells: document.querySelectorAll(`.rdr-machine .rdr-cell[data-nid^="slot:${e.dataset.mid.replace(/^machine:/, '')}:"]`).length })));
  log('LOOK320 runners: each machine\'s slice holds one sub-wedge per runner slot', per.length === 5 && per.every((x) => x.slots >= 1 && x.cells === x.slots), JSON.stringify(per));

  // (g) a running job is centred in its runner wedge (within 2 px of the wedge's angular and radial centre), its box inside it
  const centring = async () => { const gg = await GEO(); const run = await p.evaluate(() => [...document.querySelectorAll('.rdr-tok[data-docked="true"]')].map((e) => { const id = e.dataset.jid; const bl = document.querySelector(`.rdr-blip[data-job="${id}"]`); const arc = document.querySelector(`.rdr-arc[data-job="${id}"] circle`); const rect = e.querySelector('rect'); return { id, x: +e.style.getPropertyValue('--x'), y: +e.style.getPropertyValue('--y'), bx: bl ? +bl.getAttribute('cx') : null, by: bl ? +bl.getAttribute('cy') : null, br: bl ? +bl.getAttribute('r') : 0, ar: arc ? +arc.getAttribute('r') : 0, half: rect ? +rect.getAttribute('width') / 2 : 0 }; })); const bad = []; for (const j of run) { const c = gg.cells.find((q) => q.held && inCell(gg, q, j.x, j.y)); if (!c) { bad.push([j.id, 'no cell']); continue; } const m = cellCentre(gg, c); const bx = j.bx ?? j.x, by = j.by ?? j.y; const dC = Math.hypot(bx - m.x, by - m.y); const R = Math.max(j.br, j.ar); const pts = [[-j.half, -j.half], [j.half, -j.half], [j.half, j.half], [-j.half, j.half], ...Array.from({ length: 16 }, (_, k) => [R * Math.cos((k * Math.PI) / 8), R * Math.sin((k * Math.PI) / 8)])]; const out = pts.filter(([dx, dy]) => !inCell(gg, c, bx + dx, by + dy)).length; if (dC > 2 || out > 0) bad.push([j.id, +dC.toFixed(2), out]); } return { n: run.length, bad }; };
  for (const l of ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet']) {
    await open(l, 1300, 600); const c = await centring();
    log(`LOOK320 ${l}@1300: every running job's blip is within 2 px of its runner wedge centre and its box and rings stay inside the wedge`, c.n >= 5 && c.bad.length === 0, JSON.stringify(c));
  }
  await open('current', 393, 600); { const c = await centring(); log('LOOK320 current@393: every running job is centred in its runner wedge, box inside', c.n >= 5 && c.bad.length === 0, JSON.stringify(c)); }

  // (h) the pick: the job swings from its waiting place (its repository's side) to its runner wedge, with a trail, and ends in the wedge
  const sp = [];
  for (const t of [S + 1, S + 3, S + 8]) { await open('radar', 1300, t); const gg = await GEO(); const f = await snap(`.rdr-fly[data-job="${J}"]`); const k = await tok(J); const pts = await p.evaluate((id) => [...document.querySelectorAll(`.rdr-trail[data-job="${id}"] .rdr-trail__pt`)].map((e) => [+e.getAttribute('cx'), +e.getAttribute('cy')]), J); sp.push({ t, gg, f: f && tr(f.tr), k, pts }); }
  const gEnd = sp[2].gg, endTok = sp[2].k; const endCell = gEnd.cells.find((c) => c.held && inCell(gEnd, c, endTok.x, endTok.y));
  const slotA = endCell ? angOf(gEnd, cellCentre(gEnd, endCell).x, cellCentre(gEnd, endCell).y) : null;
  await p.locator(`.rdr-n[data-nid="${endCell?.nid}"]`).first().hover({ force: true }); await p.waitForTimeout(200);
  const repoA = await p.evaluate(() => { const g = [...document.querySelectorAll('.rdr-repo')].find((e) => !e.closest('[data-dim="true"]') && e.getAttribute('data-dim') !== 'true' && e.getAttribute('data-lit') !== null) ?? [...document.querySelectorAll('.rdr-repo')].find((e) => e.getAttribute('data-dim') !== 'true'); const r = g.querySelector('rect'); return { x: +r.getAttribute('x') + 19, y: +r.getAttribute('y') + 19, id: g.dataset.nid }; });
  await p.mouse.move(5, 5);
  const rA = angOf(gEnd, repoA.x, repoA.y);
  const a1 = sp[0].f ? angOf(gEnd, sp[0].f.x, sp[0].f.y) : null, a3 = sp[1].f ? angOf(gEnd, sp[1].f.x, sp[1].f.y) : null;
  log('LOOK320 pick: the job ends docked inside a runner wedge of its machine (at the wedge centre)', !!endCell && endTok.docked && Math.hypot(endTok.x - cellCentre(gEnd, endCell).x, endTok.y - cellCentre(gEnd, endCell).y) < 2, JSON.stringify({ endTok, endCell }));
  log('LOOK320 pick: its flight angle swings from the repository side toward the runner (t+1 nearer the repository than the runner is; t+3 nearer the runner than t+1)', a1 !== null && a3 !== null && adiff(a1, slotA) < adiff(rA, slotA) + 1 && adiff(a3, slotA) < adiff(a1, slotA) && adiff(a1, rA) < adiff(slotA, rA), JSON.stringify({ rA, a1, a3, slotA, repo: repoA.id }));
  log('LOOK320 pick: the trail swings too (its first ghost point is further round from the runner than its last)', sp[1].pts.length >= 2 && adiff(angOf(gEnd, ...sp[1].pts[0]), slotA) > adiff(angOf(gEnd, ...sp[1].pts[sp[1].pts.length - 1]), slotA), JSON.stringify(sp[1].pts.map(([x, y]) => Math.round(angOf(gEnd, x, y)))));
  for (const [t, name] of [[S + 1, 'look320-swing-1.png'], [S + 3, 'look320-swing-2.png']]) { await open('radar', 1300, t); await shot(name); }

  // (i) DONE: a labelled ring round crsp; each finished job a named mark in its machine's slice, shaped by result; fades with time
  const done = async (t) => { await open('radar', 1300, t); return p.evaluate(() => { const c0 = document.querySelector('.rdr-rings .rdr-gate > circle'); const cx = +c0.getAttribute('cx'), cy = +c0.getAttribute('cy'); const ang = (x, y) => ((Math.atan2(x - cx, cy - y) * 180) / Math.PI + 360) % 360; const sl = Object.fromEntries([...document.querySelectorAll('.rdr-mslice')].map((e) => { const n = e.getAttribute('d').match(/-?\d+(\.\d+)?/g).map(Number); return [e.dataset.mid, { from: ang(n[0], n[1]), to: ang(n[7], n[8]) }]; })); const list = document.querySelector('.rdr-done-ring'); return { list: list?.getAttribute('role'), listName: list?.getAttribute('aria-label'), legend: document.querySelector('.rdr-legend')?.textContent.replace(/\s+/g, ' ').trim(), edge: +document.querySelector('.rdr-done-edge').getAttribute('r'), marks: [...document.querySelectorAll('.rdr-done')].map((e) => { const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(e.getAttribute('transform')); const x = +m[1], y = +m[2]; const mk = e.querySelector('.rdr-done__mark'); return { flight: e.dataset.flight === 'true', shapeKind: e.dataset.shape, job: e.dataset.job, machine: e.dataset.machine, result: e.dataset.result, role: e.getAttribute('role'), name: e.getAttribute('aria-label'), title: e.querySelector('title')?.textContent, shape: mk?.tagName, fill: getComputedStyle(mk).fill, stroke: getComputedStyle(mk).stroke, op: +e.getAttribute('opacity'), d: Math.hypot(x - cx, y - cy), a: ang(x, y), slice: sl[e.dataset.machine] }; }) }; }); };
  const d0 = await done(600);
  log('LOOK320 done: the DONE ring has its label with count, a legend line under the map, and is a named list', /^Done \d+$/i.test(lab.bands.find((b) => b.band === 'done')?.text ?? '') && d0.list === 'list' && /finished/.test(d0.listName ?? '') && /Done ring/.test(d0.legend ?? '') && /passed/.test(d0.legend) && /failed/.test(d0.legend) && /cancelled/.test(d0.legend), JSON.stringify({ listName: d0.listName, legend: d0.legend }));
  log('LOOK320 done: each mark is a list item with an accessible name and a tooltip (job, result, ended when, machine)', d0.marks.length >= 3 && d0.marks.every((m) => m.role === 'listitem' && m.name && m.title === m.name && / ended .*(ago|just now) on /.test(m.name) && /: (passed|failed|timed out|cancelled|skipped), /.test(m.name)), JSON.stringify(d0.marks.slice(0, 3).map((m) => m.name)));
  log('LOOK320 done: result shown by shape, not colour alone (passed = filled square, failed or timed out = cross, cancelled or skipped = open square)', d0.marks.every((m) => (['failure', 'timed_out'].includes(m.result) ? m.shape === 'path' && m.fill === 'none' && m.stroke !== 'none' : m.result === 'success' ? m.shape === 'rect' && m.fill !== 'none' && m.fill !== 'rgb(0, 0, 0)' : m.shape === 'rect' && m.fill === 'none' && m.stroke !== 'none')) && d0.marks.some((m) => m.result === 'failure') && d0.marks.some((m) => m.result === 'success'), JSON.stringify(d0.marks.map((m) => [m.result, m.shape, m.fill, m.stroke])));
  log('LOOK320 done: every mark that has landed sits inside the DONE ring (inside its edge) and inside the slice of the machine it ran on', d0.marks.filter((m) => !m.flight).length >= 3 && d0.marks.filter((m) => !m.flight).every((m) => m.d < d0.edge && m.slice && within(m.a, m.slice.from, m.slice.to)), JSON.stringify(d0.marks.filter((m) => !m.flight && !(m.d < d0.edge && m.slice && within(m.a, m.slice.from, m.slice.to))).map((m) => [m.job, Math.round(m.d), Math.round(m.a), m.slice])));
  const d1 = await done(660);
  const both = d0.marks.filter((m) => m.result === 'success').map((m) => [m, d1.marks.find((x) => x.job === m.job)]).filter(([, b]) => b);
  log('LOOK320 done: a passed mark fades over its minutes (fainter 60 s later)', both.length > 0 && both.every(([a, b]) => b.op < a.op), JSON.stringify(both.map(([a, b]) => [a.job, a.op, b.op])));
  const d2 = await done(900);
  log('LOOK320 done: a failed mark stays longer than a passed one (failed marks older than 3 min are still shown; no passed mark is)', d2.marks.some((m) => m.result === 'failure' && /ended ([3-9]|1\d) min ago/.test(m.name)) && !d2.marks.some((m) => m.result === 'success' && /ended ([3-9]|1\d) min ago/.test(m.name)), JSON.stringify(d2.marks.map((m) => [m.result, m.name.replace(/^.*ended /, '')])));
  await open('radar', 1300, 600); await shot('look320-done.png');
  await open('radar', 1300, 300); await shot('look320-map.png');
  await p.setViewportSize({ width: 1300, height: 1400 }); { const bb = await p.locator('.rdr-stage').boundingBox(); const gg = await GEO(); const c = gg.cells.find((q) => q.machine === 'machine:gameroompc') ?? gg.cells[0]; const m = cellCentre(gg, c); await p.screenshot({ path: OUT + 'look320-runners.png', clip: { x: bb.x + m.x - 220, y: bb.y + m.y - 150, width: 440, height: 300 } }); }

  // (j) the advance flash: live, a job that moves to the next ring flashes once when the sweep next passes it
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto(`${BASE}/pool/radar?layout=radar&t=316`); await p.waitForSelector('.rdr-tok', { timeout: 30000 });
  await p.evaluate(() => { window.__fl = []; const t0 = performance.now(); const tick = () => { window.__fl.push({ t: performance.now() - t0, on: [...document.querySelectorAll('.rdr-advance')].map((e) => `${e.dataset.job}@${e.dataset.gate}`) }); if (performance.now() - t0 < 26000) setTimeout(tick, 100); else window.__flDone = true; }; tick(); });
  await p.waitForFunction(() => window.__flDone === true, null, { timeout: 40000, polling: 500 });
  const fl = await p.evaluate(() => window.__fl);
  const runs = {}; let prev = new Set();
  for (const s of fl) { const now = new Set(s.on); for (const k of now) if (!prev.has(k)) runs[k] = (runs[k] ?? 0) + 1; prev = now; }
  log('LOOK320 flash: live, a job that moved to a new ring flashes, and each (job, ring) flashes exactly once', Object.keys(runs).length >= 1 && Object.values(runs).every((n) => n === 1), JSON.stringify(runs));

  // (k) reduced motion: no pulse and no flash; rings keep a soft static tint; the dashed Starting mark does not turn
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await open('radar', 1300, 302.5);
  const rm = await p.evaluate(() => ({ pulse: document.querySelectorAll('.rdr-pulse').length, flash: [...document.querySelectorAll('.rdr-advance')].filter((e) => getComputedStyle(e).display !== 'none').length, rings: [...document.querySelectorAll('.rdr-rings .rdr-gate')].map((g) => getComputedStyle(g.querySelector(':scope > circle')).stroke), rim: getComputedStyle(document.querySelector('.rdr-rim')).stroke, startAnim: [...document.querySelectorAll('.rdr-tok[data-gate="7"] rect')].map((e) => getComputedStyle(e).animationName) }));
  log('LOOK320 reduced motion: no pulse, no flash; every ring with jobs keeps a soft tint (not the muted rim stroke); the Starting mark is still', rm.pulse === 0 && rm.flash === 0 && rm.rings.every((s) => s !== restStroke) && rm.startAnim.every((a) => a === 'none'), JSON.stringify(rm));
  await shot('look320-reduced-motion.png');
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  // (l) the Radar opens with nothing picked: no selected node, no detail pane, no lit route (ten layouts at 1300, current at 393)
  for (const [l, w] of [['current', 1300], ['radar', 1300], ['pixel', 1300], ['neon', 1300], ['phosphor', 1300], ['prompt', 1300], ['bulletin', 1300], ['gates', 1300], ['mission', 1300], ['sheet', 1300], ['current', 393]]) {
    await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}/pool/radar?layout=${l}&t=300&pause=1`); await p.waitForSelector('.rdr-tok', { timeout: 30000 }); await p.waitForTimeout(300);
    const s0 = await p.evaluate(() => ({ sel: document.querySelectorAll('.rdr-n[aria-pressed="true"], .rdr-n[aria-selected="true"], .rdr-n[data-sel="true"]').length, pane: document.querySelectorAll('.rdr-ws__card').length, route: document.querySelectorAll('.rdr-wires line').length, callout: document.querySelectorAll('.rdr-callout').length }));
    log(`LOOK320 ${l}@${w} opens with nothing picked: no selected node, no detail pane, no lit route`, s0.sel === 0 && s0.pane === 0 && s0.route === 0 && s0.callout === 0, JSON.stringify(s0));
  }
  // full screen keeps it
  await p.setViewportSize({ width: 1300, height: 900 }); await p.goto(`${BASE}/pool/radar?layout=radar&t=300&pause=1`); await p.waitForSelector('.rdr-tok', { timeout: 30000 });
  const fs = p.getByRole('button', { name: /^Full screen/ }); if (await fs.count()) { await fs.first().click(); await p.waitForTimeout(400); }
  const sf = await p.evaluate(() => ({ pane: document.querySelectorAll('.rdr-ws__card').length, route: document.querySelectorAll('.rdr-wires line').length, rings: document.querySelectorAll('.rdr-rings .rdr-gate').length, labels: document.querySelectorAll('.rdr-ring-labels textPath').length }));
  log('LOOK320 full screen: nothing picked, the six rings and their words are drawn', (await p.getByRole('button', { name: /^Exit full screen/ }).count()) > 0 && sf.pane === 0 && sf.route === 0 && sf.rings === 6 && sf.labels === 6, JSON.stringify(sf));
  await p.locator('.rdr-stage').screenshot({ path: OUT + 'look320-full.png' });
}


// 8. every layout at 1300 and 393
for (const l of ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet']) {
  await open(l, 1300, S + 2);
  const r = await p.evaluate(() => ({ motion: !!document.querySelector('.rdr-motion'), fly: document.querySelectorAll('.rdr-fly').length, arcs: document.querySelectorAll('.rdr-arc').length, sweep: !!document.querySelector('.rdr-sweep'), sw: [...document.querySelectorAll('button')].filter((e) => /^(Trails|Progress rings|Sweep|Pulse)\b/.test(e.textContent.trim())).length, over: document.documentElement.scrollWidth - innerWidth }));
  log(`${l}@1300: the Radar draws its motion, the four switches are there, no sideways scroll`, r.motion && r.arcs > 0 && r.sweep && r.sw === 4 && r.over <= 0, JSON.stringify(r));
  if (['radar', 'current', 'pixel'].includes(l)) await p.screenshot({ path: OUT + `look319-${l}-1300.png`, clip: { x: 0, y: 330, width: 1300, height: 570 } });
}
{
  await open('current', 393, S + 2);
  let n = await p.getByRole('button', { name: /^(Trails|Progress rings|Sweep|Pulse)/ }).count();
  if (n < 4) { const f = p.getByRole('button', { name: /^Filters/ }).first(); if (await f.count()) { await f.click(); await p.waitForTimeout(300); n = await p.getByRole('button', { name: /^(Trails|Progress rings|Sweep|Pulse)/ }).count(); } }
  const r = await p.evaluate(() => ({ motion: !!document.querySelector('.rdr-motion'), arcs: document.querySelectorAll('.rdr-arc').length, over: document.documentElement.scrollWidth - innerWidth }));
  log('current@393: the Radar draws its motion, the four switches are reachable, no sideways scroll', r.motion && r.arcs > 0 && n === 4 && r.over <= 0, JSON.stringify({ ...r, switches: n }));
  await p.screenshot({ path: OUT + 'look319-current-393.png' });
}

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
// 9b. the tooltip words for the four cases come from one place
{
  await open('radar', 1300, S + 2);
  const titles = await p.evaluate(() => [...document.querySelectorAll('.rdr-load > title')].map((e) => e.textContent));
  log('LOOK321 tooltips present for every machine and none says "undefined" or "NaN"', titles.length > 0 && titles.every((t) => t && !/undefined|NaN/.test(t)), JSON.stringify(titles));
}

// 10. LOOK321: the pulse brightens only rings that hold a job; an empty ring keeps its time slot
{
  const X = '&repo=luis-mc%2Fmoobable'; // only moobable's jobs: rings 3 and 6 hold a job, 1, 2, 4 and 5 are empty
  await open('radar', 1300, S + 2, X);
  const open_ = await p.evaluate(() => [...document.querySelectorAll('.rdr-rings .rdr-gate')].map((g) => ({ g: Number(g.dataset.gate), open: g.dataset.open === 'true' })));
  const empty = open_.filter((x) => !x.open).map((x) => x.g), full = open_.filter((x) => x.open).map((x) => x.g);
  log('LOOK321 pulse: the sample has both empty and non-empty rings', empty.length > 0 && full.length > 0, JSON.stringify(open_));
  const count = await p.locator('.rdr-pulse circle').count();
  log('LOOK321 pulse: one pulse circle per ring, six rings (every ring keeps its slot)', count === 6, String(count));
  const op = (g) => p.evaluate((x) => Number(document.querySelector(`.rdr-pulse circle[data-gate="${x}"]`)?.getAttribute('opacity') ?? -1), g);
  const seen = {};
  for (const dt of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]) {
    await p.goto(`${BASE}/pool/radar?layout=radar&t=${S + 2 + dt}&pause=1${X}`); await p.waitForSelector('.rdr-pulse', { timeout: 15000, state: 'attached' }).catch(() => {});
    for (const g of [...empty, ...full]) (seen[g] ??= []).push(await op(g));
  }
  log('LOOK321 pulse: an empty ring stays muted (pulse opacity 0) at every phase sampled', empty.every((g) => seen[g].every((v) => v === 0)), JSON.stringify(Object.fromEntries(empty.map((g) => [g, seen[g]]))));
  log('LOOK321 pulse: a ring with a job brightens (above 0.5) at some phase and is muted at another', full.every((g) => Math.max(...seen[g]) > 0.5 && Math.min(...seen[g]) < 0.2), JSON.stringify(Object.fromEntries(full.map((g) => [g, seen[g]]))));
  log('LOOK321 pulse: the cycle length is unchanged: a full ring has the same level one period (4 s) later', full.every((g) => Math.abs(seen[g][0] - seen[g][8]) < 0.01), JSON.stringify(full.map((g) => [seen[g][0], seen[g][8]])));
  // the phase of a ring does not depend on which rings are empty: compare with the unfiltered page where every ring holds a job
  const all = {};
  for (const dt of [0, 1, 2, 3]) { await p.goto(`${BASE}/pool/radar?layout=radar&t=${S + 2 + dt}&pause=1`); await p.waitForSelector('.rdr-pulse', { timeout: 15000, state: 'attached' }).catch(() => {}); for (const g of full) (all[g] ??= []).push(await op(g)); }
  log('LOOK321 pulse: a ring lights at the same phase whether or not the other rings are empty', full.every((g) => [0, 1, 2, 3].every((i) => Math.abs(all[g][i] - seen[g][i * 2]) < 0.01)), JSON.stringify({ all, full }));
  // reduced motion: only rings with jobs are tinted
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(`${BASE}/pool/radar?layout=radar&t=${S + 2}&pause=1${X}`); await p.waitForSelector('.rdr-svg'); await p.waitForTimeout(300);
  const tint = await p.evaluate(() => [...document.querySelectorAll('.rdr-rings .rdr-gate')].map((g) => ({ g: Number(g.dataset.gate), open: g.dataset.open === 'true', bad: g.dataset.bad === 'true', w: getComputedStyle(g.querySelector('circle')).strokeWidth, st: getComputedStyle(g.querySelector('circle')).stroke })));
  const base = tint.find((x) => !x.open);
  log('LOOK321 reduced motion: no pulse is drawn; an empty ring keeps the muted stroke; a ring with jobs is tinted; the red tint only on a ring with a job that needs you', (await p.locator('.rdr-pulse circle').count()) === 0 && tint.filter((x) => !x.open).every((x) => x.st === base.st && x.w === base.w) && tint.filter((x) => x.open).every((x) => x.st !== base.st) && tint.every((x) => !x.bad || x.open), JSON.stringify(tint));
  await p.emulateMedia({ reducedMotion: 'no-preference' });
}
{
  const src = (await import('node:fs')).readFileSync('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/src/themes-css/snap/ui/layouts/radar/OrbitMotion.tsx', 'utf8');
  const mf = (await import('node:fs')).readFileSync('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/src/themes-css/snap/ui/layouts/radar/motionFacts.ts', 'utf8');
  log('LOOK321 pulse: an empty ring is skipped only in its level; the level still comes from the ring radius, so ring i lights at the same phase and the cycle (period, front 0..rim) is unchanged', /n === 0 \? 0 : pulseLevel\(now, GATE_R\[gid\], period, RIM_R\)/.test(src) && mf.replace(/\s+/g, ' ').includes('((now / period) % 1) + 1) % 1) * rim'));
}

// 11. LOOK321: one frame border only: no box inside the Radar's view frame that wraps the map has a border of its own
for (const l of ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet']) {
  await open(l, 1300, S + 2);
  const r = await p.evaluate(() => {
    const svg = document.querySelector('.rdr-svg'); const bad = []; let frame = null;
    for (let e = svg.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e); const w = ['Top', 'Right', 'Bottom', 'Left'].map((s) => parseFloat(cs['border' + s + 'Width']) * (cs['border' + s + 'Style'] === 'none' ? 0 : 1));
      if (Math.max(...w) > 0) { if (e.classList.contains('ds-pane') || e.classList.contains('ds-view-frame') || e.matches('[class*="view-frame"], [class*="ViewFrame"]')) frame = e.className; else bad.push(e.className + ':' + w.join('/')); }
    }
    return { bad, frame, stage: getComputedStyle(document.querySelector('.rdr-stage')).borderTopWidth };
  });
  log(`LOOK321 ${l}@1300: the Radar's own stage has no border (one frame border only)`, r.stage === '0px', JSON.stringify(r));
  // every ancestor box of the map with a border counts: at most one (the shared frame)
  const n = await p.evaluate(() => { let c = 0; for (let e = document.querySelector('.rdr-svg').parentElement; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none' && !/rgba\(0, 0, 0, 0\)/.test(cs['border' + s + 'Color']))) c++; if (e.classList.contains('ds-pane')) break; } return c; });
  log(`LOOK321 ${l}@1300: at most one bordered box encloses the map`, n <= 1, String(n));
}
log('no page errors', errs.length === 0, errs.join(' | '));
await b.close();
