import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(async () => { process.stderr.write('WATCHDOG url=' + p.url() + '\n'); process.exit(3); }, 900000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let errs = 0;
p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
p.on('console', m => { if (m.type() === 'error' && /descendant of|cannot contain a nested/.test(m.text())) return; if (m.type() === 'error') { errs++; console.log('CONSOLE', m.text().slice(0, 300)); } });
const txt = async (n = 900, from = 0) => (await p.evaluate(() => (document.querySelector('main') || document.body).innerText)).replace(/\n+/g, ' | ').slice(from, from + n);
const shot = async (n) => { await p.screenshot({ path: `look393-${n}.png`, fullPage: true }); await p.setViewportSize({ width: 360, height: 900 }); await p.waitForTimeout(400); await p.screenshot({ path: `look393-${n}-360.png`, fullPage: true }); await p.setViewportSize({ width: 1300, height: 1100 }); await p.waitForTimeout(300); };
let step = 0; const click = async (loc) => { process.stderr.write('click ' + (++step) + ' ' + String(loc).slice(0, 90) + '\n'); await loc.click(); await p.waitForTimeout(700); };
const next = async (re = /^Next/) => click(p.getByRole('button', { name: re }));
const wait = async (re, ms = 30000) => { process.stderr.write('wait ' + re + '\n'); await p.getByText(re).first().waitFor({ timeout: ms }); };
const base = 'http://127.0.0.1:5291/?layout=radar&scheme=radar-default&crt=off';
const goSetup = async (item) => { await click(p.getByRole('link', { name: /^Setup/ }).first()); await click(p.getByText(item, { exact: true }).first()); };
const tab = async (name) => click(p.getByRole('tablist', { name: 'Machine sections' }).getByRole('tab', { name }));
const ok = (c, m) => console.log(c ? 'PASS' : 'FAIL', m);
await p.goto(base + '&scan=reset&hostkey=reset', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);

let t = '';
const setNumber = async (nameRe, n) => { await click(p.getByRole('button', { name: nameRe }).first()); await click(p.getByRole('button', { name: 'Clear', exact: true })); for (const d of String(n)) await click(p.getByRole('button', { name: d, exact: true }).last()); await click(p.getByRole('button', { name: 'Done', exact: true }).last()); };
// LOOK417 (repair, D780, D781): Add a machine has no Review and no kept-runner question any more; crsp places and sizes the runners.
// (a) Add a machine OFFICE-PC (Windows) by a link: Pick, Make the link, Restart now; Done has no kept-runner list.
// The old (b) (Add runners form, Change size, Remove on the machine's Runners tab) is a removed feature (D781) and its checks are gone.
await goSetup('Machines');
await click(p.getByText(/Add a machine/).first());
const allow = p.getByRole('button', { name: 'Allow scanning' }); if (await allow.count()) await allow.click();
await p.getByRole('row', { name: /OFFICE-PC/ }).getByRole('button', { name: /^Pick/ }).waitFor({ timeout: 20000 });
await click(p.getByRole('row', { name: /OFFICE-PC/ }).getByRole('button', { name: /^Pick/ }));
console.log('SIGN-IN STEP:', (await txt(2200)).slice(400, 1000));
await shot('a-review');
ok(!/Kept runners|Persistent runners|Largest job/.test(await txt(3000)), 'D780/D781: no Kept runners, no Largest job on the step after Pick');
await next(/Make the link/); await p.waitForTimeout(1500);
await wait(/Restart now/, 40000); await p.waitForTimeout(500);
await click(p.getByRole('button', { name: 'Restart now' }).first());
await wait(/Make these runners|passed its check/, 90000); { const mk = p.getByRole('button', { name: 'Make these runners' }); if (await mk.count()) { await mk.first().click(); await wait(/passed its check/, 60000); } } // LOOK461 (D821): the Runners step await p.waitForTimeout(1500);
const done = await txt(2500);
console.log('DONE:', done);
await shot('a-done');
ok(!/Kept runners|kept runners made/.test(done), 'D781: Done has no kept-runner list');
ok(!/Set up runners/.test(done), 'Done has no Set up runners');
ok(await p.getByRole('button', { name: 'Open the machine' }).count() > 0, 'Done has Open the machine');
// (c) Setup > Runners: read only fleet list.
const M = 'Windows build box';
await goSetup('Runners');
await p.waitForTimeout(1000);
t = await txt(3500);
console.log('FLEET:', t.slice(0, 1800)); await shot('c-fleet');
ok(!(await p.getByRole('button', { name: /Add runners/ }).count()) && !(await p.getByRole('link', { name: /Add runners/ }).count()), 'no Add runners button on the fleet list');
const mhref = await p.getByRole('link', { name: M, exact: true }).first().getAttribute('href');
ok(/tab=runners/.test(mhref), 'Machine cell links to the Runners tab: ' + mhref);
await p.locator('select').filter({ has: p.locator('option', { hasText: 'Every state' }) }).first().selectOption({ label: 'online' }); await p.waitForTimeout(500);
await p.waitForTimeout(500);
await click(p.getByRole('checkbox', { name: new RegExp('Tick ' + M + '-native-2') }));
console.log('BAR:', (await txt(4000)).slice(-300));
await shot('c-ticked');
ok(!(await p.getByRole('button', { name: /Remove/ }).count()), 'no Remove on the fleet list');
await click(p.getByRole('button', { name: /^Pause 1 runner/ }));
await p.waitForTimeout(1500);
t = await txt(4000);
await p.locator('select').filter({ has: p.locator('option', { hasText: 'Every state' }) }).first().selectOption({ label: 'paused' }); await p.waitForTimeout(500);
ok(/paused/.test(await p.getByRole('row', { name: new RegExp(M + '-native-2') }).innerText()), 'ticked runner is paused');
await shot('c-paused');
// (d) a repository need link lands on a machine's Runners tab (D715). LOOK417 (repair): the need now sits on the Setup steps tab of the repository page
// (LOOK411); the checks of the filled Add form (count, size and labels) and of Add 1 kept runner are deleted with the form (D781: crsp places and sizes runners).
await goSetup('Repositories'); await p.waitForTimeout(1200);
await click(p.getByRole('link', { name: /padevia/ }).first());
await click(p.getByRole('tab', { name: 'Setup steps' }));
t = await txt(3000); console.log('REPO:', t.slice(0, 300)); await shot('d-repo');
// LOOK418 (D781: crsp places and sizes runners): the need has no Add this runner link; it says crsp places the runner itself.
t = await txt(3000);
ok(!(await p.getByRole('link', { name: /Add this runner/ }).or(p.getByRole('button', { name: /Add this runner/ })).count()), 'no Add this runner link on the need (D781)');
ok(/crsp places (a|this) runner/.test(t), 'the need says crsp places the runner itself');
// (e) a Linux machine: fresh containers, no Add form, a read-only Keep caches row.
await goSetup('Machines'); await p.waitForTimeout(800);
await click(p.getByRole('link', { name: 'Linux server', exact: true }).first());
await tab(/^Runners/); await p.waitForTimeout(800);
t = await txt(3000); console.log('LINUX:', t.slice(0, 1600)); await shot('e-linux');
// LOOK461 (D821): the page now shows the proposal table, not the old Linux line.
ok(/Runners crsp suggests/.test(t) && /Container per job \(Docker\)/.test(t) && /Ephemeral/.test(t) && /Up to \d+ at once/.test(t), 'Linux line: the proposal shows containers per job, Ephemeral, up to N at once');
// LOOK417 (repair): the words changed with LOOK394/LOOK395: the row says Persistent (keeps caches) and the page says crsp placed it itself (was "For Keep caches").
ok(/Persistent/.test(t) && /keeps its caches|keeps caches between jobs/.test(t) && !/crsp placed it itself/.test(t), 'LOOK461 (D821): the persistent Linux row is suggested with its reason, not placed by crsp');
ok(!/Runners to add/.test(t) && !(await p.getByRole('button', { name: /^Add \d+ kept/ }).count()), 'no Add form on a Linux machine');
ok(!(await p.getByRole('row', { name: /cache-7/ }).getByRole('button').count()), 'the Keep caches row has no buttons');
console.log('errors', errs);
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(0);
