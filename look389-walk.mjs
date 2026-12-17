import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
let errs = 0;
const ok = (c, m) => { if (!c) errs++; console.log(c ? 'PASS' : 'FAIL', m); };
p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
p.on('console', m => { if (m.type() === 'error' && /descendant of|cannot contain a nested/.test(m.text())) return; if (m.type() === 'error') { errs++; console.log('CONSOLE', m.text().slice(0, 300)); } });
const txt = async () => (await p.evaluate(() => (document.querySelector('main') || document.body).innerText)).replace(/\n+/g,' | ');
await p.goto('http://127.0.0.1:5291/?layout=radar&scheme=radar-default&crt=off', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await p.getByRole('link', { name: /^Setup/ }).first().click(); await p.waitForTimeout(800);
await p.getByText('Machines', { exact: true }).first().click(); await p.waitForTimeout(800);
await p.getByText(/Add a machine/).first().click(); await p.waitForTimeout(1000);
// LOOK419 (LOOK417, F5, D780): Where is gone; the first step Find is the scan, scan permission is asked once, Pick goes on by itself to Sign in.
console.log('SCAN OFF:', (await txt()).slice(0, 700));
ok(/Allow scanning/.test(await txt()) && !/Where does the machine run|Local machine/.test(await txt()), 'Find asks for scan permission, no Where question');
await p.getByRole('button', { name: 'Allow scanning' }).click(); await p.waitForTimeout(3000);
console.log('MID:', (await txt()).slice(0, 900));
await p.getByRole('row', { name: /old-laptop/ }).getByRole('button', { name: /^Pick/ }).waitFor({ timeout: 20000 });
console.log('END:', (await txt()).slice(0, 1500));
await p.getByRole('row', { name: /old-laptop/ }).getByRole('button', { name: /^Pick/ }).click(); await p.waitForTimeout(800);
console.log('PICKED:', (await txt()).slice(250, 900)); await p.screenshot({ path: 'look389-scan.png' });
// There is no System step and no Next: the pick goes straight to Sign in with the host filled from the scan.
ok(!(await p.getByRole('button', { name: /^Next/ }).count()), 'a pick goes on by itself: no Next');
ok(await p.getByLabel('Host').inputValue() !== '', 'Sign in has the host filled from the scan: ' + await p.getByLabel('Host').inputValue());
await p.screenshot({ path: 'look389-config.png' });
console.log('errors', errs);
await b.close();
