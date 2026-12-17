// LOOK446 (owner #414; D812, D813, D814): First run is a checklist of three lines and a guide bar on the app's own pages; Connect GitHub is the one
// step done on /setup. LOOK447 (owner #415, #416): no struck-through tab; a place that is off has a normal tab and a Note at the top of its page.
// Every page is reached by clicks from the first screen. Needs the review server on 5291 (never started here). Run: node look446-walk.mjs
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 600000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const BASE = 'http://127.0.0.1:5291';
const FIRST = BASE + '/?preset=firstrun&scheme=tokyo-night&crt=off';
const W = (p, n = 900) => p.waitForTimeout(n);
const main = async (p) => (await p.evaluate(() => (document.querySelector('main') ?? document.body).innerText)).replace(/\s+/g, ' ');
const all = async (p) => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const primaries = (p) => p.evaluate(() => [...document.querySelectorAll('[data-kind="primary"]')].filter((e) => e.offsetParent !== null && !e.disabled && e.getAttribute('aria-disabled') !== 'true').map((e) => e.innerText.trim()));
const click = async (p, loc, n = 1100) => { await loc.first().click(); await W(p, n); };
const path = (p) => new URL(p.url()).pathname;

// LOOK448 (#417, #418), LOOK449 (recording 07:41): the runs the first run creates open their own page, from Turn on's Done, Board and History.
const afterTurnOn = async (p) => {
  console.log('--- after Turn on: mobile-apps');
  await click(p, p.getByRole('checkbox', { name: /Select luis-mc\/mobile-apps/ }), 500);
  await click(p, p.getByRole('button', { name: 'Next', exact: true }), 1800);
  await click(p, p.getByRole('button', { name: /^Turn on( 1 repository)?$/ }), 1000);
  for (let i = 0; i < 40; i++) { await W(p, 1000); if (await p.getByRole('button', { name: 'Run a test job now' }).count()) break; }
  await click(p, p.getByRole('button', { name: 'Run a test job now' }).first(), 1200);
  await W(p, 1500);
  // LOOK448: while it is running, the button opens that job
  for (let i = 0; i < 20; i++) { if (/First job.*Running/.test(await main(p))) break; await W(p, 500); }
  await click(p, p.getByText('Open in Pool', { exact: true }), 1800);
  let t = await main(p);
  ok(/\/runs\/\d+\/jobs\/\d+/.test(path(p)), 'LOOK448: Open in Pool opens the job page: ' + path(p));
  ok(!/Could not load|No such/.test(t) && /crsp test job/.test(t), 'LOOK448: the job page shows the test job: ' + t.slice(0, 160));
  const jobUrl = path(p);
  // The job ends while its page is open; the page stays (and a reload of it opens the same job).
  await W(p, 11000);
  await p.reload({ waitUntil: 'networkidle' }); await W(p, 1500);
  t = await main(p);
  ok(path(p) === jobUrl && !/Could not load|No such/.test(t), 'LOOK448: the ended job opens at the same address, also after a reload: ' + path(p));
  // Board and History, by clicks, wait for the merged pull request's run
  const lit = (name) => p.evaluate((n) => [...document.querySelectorAll('[role="tab"][aria-selected="true"]')].map((e) => e.innerText.trim()).includes(n), name);
  for (const tabName of ['Board', 'History']) {
    for (let i = 0; i < 40; i++) {
      await click(p, p.getByRole('link', { name: /^Pool/ }).or(p.getByRole('tab', { name: /^Pool/ })), 500).catch(() => {});
      await click(p, p.getByRole('tab', { name: tabName, exact: true }), 1200);
      if (/Merge pull request #\d+ from crsp\/switch-to-crsp-runners/.test(await main(p))) break;
      await W(p, 2000);
    }
    for (const title of [/crsp test job/, /Merge pull request #\d+ from crsp\/switch-to-crsp-runners/]) {
      const link = p.getByRole('link', { name: title }).first();
      if (!(await link.count())) { ok(false, `${tabName}: has a row ${title}`); continue; }
      await click(p, link, 1800);
      t = await main(p);
      ok(!/Could not load the run|No such run/.test(t) && /\/runs\//.test(path(p)), `LOOK449: from ${tabName}, ${title} opens its run page: ` + path(p) + ' ' + t.slice(0, 120));
      ok(await lit(tabName), `LOOK449: ${tabName} stays lit on the run page`);
      await p.goBack(); await W(p, 1200);
    }
  }
};

const walk = async (width) => {
  console.log('--- First run at', width);
  const p = await b.newPage({ viewport: { width, height: width > 500 ? 1100 : 900 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(FIRST, { waitUntil: 'networkidle' }); await W(p, 1500);
  let t = await main(p);
  ok(path(p) === '/setup', 'fresh first run opens on /setup');
  ok(/Connect GitHub/.test(t) && /Add machines/.test(t) && /Turn on a repository/.test(t), 'D812: the checklist has three lines');
  ok(!/This PC\b.*is in the pool/.test(t) && await p.getByRole('heading', { name: 'This PC' }).count() === 0, 'D814: This PC is not a line');
  ok(/Add machines This waits for Connect GitHub/.test(t) && /Turn on a repository This waits for Add machines/.test(t), 'D812: later lines are locked and say what they wait for');
  ok(await p.locator('.ds-wizard').count() === 1, 'D812: one wizard on the page (Connect GitHub), none for machines or Turn on: ' + await p.locator('.ds-wizard').count());
  ok(!/First run: step/.test(await all(p)), 'no guide bar over the checklist itself');
  let pr = await primaries(p);
  ok(pr.length === 1, 'one live primary on the checklist: ' + JSON.stringify(pr));
  ok(await noOverflow(p), `no overflow at ${width}`);
  await p.screenshot({ path: `look446-fresh-${width}.png`, fullPage: true });
  await click(p, p.getByRole('button', { name: 'Next', exact: true }));
  await click(p, p.getByRole('button', { name: 'Create the App', exact: true }), 3000);
  t = await all(p);
  ok(path(p) === '/pool/machines/add', 'D813: after GitHub the user lands on Add a machine: ' + path(p));
  ok(/First run: step 2 of 3, add a machine\./.test(t), 'D812: guide bar says step 2 of 3, add a machine');
  ok(await p.locator('.ds-message', { hasText: 'First run: step 2' }).getByRole('button', { name: 'Add a machine' }).count() === 0 && await p.locator('.ds-message', { hasText: 'First run: step 2' }).getByRole('button', { name: 'Add a machine' }).count() === 0, 'bar has no button on the page it points to');
  ok(await p.locator('.ds-message', { hasText: 'First run: step 2' }).getByRole('link', { name: 'Open the checklist' }).count() === 1, 'bar has the link back to the checklist');
  pr = await primaries(p);
  ok(pr.length <= 1, 'one live primary on Add a machine: ' + JSON.stringify(pr));
  ok(await noOverflow(p), `no overflow on Add a machine at ${width}`);
  await p.screenshot({ path: `look446-add-${width}.png`, fullPage: true });
  // the Machines page, by clicks
  const menu = p.getByRole('link', { name: /^Setup/ });
  if (await menu.count()) await click(p, menu);
  else { await click(p, p.getByRole('button', { name: /^Menu/ }), 500); await click(p, p.getByRole('link', { name: /^Setup/ })); }
  await click(p, p.getByRole('tab', { name: /^Machines/ }).first());
  t = await main(p);
  ok(path(p) === '/pool/machines', 'Machines page by clicks: ' + path(p));
  ok(/Mini-PC \(this PC\)/.test(t) && /Taking jobs/.test(t), 'D814: This PC is a Ready row (Taking jobs) in the Machines list');
  const bar = p.locator('.ds-message', { hasText: 'First run: step 2' });
  ok(await bar.getByRole('button', { name: 'Add a machine' }).count() === 1, 'bar on Machines has its one button, Add a machine');
  pr = await primaries(p);
  ok(pr.length === 1 && pr[0] === 'Add a machine', 'one live primary on Machines: ' + JSON.stringify(pr));
  await p.screenshot({ path: `look446-machines-${width}.png`, fullPage: true });
  // the checklist, by the bar
  await click(p, bar.getByRole('link', { name: 'Open the checklist' }));
  t = await main(p);
  ok(path(p) === '/setup', 'checklist by the bar link');
  ok(/Connect GitHub GitHub is connected/.test(t) || /GitHub is connected/.test(t), 'line 1 done');
  ok(await p.getByRole('button', { name: 'Add a machine', exact: true }).count() === 1 && await p.getByRole('button', { name: 'I only use this PC', exact: true }).count() === 1, 'line 2 is current: its button and the only-This-PC choice');
  ok(/Turn on a repository This waits for Add machines/.test(t), 'line 3 locked');
  pr = await primaries(p);
  ok(pr.length === 1 && pr[0] === 'Add a machine', 'one live primary on the checklist: ' + JSON.stringify(pr));
  ok(await p.locator('.ds-wizard').count() === 0, 'no wizard embedded in /setup');
  await p.screenshot({ path: `look446-checklist2-${width}.png`, fullPage: true });
  await click(p, p.getByRole('button', { name: 'I only use this PC', exact: true }), 1500);
  t = await main(p);
  ok(/A machine is in the pool/.test(t) && await p.getByRole('button', { name: 'Turn on a repository', exact: true }).count() === 1, 'D814: This PC alone closes Add machines; Turn on a repository is current');
  pr = await primaries(p);
  ok(pr.length === 1 && pr[0] === 'Turn on a repository', 'one live primary: ' + JSON.stringify(pr));
  await click(p, p.getByRole('button', { name: 'Turn on a repository', exact: true }), 1800);
  ok(path(p) === '/pool/repositories/turn-on', 'Turn on page opened: ' + path(p));
  t = await all(p);
  ok(/First run: step 3 of 3, turn on a repository\./.test(t), 'bar says step 3 of 3');
  pr = await primaries(p);
  ok(pr.length <= 1, 'one live primary on Turn on: ' + JSON.stringify(pr));
  await p.screenshot({ path: `look446-turnon-${width}.png`, fullPage: true });
  if (width === 1300) await afterTurnOn(p);
  await p.close();
};
await walk(1300);
await walk(393);

// LOOK447: Where jobs run with GitHub-hosted off (the full demo: the Pool tab row)
for (const width of [1300, 393]) {
  console.log('--- Pool tabs at', width);
  const p = await b.newPage({ viewport: { width, height: 1000 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(BASE + '/?scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await W(p, 1200);
  const menu = p.getByRole('link', { name: /^Setup/ });
  if (await menu.count()) await click(p, menu);
  else { await click(p, p.getByRole('button', { name: /^Menu/ }), 500); await click(p, p.getByRole('link', { name: /^Setup/ })); }
  await click(p, p.getByRole('tab', { name: /^Pool$/ }).first());
  await click(p, p.getByRole('tab', { name: 'Where jobs run', exact: true }));
  const struck = await p.evaluate(() => [...document.querySelectorAll('[role="tab"]')].filter((e) => getComputedStyle(e).textDecorationLine.includes('line-through') || e.hasAttribute('data-disabled')).map((e) => e.innerText));
  ok(struck.length === 0, 'LOOK447: no struck-through or disabled tab: ' + JSON.stringify(struck));
  await click(p, p.getByRole('tab', { name: 'GitHub-hosted runners', exact: true }), 1200);
  const t = await main(p);
  ok(/hosted/.test(path(p)), 'GitHub-hosted tab opens: ' + path(p));
  ok(/GitHub-hosted runners are off in Where jobs run, so no job goes to them\./.test(t), 'LOOK447: the page starts with the Note: ' + t.slice(0, 200));
  ok(await p.getByRole('button', { name: 'Open Where jobs run' }).count() === 1, 'the Note has Open Where jobs run');
  await click(p, p.getByRole('tab', { name: 'AWS', exact: true }), 1200);
  ok(await p.getByRole('button', { name: 'Open Where jobs run' }).count() >= 1, 'AWS tab: same pattern');
  await p.screenshot({ path: `look447-tabs-${width}.png`, fullPage: true });
  await p.close();
}
clearTimeout(dog);
await b.close();
console.log(fails ? `FAILS ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);
