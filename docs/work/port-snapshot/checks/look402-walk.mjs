// LOOK402: plain setting rows with a reset line (D730), one rule (D731), kept-runners frame open (D732).
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 240000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let fails = 0;
p.on('pageerror', e => { fails++; console.log('ERR', e.message); });
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const main = async () => p.evaluate(() => document.querySelector('main').innerText);
const ORIGIN = 'http://127.0.0.1:5291';
await p.goto(ORIGIN + '/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset', { waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
// Click path: home > 3 Setup > Configuration tab
await p.getByRole('link', { name: /Setup/ }).first().click(); await p.waitForTimeout(800);
await p.getByText(/^Pool$/).last().click();
await p.waitForTimeout(800);
console.log('URL', p.url());
let t = await main();
ok(/pool\/configuration/.test(p.url()), 'on Pool > Configuration');
// The Pool frame
ok(!/Pool default/i.test(t), 'no "Pool default" text on the pool page');
ok(!/Use the default/i.test(t), 'no "Use the default" on the pool page');
ok(/crsp's default is 30 minutes/.test(t), 'demo value 360 differs: reset line shown');
const keypad = async (label, digits) => { await p.getByLabel(label).click(); await p.waitForTimeout(300); const d = p.getByRole('dialog'); await d.getByRole('button', { name: 'Clear', exact: true }).click(); for (const c of digits) await d.getByRole('button', { name: c, exact: true }).click(); await d.getByRole('button', { name: 'Done' }).click(); await p.waitForTimeout(1500); };
const jt = p.getByLabel('Job timeout');
// start from the default, then change
await p.locator('.ds-setting-row', { hasText: 'Job timeout' }).getByRole('button', { name: 'Reset' }).click(); await p.waitForTimeout(1500);
ok(!/crsp's default is 30 minutes/.test(await main()), 'Reset: line gone');
ok(/30\s*min/.test(await jt.innerText()), 'Job timeout is 30 after Reset');
await keypad('Job timeout', '45');
ok(/crsp's default is 30 minutes/.test(await main()), 'change Job timeout to 45: reset line appears');
await p.screenshot({ path: 'look402-pool-changed.png', fullPage: true });
await p.locator('.ds-setting-row', { hasText: 'Job timeout' }).getByRole('button', { name: 'Reset' }).click(); await p.waitForTimeout(1500);
ok(!/crsp's default is 30 minutes/.test(await main()), 'Reset: line gone again');
ok(/30\s*min/.test(await jt.innerText()), 'value 30 again');
await keypad('Start a kept runner clean after', '50');
ok(/crsp's default is 100 jobs/.test(await main()), 'kept-runners reset line shows');
await p.locator('.ds-setting-row', { hasText: 'Start a kept runner' }).getByRole('button', { name: 'Reset' }).click(); await p.waitForTimeout(1500);
ok(!/crsp's default is 100 jobs/.test(await main()), 'kept-runners reset gone');
// Public repositories: toggle gives no line
ok(!/crsp's default is Off/.test(await main()), 'toggle: no reset line');
await p.setViewportSize({ width: 1300, height: 1100 }); await p.waitForTimeout(300);
await p.screenshot({ path: 'look402-pool.png', fullPage: true });
for (const w of [393, 360, 1300]) {
  await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `no overflow at ${w}`);
  if (w === 360) await p.screenshot({ path: 'look402-pool-360.png', fullPage: true });
}
// Repository page still has the parent form
await p.setViewportSize({ width: 1300, height: 1100 });
await p.getByRole('tab', { name: /^Repositories/ }).first().click(); await p.waitForTimeout(800);
await p.locator('main a[href*="/repositories/luis-mc/"]').first().click(); await p.waitForTimeout(800);
const rt = p.getByRole('tab', { name: /^Policy/ }); await rt.first().click(); await p.waitForTimeout(800);
console.log('URL', p.url());
t = await main();
ok(/Use the default/.test(t) || /Default:|Pool default/.test(t), 'repository policy shows a parent label');
await p.screenshot({ path: 'look402-repo.png', fullPage: true });
console.log('Policy text sample:', t.replace(/\n+/g, ' | ').slice(0, 500));
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
