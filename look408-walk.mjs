// LOOK408: public repositories follow the pool switch (D747), Persistent runners (D748), Persistent AWS machine (D749), AWS tab open with an account (D746).
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 280000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let fails = 0;
p.on('pageerror', e => { fails++; console.log('ERR', e.message); });
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const main = async () => p.evaluate(() => document.querySelector('main').innerText);
const w = (n = 900) => p.waitForTimeout(n);
const tab = (n) => p.getByRole('tablist', { name: 'Pool sections' }).getByRole('tab', { name: new RegExp('^' + n + '( \\(|$)') });
const setup = async (name) => {
  await p.getByRole('link', { name: /^Setup/ }).first().click(); await w(900);
  await p.getByRole('tab', { name, exact: true }).first().click(); await w(1200);
};
const home = (q = '') => p.goto('http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset' + q, { waitUntil: 'networkidle' });
const row = async (name) => p.locator('tr', { hasText: name }).first();

// 1. Pool tab: no Kept runner wording, the switch is On at first (LOOK419, D781: the Persistent runners setting left the Pool tab, crsp sizes runners itself)
await home(); await w(1000);
await setup('Pool');
let t = await main();
ok(!/Kept runner/i.test(t) && !/Persistent runners\b.*(Number|Largest job)/.test(t), 'Pool tab: no Kept runner, no runner size or count setting (D781)');
const sw = p.getByRole('switch', { name: 'Public repositories' });
ok((await sw.getAttribute('aria-checked')) === 'true', 'Public repositories starts On');
// 2. Repositories with the switch On: tabs Private, Public, Issues last; aboutme (public) can be turned on
const rtab = (n) => p.getByRole('tablist', { name: 'Repositories sections' }).getByRole('tab', { name: new RegExp('^' + n + '( \\d+)?$') });
const goRepos = async (which) => { await setup('Repositories'); if (which) { await rtab(which).click(); await w(900); } };
await goRepos();
const tabNames = await p.getByRole('tablist', { name: 'Repositories sections' }).getByRole('tab').allInnerTexts();
console.log('TABS', tabNames.join(' | '));
ok(/^Private \d+$/.test(tabNames[0]) && /^Public \d+$/.test(tabNames[1]) && /Issues/.test(tabNames[2]) && tabNames.length === 3, 'tabs: Private N, Public N, Issues last');
ok(!/tab=/.test(p.url()) && (await rtab('Private').getAttribute('aria-selected')) === 'true', 'Private is the default, no ?tab');
t = await main();
ok(await row('moobable').then(x => x.count()) === 1 && await row('aboutme').then(x => x.count()) === 0, 'Private tab lists private repositories only');
await rtab('Public').click(); await w(900);
ok(/tab=public/.test(p.url()), 'Public tab is in the address: ' + p.url());
let r = await row('aboutme');
ok(await r.count() === 1, 'aboutme is on the Public tab');
t = await r.innerText();
ok(/Not using the pool/.test(t) && !/Public, off/.test(t), 'switch On: aboutme reads Not using the pool');
ok(await r.getByRole('button', { name: /^Turn on/ }).count() === 1 && !(await r.getByRole('button', { name: /^Turn on/ }).isDisabled()), 'switch On: Turn on is live');
ok(!/Public repositories are off\./.test(await main()), 'switch On: no off line on the Public tab');
// 3. Pool tab: switch Off
await setup('Pool');
await sw.click(); await w(600);
await p.getByRole('button', { name: 'Turn off', exact: true }).click(); await w(1200);
ok((await sw.getAttribute('aria-checked')) !== 'true', 'switch is Off');
// 4. Repositories with the switch Off
await goRepos('Public');
r = await row('aboutme');
t = await r.innerText();
ok(/Public, off/.test(t), 'switch Off: aboutme State is Public, off');
const turnOn = r.getByRole('button', { name: /^Turn on/ });
ok(await turnOn.count() === 1 && await turnOn.isDisabled(), 'Turn on is a disabled button');
ok(await r.getByRole('link', { name: /Change in Pool/ }).count() === 0 && !/Change in Pool/.test(t), 'the row itself is short: no link, the reason is not drawn');
t = await main();
ok((await p.getByRole('link', { name: 'Change in Pool configuration' }).count()) === 1, 'the link is there once, above the list');
ok(/Public repositories are off\. Change in Pool configuration/.test(t.replace(/\n+/g, ' ')), 'one line: Public repositories are off. Change in Pool configuration');
for (const n of ['wc26-sticker-tracker', 'lan-link']) ok(/Public, off/.test(await row(n).then(x => x.innerText())), n + ' reads Public, off');
const hPublic = (await (await row('aboutme')).boundingBox()).height;
await p.getByRole('button', { name: /^Not using the pool/ }).first().click().catch(async () => { await p.getByText('Not using the pool', { exact: true }).first().click(); }); await w(700);
ok(await (await row('aboutme')).count() === 1, 'State filter Not using the pool lists aboutme');
await p.screenshot({ path: 'look408-public.png', fullPage: true });
await p.setViewportSize({ width: 360, height: 900 }); await w(500);
ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no overflow at 360');
await p.screenshot({ path: 'look408-public-360.png', fullPage: true });
await p.setViewportSize({ width: 1300, height: 1100 }); await w(500);
// Private tab: same row height, own list, tab in the address, Back
await rtab('Private').click(); await w(900);
ok(!/tab=/.test(p.url()), 'Private tab has no ?tab');
t = await row('moobable').then(x => x.innerText());
ok(!/Public/.test(t), 'a private repository is untouched');
const hPrivate = (await (await row('moobable')).boundingBox()).height;
console.log('ROW HEIGHTS', hPublic, hPrivate);
ok(Math.abs(hPublic - hPrivate) <= 2, 'a public row is as high as a private row (one line)');
await p.screenshot({ path: 'look408-private.png', fullPage: true });
await p.goBack(); await w(900);
ok(/tab=public/.test(p.url()) && (await rtab('Public').getAttribute('aria-selected')) === 'true', 'Back returns to the Public tab');
await rtab('Issues').click(); await w(900);
ok(/\/issues/.test(p.url()), 'Issues tab opens');
await rtab('Public').click(); await w(900);
// 5. The link opens the Pool tab
await p.getByRole('link', { name: 'Change in Pool configuration' }).first().click(); await w(1200);
ok(/\/pool\/configuration$/.test(p.url().split('?')[0]), 'the link opens the Pool tab: ' + p.url());
ok((await p.getByRole('switch', { name: 'Public repositories' }).getAttribute('aria-checked')) !== 'true', 'the switch there is Off');
// 6. Repository page while Off
await p.goto('http://127.0.0.1:5291/pool/repositories/luis-mc/aboutme?layout=terminal&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await w(1500);
t = await main();
ok(/Public repositories are off/.test(t) && await p.getByRole('link', { name: 'Change in Pool configuration' }).count() >= 1, 'repository page: reason and link');
ok(await p.getByRole('button', { name: 'Turn on', exact: true }).first().isDisabled(), 'repository page: Turn on disabled');
// 7. Switch On again (from the link's page), then the list
await home('&x=2'); await w(800);
await setup('Pool');
await p.getByRole('switch', { name: 'Public repositories' }).click(); await w(600);
const askOn = p.getByRole('button', { name: 'Turn on', exact: true }); await askOn.click(); await w(1200);
await goRepos('Public');
r = await row('aboutme'); t = await r.innerText();
ok(/Not using the pool/.test(t) && await r.getByRole('button', { name: /^Turn on/ }).count() === 1 && !(await r.getByRole('button', { name: /^Turn on/ }).isDisabled()), 'switch On again: Turn on is live');

// 8. Persistent runners on Pool, Help, Add machine
await setup('Pool');
t = await main();
await p.screenshot({ path: 'look408-persistent.png', fullPage: true });
ok(!/kept runner/i.test(t), 'Pool tab: no kept runner text');
await p.getByRole('link', { name: /^Help/ }).last().click({ force: true }); await w(1500);
t = await main();
console.log('HELP', p.url(), t.length);
ok(!/kept runner/i.test(t), 'Help: no kept runner text');
for (const topic of [/persistent runners/i, /AWS machines/]) {
  const link = p.getByText(topic).first();
  if (await link.count()) { await link.click({ force: true }); await w(800); t = await main(); ok(!/kept runner/i.test(t) && !/Cloud machine/.test(t), 'Help topic ' + topic + ': no kept runner or Cloud machine'); }
  else console.log('NOTE no help link', String(topic));
}
// LOOK419 (LOOK417, F5: Where is gone; the AWS machine is a row of the Find list, and its Config step names the Persistent AWS machine)
await p.goto('http://127.0.0.1:5291/pool/machines/add?layout=terminal&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await w(1200);
if (await p.getByRole('button', { name: 'Allow scanning' }).count()) { await p.getByRole('button', { name: 'Allow scanning' }).click(); await w(800); }
// LOOK421 (N9): the AWS row joins the list when the scan has ended, so wait for it.
await p.getByRole('row', { name: /AWS machine/ }).first().waitFor({ timeout: 30000 }).catch(() => undefined);
t = await main();
ok(/AWS machine/.test(t) && !/Cloud machine/.test(t) && !/kept runner/i.test(t), 'Add a machine: the AWS machine is a row of the list, no Cloud machine');

// 9. AWS: no account and the place off: tab disabled. Connect from Add a machine: tab open.
await home('&aws=new'); await w(900);
await setup('Pool');
ok((await tab('AWS').getAttribute('aria-disabled')) === 'true', 'no account, AWS off: AWS tab disabled');
ok(/Connect an AWS account, or turn on AWS in Where jobs run/.test((await tab('AWS').getAttribute('title')) ?? ''), 'the tab says why');
await p.getByRole('link', { name: /^Setup/ }).first().click(); await w(700);
await p.getByRole('tab', { name: 'Machines', exact: true }).first().click(); await w(800);
await p.getByText(/Add a machine/).first().click(); await w(1000);
if (await p.getByRole('button', { name: 'Allow scanning' }).count()) { await p.getByRole('button', { name: 'Allow scanning' }).click(); await w(800); }
await p.getByRole('row', { name: /AWS machine/ }).getByRole('button', { name: /^Pick/ }).click(); await w(900);
await p.getByRole('button', { name: /^Next/ }).click(); await w(900);
t = await main();
ok(/Persistent AWS machine/.test(t) && !/Cloud machine/.test(t), 'AWS Config step: Persistent AWS machine, no Cloud machine');
ok(/No AWS account is connected yet/.test(t) && !/turn AWS on/i.test(t), 'Add machine Config: connect here, no "turn AWS on first"');
await p.getByLabel('Role ARN').fill('arn:aws:iam::123456789012:role/crsp-overflow');
await p.getByRole('button', { name: 'Connect AWS' }).click(); await w(1500);
t = await main();
ok(!/No AWS account is connected yet/.test(t), 'account connected from Add a machine');
await p.screenshot({ path: 'look408-aws-connect.png', fullPage: true });
await setup('Pool');
ok((await tab('AWS').getAttribute('aria-disabled')) !== 'true', 'AWS tab enabled after connecting, AWS still off');
await tab('AWS').click(); await w(1200);
t = await main();
ok(/AWS is off in Where jobs run, so no job goes to it/.test(t) && /Add a Persistent AWS machine/.test(t), 'AWS tab opens: place off note and the Persistent AWS machine link');

console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
