// LOOK407: Where jobs run. One tab replaces Cloud connectors; GitHub-hosted runners and AWS have their own tabs; no per-repository setting.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 240000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let fails = 0;
p.on('pageerror', e => { fails++; console.log('ERR', e.message); });
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const main = async () => p.evaluate(() => document.querySelector('main').innerText);
const tab = (n) => p.getByRole('tablist', { name: 'Pool sections' }).getByRole('tab', { name: new RegExp('^' + n + '( \\(|$)') });
await p.goto('http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset', { waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
// Home > Setup > Pool
await p.getByRole('link', { name: /^Setup/ }).first().click(); await p.waitForTimeout(1000);
await p.getByRole('tab', { name: 'Pool', exact: true }).first().click(); await p.waitForTimeout(1200);
let t = await main();
console.log('URL', p.url());
// 1. Pool tab: the tab row and no Mode frame
for (const n of ['Pool', 'GitHub App', 'Images', 'Job sizes', 'Where jobs run', 'GitHub-hosted runners', 'AWS']) ok(await tab(n).count() === 1, `tab ${n}`);
ok(await tab('Cloud connectors').count() === 0, 'no Cloud connectors tab');
ok(!/\bMode\b/.test(t) && !/Only my machines|Only AWS|Only GitHub runners|Mix with priority/.test(t), 'Pool tab: no Mode frame');
// LOOK408 (D746): the demo account is connected, so the AWS tab is open while AWS is off as a place.
ok((await tab('AWS').getAttribute('aria-disabled')) !== 'true', 'AWS tab open while AWS is off but an account is connected');
ok((await tab('GitHub-hosted runners').getAttribute('aria-disabled')) !== 'true', 'GitHub-hosted tab open (place is on)');
// 2. Where jobs run
await tab('Where jobs run').click(); await p.waitForTimeout(1200);
t = await main();
console.log('URL', p.url());
ok(/Your machines first, for \$0\. When they can't take a job, the next place in the list that is on and has money left\./.test(t), 'rule said once');
ok(/Send jobs on when no machine for their system has been up/.test(t) && /Send a job on when it has waited while machines are busy/.test(t), 'both triggers');
ok(/Don't run: those jobs fail/.test(t) && /Send them to the places at once/.test(t), 'missing-system switch with Don\'t run default');
const tt = t.slice(t.indexOf('Places, in order'));
const order = ['Your machines', 'GitHub-hosted runners', 'AWS', 'Other runners by label'].map(w => tt.indexOf(w));
ok(order.every((x, i) => x > -1 && (i === 0 || x > order[i - 1])), 'places in order: Your machines, GitHub-hosted, AWS, Other');
ok(await p.locator('main [role=meter]').count() >= 1, 'money bar');
ok(/\$15\.30 of \$20\.00 \(77%\)/.test(t), 'GitHub-hosted: $15.30 of $20.00');
ok(/Where jobs go now/.test(t) && /Not run, the jobs fail/.test(t) && /moobable/.test(t), 'where jobs go now shows the macOS failure');
ok(!/Cloud overflow|Cloud connectors|Hosted fallback/.test(t), 'no old words');
ok(await p.getByRole('button', { name: 'Save' }).count() === 1, 'one Save');
ok(await p.getByRole('button', { name: 'Change' }).count() >= 1, 'GitHub-hosted row has Change');
await p.screenshot({ path: 'look407-where.png', fullPage: true });
// LOOK408: AWS tab opens with the account connected and says the place is off
await tab('AWS').click(); await p.waitForTimeout(1200);
ok(/configuration\/aws/.test(p.url()) && /AWS is off in Where jobs run, so no job goes to it/.test(await main()), 'AWS tab opens, says the place is off');
await p.screenshot({ path: 'look407-aws-off.png', fullPage: true });
await tab('Where jobs run').click(); await p.waitForTimeout(900);
// 3. GitHub-hosted tab
await tab('GitHub-hosted runners').click(); await p.waitForTimeout(1000);
t = await main();
ok(/Most money a month/.test(t) && /\$15\.30 of \$20\.00/.test(t) && /Label for Linux/.test(t), 'GitHub-hosted tab: limit, spend, labels');
await p.screenshot({ path: 'look407-github.png', fullPage: true });
// 4. Turn AWS on, Save, tab enabled
await tab('Where jobs run').click(); await p.waitForTimeout(900);
await p.getByRole('switch', { name: 'AWS' }).click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: 'Save' }).click(); await p.waitForTimeout(1200);
ok((await tab('AWS').getAttribute('aria-disabled')) !== 'true', 'AWS tab enabled after turning AWS on');
await tab('AWS').click(); await p.waitForTimeout(1500);
t = await main();
ok(/Region/.test(t) && /Most money a month/.test(t) && !/Order against GitHub-hosted/.test(t), 'AWS tab: setup, one money limit, no second order');
await p.screenshot({ path: 'look407-aws.png', fullPage: true });
// missing system: send at once removes the doctor issue
await tab('Where jobs run').click(); await p.waitForTimeout(900);
// 5. Repository page: no overflow setting
await p.goto('http://127.0.0.1:5291/pool/repositories/luis-mc/moobable?layout=terminal&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
await p.getByRole('tab', { name: 'Policy' }).click(); await p.waitForTimeout(800);
t = await main();
ok(!/Run on GitHub-hosted runners|Monthly cap of hosted minutes|Hosted label for/.test(t), 'repo Policy: no fallback, cap or labels');
ok(/Open Where jobs run/.test(t), 'repo Policy points to Where jobs run');
await p.screenshot({ path: 'look407-repo.png', fullPage: true });
// 6. Machine page: LOOK413 (D771) no Settings tab; the old How jobs run boxes are the read-only Found on this machine facts
await p.goto('http://127.0.0.1:5291/pool/machines/gameroompc?layout=terminal&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
t = await main();
ok(/Found on this machine/.test(t) && !/How jobs run/.test(t) && !/Where jobs run/.test(t), 'machine page: Found on this machine (read only), no How jobs run boxes');
// 7. Settings row and old addresses
await p.goto('http://127.0.0.1:5291/settings?layout=terminal&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
await p.getByRole('tab', { name: /^Network and jobs/ }).click(); await p.waitForTimeout(800);
t = await main();
ok(/Where jobs run/.test(t) && !/Cloud overflow/.test(t), 'Settings home row renamed');
for (const old of ['/pool/configuration/cloud', '/settings/cloud']) {
  await p.goto('http://127.0.0.1:5291' + old + '?layout=terminal&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
  ok(/configuration\/where/.test(p.url()), `${old} redirects`);
}
// 8. Widths
await p.goto('http://127.0.0.1:5291/pool/configuration/where?layout=terminal&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
for (const w of [393, 360, 1300]) {
  await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(500);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `no overflow at ${w}`);
  if (w === 360) await p.screenshot({ path: 'look407-where-360.png', fullPage: true });
  if (w === 393) await p.screenshot({ path: 'look407-where-393.png', fullPage: true });
}
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
