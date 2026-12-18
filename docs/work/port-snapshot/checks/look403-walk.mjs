// LOOK403: Job timeout says what crsp does and has the enforce switch (D733); no warm runners (D734).
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 240000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let fails = 0;
p.on('pageerror', e => { fails++; console.log('ERR', e.message); });
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const main = async () => p.evaluate(() => document.querySelector('main').innerText);
await p.goto('http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset', { waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
await p.getByRole('link', { name: /Setup/ }).first().click(); await p.waitForTimeout(800);
await p.getByText(/^Pool$/).last().click(); await p.waitForTimeout(1000);
let t = await main();
ok(/pool\/configuration/.test(p.url()), 'on Pool > Configuration');
ok(!/warm/i.test(t), 'no "warm" text on the pool page');
ok(/Persistent runners/.test(t) && !/Persistent runners and/.test(t) && !/Kept runner/.test(t), 'frame title is Persistent runners');
ok(/it does not stop it/.test(t), 'line says reports only (switch off)');
const sw = p.getByLabel('Stop the job at this time');
await sw.click(); await p.waitForTimeout(1200);
t = await main();
ok(/crsp stops a job that runs longer/.test(t) && !/does not stop it/.test(t), 'line flips to stops after switch on');
await p.screenshot({ path: 'look403-pool.png', fullPage: true });
await sw.click(); await p.waitForTimeout(1200);
ok(/does not stop it/.test(await main()), 'line flips back after switch off');
await sw.click(); await p.waitForTimeout(1200);
for (const w of [393, 360, 1300]) {
  await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `no overflow at ${w}`);
  if (w === 360) await p.screenshot({ path: 'look403-pool-360.png', fullPage: true });
}
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
