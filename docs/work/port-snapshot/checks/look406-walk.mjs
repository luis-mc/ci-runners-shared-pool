// LOOK406: Doctor as two tabs (To fix, Checks), seeded issues, Checks as one table.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 240000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let fails = 0;
p.on('pageerror', e => { fails++; console.log('ERR', e.message); });
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const main = async () => p.evaluate(() => document.querySelector('main').innerText);
await p.goto('http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset', { waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
await p.getByRole('link', { name: /Doctor/ }).first().click(); await p.waitForTimeout(1500);
let t = await main();
console.log('URL', p.url());
ok(/\/doctor/.test(p.url()) && !/tab=/.test(p.url()), 'Doctor opens on To fix, no tab in address');
ok(await p.getByRole('tab', { name: /^To fix \d+/ }).count() === 1, 'tab "To fix N"');
ok(await p.getByRole('tab', { name: /^Checks \d+/ }).count() === 1, 'tab "Checks N"');
ok(!/\bMore\b/.test(t) && !/could save/i.test(t), 'no More section, no "could save"');
ok(/from 3 checks/.test(t), 'grouped issue says "from 3 checks"');
for (const w of ['Resume', 'Clean up', 'Restart agent']) ok(await p.getByRole('button', { name: w }).count() > 0, `Fix button ${w}`);
ok(await p.getByRole('button', { name: /Run checks again/ }).count() > 0, 'Run checks again on To fix');
await p.screenshot({ path: 'look406-fix.png', fullPage: true });
// busy state then done
await p.getByRole('button', { name: 'Resume' }).first().click(); await p.waitForTimeout(700);
await p.screenshot({ path: 'look406-fix-busy.png', fullPage: true });
await p.waitForTimeout(5500);
ok(!(await p.getByRole('button', { name: 'Resume' }).count()), 'Resume done, issue gone');
// asks first, fails with a reason
await p.getByRole('button', { name: 'Clean up' }).first().click(); await p.waitForTimeout(500);
await p.screenshot({ path: 'look406-fix-confirm.png' });
const dlg = p.getByRole('dialog'); await dlg.getByRole('button', { name: /Clean up|Yes|Confirm|Remove/ }).last().click();
await p.waitForTimeout(6000);
ok(/could not be cleaned/.test(await main()), 'failed fix shows its reason');
await p.screenshot({ path: 'look406-fix-failed.png', fullPage: true });
// Checks tab
await p.getByRole('tab', { name: /^Checks/ }).click(); await p.waitForTimeout(800);
console.log('URL', p.url());
ok(/tab=checks/.test(p.url()), 'tab in address');
ok(await p.getByRole('button', { name: /Run checks again/ }).count() > 0, 'Run checks again on Checks');
t = await main();
ok(/Area/.test(t) && /Machine or item/.test(t), 'Area and Machine or item columns');
ok(!/Clock-|Crash-|App-key/i.test(t) && !/(^|\n)\s*(Clock|Crash|App)-/.test(t), 'no Clock-<machine> labels');
ok(await p.locator('main table, main [role=table], main [role=grid]').count() === 1, 'one table');
ok(await p.locator('main details, main summary').count() === 0, 'no folds');
ok(/failed|warning/.test(t) && /pass/.test(t), 'failing and passing rows');
ok(await p.getByRole('link', { name: 'See issue' }).count() > 0, 'See issue link on a failing row');
await p.screenshot({ path: 'look406-checks.png', fullPage: true });
for (const w of [393, 360, 1300]) {
  await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `no overflow at ${w}`);
  if (w === 360) await p.screenshot({ path: 'look406-checks-360.png', fullPage: true });
  if (w === 393) await p.screenshot({ path: 'look406-checks-393.png', fullPage: true });
}
// See issue opens To fix with the row in view
await p.getByRole('link', { name: 'See issue' }).first().click(); await p.waitForTimeout(1000);
console.log('URL', p.url());
ok(!/tab=checks/.test(p.url()) && /#problem-/.test(p.url()), 'See issue: To fix tab with anchor');
ok(await p.evaluate(() => { const e = document.getElementById(location.hash.slice(1)); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'issue row in view');
// Back returns to Checks
await p.goBack(); await p.waitForTimeout(600);
ok(/tab=checks/.test(p.url()), 'Back returns to Checks');
await p.goBack(); await p.waitForTimeout(600);
ok(!/tab=checks/.test(p.url()), 'Back again returns to To fix');
// viewer
await p.goto('http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&show=viewer', { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
await p.getByRole('link', { name: /Doctor/ }).first().click(); await p.waitForTimeout(1500);
ok(await p.getByRole('button', { name: 'Resume' }).first().isDisabled(), 'viewer: Fix disabled');
await p.screenshot({ path: 'look406-viewer.png', fullPage: true });
// clean world
await p.goto('http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&show=clean', { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
await p.getByRole('link', { name: /Doctor/ }).first().click(); await p.waitForTimeout(1500);
ok(/Nothing to fix/.test(await main()), 'clean world: Nothing to fix');
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
