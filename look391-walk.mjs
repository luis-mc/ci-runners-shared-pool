import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const which = process.argv[2] || 'a';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let errs = 0;
p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
p.on('console', m => { if (m.type() === 'error' && /descendant of|cannot contain a nested/.test(m.text())) { console.log('KNOWN (Repositories page, not this task)'); return; } if (m.type() === 'error') { errs++; console.log('CONSOLE', m.text().slice(0, 300)); } });
const txt = async (n = 700, from = 0) => (await p.evaluate(() => (document.querySelector('main') || document.body).innerText)).replace(/\n+/g, ' | ').slice(from, from + n);
const shot = async (n) => p.screenshot({ path: `look391-${n}.png`, fullPage: true });
const q = which === 'h' ? '&scan=reset&hostkey=changed' : which === 'x' ? '&scan=reset&setup=fail' : which === 'd' ? '&scan=remote' : which === 'f' ? '&check=fail&scan=on' : '&scan=reset&hostkey=reset';
await p.goto('http://127.0.0.1:5291/?layout=radar&scheme=radar-default&crt=off' + q, { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await p.getByRole('link', { name: /^Setup/ }).first().click(); await p.waitForTimeout(800);
await p.getByText('Machines', { exact: true }).first().click(); await p.waitForTimeout(800);
await p.getByText(/Add a machine/).first().click(); await p.waitForTimeout(1000);
// LOOK419 (LOOK417, F5): no Where question and no Next: Add a machine opens on Find; scan permission is asked once.
const allow = p.getByRole('button', { name: 'Allow scanning' });
if (await allow.count()) { await allow.click(); }
await p.waitForTimeout(8500);
console.log('SCAN:', await txt(1400));
await shot(which + '-scan'); if (which === 'a') { await p.setViewportSize({ width: 360, height: 900 }); await p.waitForTimeout(300); await shot('scan-360'); await p.setViewportSize({ width: 1300, height: 1100 }); }
const pick = async (name) => { await p.getByRole('row', { name: new RegExp(name) }).getByRole('button', { name: /^Pick/ }).click(); await p.waitForTimeout(300); };
const next = async (re = /^Next/) => { await p.getByRole('button', { name: re }).click(); await p.waitForTimeout(800); };
const wait = async (re, ms = 30000) => { await p.getByText(re).first().waitFor({ timeout: ms }); };
// LOOK461 (D821): the Runners step sits between Check and Done: nothing is made until Make these runners is pressed.
const approveRunners = async () => { const mk = p.getByRole('button', { name: 'Make these runners' }); if (await mk.count()) { await mk.first().click(); await wait(/passed its check/, 60000); } };

if (which === 'a') {
  await pick('old-laptop');
  console.log('SIGNIN:', await txt(900)); await shot('signin-a'); await p.setViewportSize({ width: 360, height: 900 }); await p.waitForTimeout(300); await shot('signin-a-360'); await p.setViewportSize({ width: 1300, height: 1100 });
  await p.getByRole('textbox', { name: /^User/ }).fill('luis');
  await p.getByLabel(/^Password of/).fill('demo-pass-1');
  console.log('FACTS:', await txt(1400, 400));
  // LOOK419 (LOOK417, F5): no Review step and no Yes, sign in; Connect and install goes on, and Get ready goes on by itself.
  await next(/Connect and install/);
  await p.waitForTimeout(1500);
  console.log('JOINING:', await txt(500));
  await wait(/A tiny job ran/, 60000); await p.waitForTimeout(800);
  console.log('CHECK:', await txt(1000)); await shot('a-check');
  await wait(/Make these runners|passed its check/, 40000); await approveRunners(); await p.waitForTimeout(500);
  console.log('DONE:', await txt(900)); await shot('done-a');
  await p.setViewportSize({ width: 360, height: 900 }); await p.waitForTimeout(400); await shot('done-a-360');
}
if (which === 'b') {
  await pick('OFFICE-PC');
  console.log('OPEN:', await txt(800)); await shot('b-open');
  await next(/Make the link/); await p.waitForTimeout(1500);
  console.log('LINK:', await txt(1500)); await shot('b-link');
  const href = await p.getByRole('button', { name: /Preview the page/ }).getAttribute('href');
  console.log('preview href', href);
  const pg = await b.newPage({ viewport: { width: 900, height: 900 } });
  pg.on('pageerror', e => { errs++; console.log('PERR', e.message); });
  pg.on('console', m => { if (m.type() === 'error') { errs++; console.log('PCONSOLE', m.text().slice(0, 300)); } });
  await pg.goto('http://127.0.0.1:5291' + href + '?layout=radar&scheme=radar-default&crt=off', { waitUntil: 'networkidle' });
  await pg.waitForTimeout(1500);
  console.log('PAGE:', (await pg.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 1200));
  await pg.screenshot({ path: 'look391-b-page.png' });
  await pg.close();
  // Get ready goes on by itself (LOOK417); only the restart asks.
  await wait(/must restart/, 60000); await p.waitForTimeout(500);
  console.log('RESTART?:', await txt(900)); await shot('b-restart');
  await p.getByRole('button', { name: 'Restart now' }).first().click(); await p.waitForTimeout(1500);
  console.log('RESTARTING:', await txt(500)); await shot('b-restarting');
  await wait(/Make these runners|passed its check/, 90000); await approveRunners();
  console.log('DONE:', await txt(700)); await shot('done-b');
}
if (which === 'h') {
  await pick('old-laptop');
  await p.getByRole('textbox', { name: /^User/ }).fill('luis'); await p.getByLabel(/^Password of/).fill('demo-pass-1');
  await next(/Connect and install/); await p.waitForTimeout(1500);
  console.log('HOSTKEY CHANGED:', await txt(2500)); await shot('hostkey-changed');
  await next(/Rescan/); await p.waitForTimeout(2000);
  console.log('RESCAN:', await txt(500)); await shot('hostkey-rescan');
}
// LOOK419 (LOOK417, D780): the walk 'n' (No, keep a Linux runner) is deleted: the container question is gone, crsp decides what the machine runs.
if (which === 'x') {
  await pick('old-laptop');
  await p.getByRole('textbox', { name: /^User/ }).fill('luis'); await p.getByLabel(/^Password of/).fill('demo-pass-1');
  await next(/Connect and install/);
  await wait(/Stopped at/, 60000); await p.waitForTimeout(500);
  console.log('FAILED:', await txt(1300)); await shot('getready-failed');
  await p.setViewportSize({ width: 360, height: 900 }); await p.waitForTimeout(300); await shot('getready-360-failed'); await p.setViewportSize({ width: 1300, height: 1100 });
  await p.getByRole('button', { name: 'Try again' }).first().click();
  await wait(/A tiny job ran/, 60000);
}
if (which === 'c') {
  await p.getByText(/Scan another range/).first().click(); await p.waitForTimeout(300);
  const f = p.getByLabel('Range to scan');
  for (const r of ['8.8.8.0/24', '10.0.0.0/8', 'abc', '192.168.0.0/22']) {
    await f.fill(r); await p.getByRole('button', { name: 'Scan this range' }).click(); await p.waitForTimeout(1200);
    console.log('RANGE', r, '=> errors:', JSON.stringify(await p.locator('.ds-field__error').allInnerTexts()));
  }
  await p.waitForTimeout(8500);
  console.log('RANGE DONE:', await txt(1300)); await shot('c-range');
}
if (which === 'd') {
  console.log('REMOTE:', await txt(1200)); await shot('d-remote');
  await p.getByText(/Scan another range/).first().click();
  await p.getByLabel('Range to scan').fill('10.1.0.0/24'); await p.getByRole('button', { name: 'Scan this range' }).click(); await p.waitForTimeout(1500);
  console.log('REMOTE NONE:', await txt(1200)); await shot('d-none');
}
if (which === 'g') {
  await p.getByRole('radio', { name: /Type an address/ }).check({ force: true }); await p.waitForTimeout(300);
  for (const a of ['8.8.8.8', '192.168.1.99', '192.168.1.40']) {
    await p.getByLabel('Address', { exact: true }).fill(a); await p.getByRole('button', { name: 'Look at this address' }).click(); await p.waitForTimeout(700);
    console.log('ADDR', a, JSON.stringify(await p.locator('.ds-field__error').allInnerTexts()));
  }
  console.log('PICKED?', await p.getByRole('row', { name: /OFFICE-PC/ }).getByRole('button', { name: /Picked/ }).count());
  await shot('g-address');
}
if (which === 'e') {
  await p.getByRole('row', { name: /old-laptop/ }).getByRole('button', { name: /^Ignore/ }).click(); await p.waitForTimeout(800);
  console.log('IGNORED:', await txt(1300)); await shot('e-ignored');
  await p.getByText(/1 ignored/).first().click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /^Undo/ }).click(); await p.waitForTimeout(800);
  console.log('UNDONE:', await txt(1000));
  await p.getByRole('row', { name: /BUILD-NUC/ }).getByRole('button', { name: /^Ignore/ }).click(); await p.waitForTimeout(500);
  await p.goto('http://127.0.0.1:5291/settings/scan-network?layout=radar&scheme=radar-default&crt=off', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  console.log('SETTING:', await txt(1200)); await shot('e-setting');
}
if (which === 'f') {
  await pick('old-laptop');
  await p.getByRole('textbox', { name: /^User/ }).fill('luis'); await p.getByLabel(/^Password of/).fill('demo-pass-1');
  await next(/Connect and install/);
  // LOOK419 (LOOK417): Get ready goes on by itself, so there is no Not now; the check fails, then Check again passes.
  await wait(/did not pass/, 60000); await p.waitForTimeout(500);
  console.log('FAIL:', await txt(1000)); await shot('f-fail');
  await next(/Check again/);
  await wait(/Make these runners|passed its check/, 40000); await approveRunners();
  console.log('DONE:', await txt(400));
}
console.log('errors', errs);
await b.close();
