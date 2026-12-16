// LOOK415 (D792, D793): the Motion setting (On default, Off, Follow system) and the Terminal lit tab padding.
// Chrome is emulated as "reduce motion" the way the owner's is; every page is reached by clicks from home.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 300000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const W = (p, n = 800) => p.waitForTimeout(n);
const open = async (width, layout, extra = '') => {
  const ctx = await b.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(`http://127.0.0.1:5291/?layout=${layout}&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset${extra}`, { waitUntil: 'networkidle' });
  await W(p, 1000);
  return p;
};
const sys = (p) => p.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
const goRadar = async (p) => {
  await p.getByRole('link', { name: /Pool/ }).first().click(); await W(p);
  await p.getByRole('tab', { name: 'Radar', exact: true }).click(); await W(p, 1200);
};
const svgMoves = async (p) => {
  const snap = () => p.evaluate(() => { const s = [...document.querySelectorAll('main svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; return s ? s.innerHTML : ''; });
  const a = await snap(); await W(p, 1500); const c = await snap();
  return a !== '' && a !== c;
};
const svgChanges = async (p) => {
  let prev = null, n = 0;
  for (let i = 0; i < 9; i++) {
    const c = await p.evaluate(() => { const s = [...document.querySelectorAll('main svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; return s ? s.innerHTML : ''; });
    if (prev !== null && c !== prev) n++;
    prev = c; await W(p, 150);
  }
  return n;
};
const goDisplay = async (p) => {
  await p.getByRole('link', { name: /Settings/ }).first().click(); await W(p);
  await p.getByRole('tab', { name: /^You/ }).click(); await W(p, 600);
  await p.getByText(/^Change/).first().click(); await W(p, 900);
  await p.getByRole('tab', { name: 'Display', exact: true }).click(); await W(p);
};
const motionPick = async (p, name) => {
  await goDisplay(p);
  await p.getByRole('group', { name: 'Motion' }).getByText(name, { exact: true }).click().catch(async () => { await p.getByRole('radio', { name }).first().click(); });
  await W(p, 500);
};

// D793, 1300 px
{
  const p = await open(1300, 'radar');
  ok(await sys(p), 'the browser is emulated as reduce motion');
  ok(await p.evaluate(() => document.documentElement.getAttribute('data-motion')) === 'on', 'default Motion is On: root data-motion="on" although the system says reduce');
  await goRadar(p);
  ok(await svgMoves(p), 'On (default): an SVG attribute of the Radar changes within 1.5 s');
  { const n = await svgChanges(p); ok(n >= 4, `On: it keeps moving (${n} changes in 1.2 s)`); }
  ok(await p.locator('[data-motion-off]').count() === 0, 'On: no "Motion is off" line');
  await p.screenshot({ path: 'look415-radar-on.png' });
  // Off
  await motionPick(p, 'Off');
  ok(await p.evaluate(() => document.documentElement.getAttribute('data-motion')) === 'off', 'Off: root data-motion="off"');
  await p.getByRole('link', { name: /Pool/ }).first().click(); await W(p);
  await p.getByRole('tab', { name: 'Radar', exact: true }).click(); await W(p, 1200);
  { const n = await svgChanges(p); ok(n <= 1, `Off: nothing moves (${n} changes in 1.2 s; the once-a-second clock tick may be 1)`); }
  const line = await p.locator('[data-motion-off]').innerText().catch(() => '');
  ok(/Motion is off \(Settings > You\)\s*·\s*Turn on/.test(line), 'Off: the line reads "' + line.replace(/\s+/g, ' ') + '"');
  const pressed = await p.locator('[aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.innerText.trim()).filter((t) => /Trails|Progress|Sweep|Pulse/.test(t)));
  ok(pressed.length === 0, 'Off: Trails, Progress rings, Sweep, Pulse are not ticked (' + pressed.join(',') + ')');
  await p.screenshot({ path: 'look415-radar-off.png' });
  await p.getByRole('button', { name: 'Turn on' }).click(); await W(p, 800);
  ok(await svgMoves(p), 'Turn on: the Radar moves again');
  ok(await p.locator('[data-motion-off]').count() === 0, 'Turn on: the line is gone');
  // Follow system: system says reduce, so still
  await motionPick(p, 'Follow system');
  ok(await p.evaluate(() => document.documentElement.getAttribute('data-motion')) === 'off', 'Follow system (system reduce): data-motion="off"');
  // kept after reload
  await p.reload({ waitUntil: 'networkidle' }); await W(p, 800);
  ok(await p.evaluate(() => localStorage.getItem('crsp.motion')) === 'follow', 'the choice is kept in this browser');
  await p.context().close();
}
// D792: Terminal lit tabs
const lit = (p) => p.evaluate(() => {
  const one = (e) => { const rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(), x = e.getBoundingClientRect(); return { l: +(t.left - x.left).toFixed(1), r: +(x.right - t.right).toFixed(1), h: Math.round(x.height) }; };
  const top = document.querySelector('.ds-topmenu__link[aria-current="page"]');
  const tab = [...document.querySelectorAll('.ds-tabs .ds-tab[aria-selected="true"]')].filter((e) => e.innerText.trim() && e.closest('.ds-main, main'))[0];
  return { top: top && one(top), tab: tab && one(tab) };
});
for (const width of [1300, 393]) {
  const p = await open(width, 'current');
  if (width < 500) { await p.getByRole('button', { name: /menu/i }).first().click(); await W(p, 500); }
  await p.getByRole('link', { name: /Pool/ }).first().click(); await W(p);
  await p.getByRole('tab', { name: 'Radar', exact: true }).click({ force: true }); await W(p, 1200);
  if (width < 500) { await p.getByRole('button', { name: /menu/i }).first().click(); await W(p, 500); }
  const r = await lit(p);
  console.log(width, JSON.stringify(r));
  ok(r.top && r.tab, `${width}: both lit items found`);
  if (r.top && r.tab) {
    ok(Math.abs(r.top.l - r.top.r) < 0.6 && Math.abs(r.tab.l - r.tab.r) < 0.6, `${width}: each box has equal left and right room`);
    ok(Math.abs(r.top.l - r.tab.l) < 0.6 && Math.abs(r.top.h - r.tab.h) < 1.5, `${width}: menu item and tab share padding (${r.top.l}px, ${r.tab.l}px) and height (${r.top.h}, ${r.tab.h})`);
  }
  await p.screenshot({ path: `look415-tabs-${width}.png` });
  await p.context().close();
}
// other layouts keep their own lit tab (no change from this task): Radar and Bulletin lit tab still render
for (const layout of ['radar', 'bulletin', 'phosphor']) {
  const p = await open(1300, layout);
  await p.getByRole('link', { name: /Pool/ }).first().click(); await W(p);
  const n = await p.locator('.ds-tab[aria-selected="true"]').count();
  ok(n >= 1, `${layout}: a lit tab is drawn`);
  await p.screenshot({ path: `look415-${layout}.png`, clip: { x: 0, y: 0, width: 1300, height: 420 } });
  await p.context().close();
}
clearTimeout(dog); await b.close();
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
process.exit(fails ? 1 : 0);
