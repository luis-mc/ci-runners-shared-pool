// LOOK394 (D718, D720, D721): one CI budget per machine, Largest job per runner, live use bar, limits at once, waiting jobs.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 300000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let errs = 0;
p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
p.on('console', m => { if (m.type() === 'error' && /descendant of|cannot contain a nested/.test(m.text())) return; if (m.type() === 'error') { errs++; console.log('CONSOLE', m.text().slice(0, 300)); } });
const txt = async (n = 900, from = 0) => (await p.evaluate(() => (document.querySelector('main') || document.body).innerText)).replace(/\n+/g, ' | ').slice(from, from + n);
const shot = async (n) => { await p.waitForTimeout(500); await p.screenshot({ path: `look394-${n}.png`, fullPage: true }); await p.setViewportSize({ width: 360, height: 900 }); await p.waitForTimeout(500); await p.screenshot({ path: `look394-${n}-360.png`, fullPage: true }); await p.setViewportSize({ width: 393, height: 900 }); await p.waitForTimeout(400); const o = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (o) console.log('OVERFLOW at 393 in', n); await p.setViewportSize({ width: 1300, height: 1100 }); await p.waitForTimeout(300); };
const click = async (loc) => { await loc.click(); await p.waitForTimeout(700); };
const ok = (c, m) => console.log(c ? 'PASS' : 'FAIL', m);
const goSetup = async (item) => { await click(p.getByRole('link', { name: /^Setup/ }).first()); await click(p.getByText(item, { exact: true }).first()); };
const tab = async (name) => click(p.getByRole('tablist', { name: 'Machine sections' }).getByRole('tab', { name }));
await p.goto('http://127.0.0.1:5291/?layout=radar&scheme=radar-default&crt=off&scan=reset&hostkey=reset', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
// (a) machine page: Windows + Linux jobs run, a Linux job waits
const setNumber = async (nameRe, n) => { await click(p.getByRole('button', { name: nameRe }).first()); await click(p.getByRole('button', { name: 'Clear', exact: true })); for (const d of String(n)) await click(p.getByRole('button', { name: d, exact: true }).last()); await click(p.getByRole('button', { name: 'Done', exact: true }).last()); };
await goSetup('Machines'); await click(p.getByRole('link', { name: 'GameRoomPC', exact: true }).first());
let t = await txt(4000); console.log('OVERVIEW:', t); await shot('a-machine');
ok(/Waiting/.test(t) && /1 Linux job \(needs 4 CPUs\)/.test(t), 'waiting line');
// LOOK413 (D768): the limit lines are one derived line under the share slider
ok(/About \d+ Linux and \d+ Windows jobs? at once/.test(t), 'limit line: one derived line from the share');
ok((t.match(/reserved/gi) || []).length === 1, 'reserved only in the one sentence that says nothing is');
// (b) LOOK413 (D768): the share slider saves at once; the limits follow from it and can never be above the budget, so the old refusal is gone
await p.getByRole('slider', { name: 'Share of this PC for CI' }).fill('90'); await p.waitForTimeout(1500); t = await txt(6000); ok(/Saved · /.test(t) && /About \d+ Linux and \d+ Windows jobs? at once · \d+ of 8 CPUs/.test(t), 'slider saved at once and the derived line follows'); await shot('b-settings');
// (c) LOOK419 (D781: crsp places and sizes runners itself): the Runners tab is a read-only list. Change largest job, the Largest job form, the refusal
// of Large and the Add runners form are removed with the feature, so their checks (Change size says Largest job, Large disabled, Large says why) are deleted.
await tab(/^Runners/); await p.waitForTimeout(800); t = await txt(3000); console.log('RUNNERS:', t.slice(0, 1500)); await shot('c-runners');
ok(!/Change largest job|Add runners|Add \d+ kept/.test(t), 'D781: the Runners tab has no Change largest job and no Add runners form');
ok(await p.getByRole('row').filter({ hasText: /native/ }).count() >= 1 && await p.getByRole('row').filter({ hasText: /native/ }).first().getByRole('button').count() === 0, 'D781: the Runners tab lists the runners read only (no button on a row)');
// (d) LOOK417 (D780, D781; was: Review says Largest job, no room line): Add a machine has no Review step and no Largest job; crsp places and sizes the runners.
await goSetup('Machines');
await click(p.getByText(/Add a machine/).first());
const allow = p.getByRole('button', { name: 'Allow scanning' }); if (await allow.count()) await allow.click();
await p.getByRole('row', { name: /OFFICE-PC/ }).getByRole('button', { name: /^Pick/ }).waitFor({ timeout: 20000 });
await click(p.getByRole('row', { name: /OFFICE-PC/ }).getByRole('button', { name: /^Pick/ }));
t = await txt(2600); console.log('SIGN-IN FACTS:', t.slice(400, 1500)); await shot('d-review');
ok(!/Largest job/.test(t) && !/Room for/.test(t) && !/Persistent runners/.test(t), 'D780/D781: the step after Pick has no Largest job, no room line and no runner count');
// (e) fleet list
await goSetup('Runners'); await p.waitForTimeout(1000); t = await txt(3500); console.log('FLEET:', t.slice(0, 900)); await shot('e-fleet');
ok(/Largest job/.test(t), 'fleet column Largest job');
console.log('errors', errs);
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(0);
