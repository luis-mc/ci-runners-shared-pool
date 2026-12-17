// LOOK461 (owner D821, D822): crsp SUGGESTS the runners of a machine and the person approves. Every demo machine's Runners tab, at 1300 and 393 px, by
// clicks from the machines list: the pane "Runners crsp suggests", the lines each system can have, the greyed lines with their reason, a count changed, Make these runners,
// the runners in the list; the share moving and crsp asking again; Add a machine reaching the proposal before Done.
// Needs the review server on 5291 (never started here). Run: node look461-walk.mjs
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 900000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const BASE = 'http://127.0.0.1:5291';
const Q = 'preset=running&scheme=tokyo-night&crt=off&layout=terminal';
const W = (p, n = 700) => p.waitForTimeout(n);
const main = async (p) => (await p.evaluate(() => (document.querySelector('main') ?? document.body).innerText)).replace(/\s+/g, ' ');
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const click = async (p, loc, n = 900) => { await loc.first().click(); await W(p, n); };
const TABS = '[role=tablist][aria-label="Machine sections"]';

// A machine's Runners tab, reached by clicks from the machines list: the machine, then Runners.
const toRunners = async (p, name) => {
  await p.goto(`${BASE}/pool/machines?${Q}`, { waitUntil: 'networkidle' }); await W(p, 1000);
  await click(p, p.getByRole('link', { name, exact: true }), 1200);
  await click(p, p.locator(TABS).getByRole('tab', { name: /^Runners/ }), 1200);
};
const rowText = async (p, re) => {
  const rows = p.getByRole('row').filter({ hasText: re });
  return (await rows.count()) ? (await rows.first().innerText()).replace(/\s+/g, ' ') : '';
};

// [machine, what its proposal must show]
const CASES = [
  ['GameRoomPC', [[/Windows.*On the machine.*Persistent/, 'Windows persistent on the machine'], [/Linux.*Container per job \(WSL 2\).*Ephemeral/, 'Linux containers per job in WSL 2'], [/macOS.*Not offered.*macOS runs only on Apple computers\./, 'macOS greyed: Apple only']]],
  ['Windows build box', [[/Windows.*On the machine.*Persistent/, 'Windows persistent'], [/Linux.*Not offered.*Linux needs WSL 2, and it is not installed on this PC\./, 'Linux greyed: no WSL']]],
  ['Studio PC', [[/Windows.*On the machine.*Persistent/, 'Windows persistent'], [/Linux.*Not offered.*WSL 2 is installed but not ready/, 'Linux greyed: WSL not ready'], [/Turn on WSL/, 'a Turn on WSL link']]],
  ['Linux server', [[/Linux.*Container per job \(Docker\).*Ephemeral/, 'Linux containers per job'], [/Linux.*On the machine.*Persistent/, 'one persistent Linux runner for caches'], [/Windows.*Windows VM per job \(KVM\)/, 'Windows VM line (KVM present)'], [/macOS.*Not offered/, 'macOS greyed']]],
  ['Raspberry Pi 5', [[/Linux.*On the machine.*Persistent/, 'Linux persistent on the machine'], [/Linux.*Not offered.*Docker is not installed/, 'containers greyed: no Docker'], [/Windows.*Not offered.*Windows on ARM/, 'Windows greyed: ARM']]],
  ['KVM host', [[/Linux.*Container per job \(Docker\)/, 'Linux containers'], [/Windows.*Windows VM per job \(KVM\).*Ephemeral/, 'Windows VMs on KVM, Ephemeral'], [/macOS.*Not offered/, 'macOS greyed']]],
  ['Mac mini', [[/macOS.*Tart VM per job.*Ephemeral/, 'macOS Tart VMs, Ephemeral'], [/macOS.*On the Mac.*Persistent/, 'one persistent on the Mac'], [/Linux.*Not offered.*Docker is not installed on this Mac/, 'Linux greyed: no Docker on the Mac'], [/Windows.*Not offered.*Windows on ARM/, 'Windows greyed: ARM']]],
  ['Mac Studio', [[/macOS.*Tart VM per job/, 'Tart VMs'], [/Linux.*Container per job \(Docker, colima\)/, 'Linux containers on the Mac']]],
];

for (const [w, h] of [[1300, 900], [393, 850]]) {
  console.log('=== viewport', w);
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  for (const [name, wants] of CASES) {
    await toRunners(p, name);
    const t = await main(p);
    ok(/Runners crsp suggests/.test(t), `${w} ${name}: the pane "Runners crsp suggests" is on the Runners tab`);
    ok(!/crsp placed these runners itself|placed it itself/.test(t), `${w} ${name}: D821 no "crsp placed these runners itself"`);
    ok(await p.getByRole('button', { name: 'Make these runners' }).count() === 1 && await p.getByRole('button', { name: 'Back to the suggestion' }).count() === 1, `${w} ${name}: Make these runners and Back to the suggestion`);
    for (const [re, what] of wants) {
      const rows = (await p.getByRole('row').allInnerTexts()).map((x) => x.replace(/\s+/g, ' '));
      ok(re.test(rows.join(' | ')) || re.test(t), `${w} ${name}: ${what}`);
    }
    ok(await noOverflow(p), `${w} ${name}: no sideways scroll`);
    if (name === 'Mac Studio') await p.screenshot({ path: `look461-macstudio-${w}.png`, fullPage: true });
    if (name === 'Studio PC') await p.screenshot({ path: `look461-studiopc-${w}.png`, fullPage: true });
    if (name === 'GameRoomPC') await p.screenshot({ path: `look461-gameroompc-${w}.png`, fullPage: true });
  }

  // A machine whose runners are made: Make these runners waits for a change.
  await toRunners(p, 'GameRoomPC');
  let t = await main(p);
  ok(/These are the runners made on this machine/.test(t), `${w} GameRoomPC: says the runners are made, nothing changes before Make`);
  ok(await p.getByRole('button', { name: 'Make these runners' }).isDisabled(), `${w} GameRoomPC: Make these runners waits for a change`);
  ok(/Nothing has changed since the runners were made/.test(t), `${w} GameRoomPC: says why`);

  // Mac Studio has just joined: a pending suggestion, nothing made; change a count, make, see the runners.
  await toRunners(p, 'Mac Studio');
  t = await main(p);
  ok(/Nothing is made until you press Make these runners/.test(t), `${w} Mac Studio: nothing is made until the button is pressed`);
  ok(/No runner is made on this machine yet/.test(t), `${w} Mac Studio: the list is empty before`);
  const before = await p.evaluate(async () => (await (await fetch('/api/v1/runners?machine_id=macstudio')).json()).items?.length ?? -1);
  ok(before === 0, `${w} Mac Studio: the controller holds no runner before (${before})`);
  const tart = p.getByRole('combobox', { name: /How many, macOS, Tart VM per job/ });
  ok(await tart.inputValue() === '2', `${w} Mac Studio: Tart VMs suggested up to 2 (the Apple limit)`);
  await tart.selectOption('1'); await W(p, 400);
  ok(await tart.inputValue() === '1', `${w} Mac Studio: a count changed to 1`);
  ok(await p.getByRole('button', { name: 'Back to the suggestion' }).isEnabled(), `${w} Mac Studio: Back to the suggestion is on after a change`);
  const make = p.getByRole('button', { name: 'Make these runners' });
  await make.click();
  let busy = '';
  for (let i = 0; i < 40; i++) { busy = (await p.locator('button[aria-busy=true]').allInnerTexts()).join(' '); if (/Making runner \d+ of \d+/.test(busy)) break; await W(p, 100); }
  ok(/Making runner \d+ of \d+/.test(busy), `${w} Mac Studio: the button says "${busy.trim()}" while it makes`);
  for (let i = 0; i < 40 && !/These are the runners made on this machine/.test(await main(p)); i++) await W(p, 300);
  t = await main(p);
  ok(/These are the runners made on this machine/.test(t) && !/Nothing is made until/.test(t), `${w} Mac Studio: after Make, the pane says the runners are made`);
  const after = await p.evaluate(async () => (await (await fetch('/api/v1/runners?machine_id=macstudio')).json()).items?.length ?? -1);
  ok(after >= 2, `${w} Mac Studio: the runners are in the list (${after}: Tart VM, the Mac itself, containers)`);
  ok(/Runners\s*\d+/.test(t) && !/No runner is made on this machine yet/.test(t), `${w} Mac Studio: the Runners list shows them`);
  if (w === 1300) await p.screenshot({ path: `look461-macstudio-made-${w}.png`, fullPage: true });

  // The share moves: crsp asks again and changes nothing by itself.
  await toRunners(p, 'GameRoomPC');
  // The share is moved on the page (the prototype keeps it in memory), then the tab is opened again by clicks.
  await p.evaluate(async () => { await fetch('/api/v1/machines/gameroompc', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ budget_cpu_pct: 90, budget_memory_pct: 85 }) }); });
  await click(p, p.locator(TABS).getByRole('tab').first(), 900);
  await click(p, p.locator(TABS).getByRole('tab', { name: /^Runners/ }), 1200);
  t = await main(p);
  ok(/crsp suggests 1 more Windows runner because the share went from 60% to 90%\./.test(t), `${w} GameRoomPC: the share moved, crsp asks (${(t.match(/crsp suggests[^.]*\./) ?? [''])[0]})`);
  ok(await p.getByRole('button', { name: 'Make it' }).count() === 1 && await p.getByRole('button', { name: 'Keep as is' }).count() === 1, `${w} GameRoomPC: Make it and Keep as is`);
  const windowsCount = p.getByRole('combobox', { name: /How many, Windows, On the machine/ });
  ok(await windowsCount.inputValue() === '2', `${w} GameRoomPC: still 2 Windows runners: nothing changed by itself`);
  await click(p, p.getByRole('button', { name: 'Keep as is' }), 1200);
  t = await main(p);
  ok(!/crsp suggests 1 more/.test(t), `${w} GameRoomPC: Keep as is ends the question`);
  await p.evaluate(async () => { await fetch('/api/v1/machines/gameroompc', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ budget_cpu_pct: 60, budget_memory_pct: 85 }) }); });
  await p.close();
}

// Add a machine reaches the proposal before Done.
{
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(`${BASE}/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset`, { waitUntil: 'networkidle' }); await W(p, 1000);
  await click(p, p.getByRole('link', { name: /^Setup/ }), 800);
  await click(p, p.getByRole('tab', { name: 'Machines', exact: true }), 900);
  await click(p, p.getByText(/Add a machine/), 1200);
  const a = p.getByRole('button', { name: 'Allow scanning' }); if (await a.count()) await click(p, a, 500);
  const row = p.getByRole('row', { name: /Studio MacBook/ }); await row.first().waitFor({ timeout: 20000 });
  await click(p, row.getByRole('button', { name: /^Pick/ }), 800);
  await p.getByRole('textbox', { name: /^User/ }).fill('admin');
  await p.getByLabel(/^Password of/).fill('secret');
  await click(p, p.getByRole('button', { name: 'Connect and install' }), 500);
  await p.getByRole('button', { name: 'Make these runners' }).waitFor({ timeout: 90000 }); await W(p, 600);
  let t = await main(p);
  ok(/Runners crsp suggests|Runners/.test(t) && /Tart VM per job/.test(t), 'Add a machine: the proposal shows before Done (Tart VM per job)');
  ok(!/joined the pool and passed its check/.test(t), 'Add a machine: Done is not shown before the runners are made');
  ok(/Nothing is made before you press Make these runners|Nothing is made until you press Make these runners/.test(t), 'Add a machine: says nothing is made yet');
  ok(await p.getByRole('button', { name: 'Make these runners' }).isEnabled(), 'Add a machine: Make these runners is the wizard button');
  ok(await noOverflow(p), 'Add a machine: no sideways scroll');
  await p.screenshot({ path: 'look461-add-runners-step.png', fullPage: true });
  await click(p, p.getByRole('button', { name: 'Make these runners' }), 500);
  await p.getByText(/joined the pool and passed its check/).first().waitFor({ timeout: 60000 }); await W(p, 500);
  t = await main(p);
  ok(/Runners made/.test(t) && /macOS|Tart/.test(t), 'Add a machine: Done lists what was made: ' + (t.match(/Runners made.{0,120}/) ?? [''])[0]);
  await p.close();
}
await b.close(); clearTimeout(dog);
console.log(fails ? `FAILED ${fails}` : 'ALL OK');
process.exit(fails ? 1 : 0);
