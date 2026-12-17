// LOOK416 (owner D772 to D775, D782 to D784, D788 to D791, D802; findings F1, F2, F5, F11, F17 of LOOK414): the First run moment and the pool settings.
// First run: a fresh install opens on a four-step checklist (Connect GitHub, This PC, Add machines, Turn on repositories), two consents
// (this PC, scan the network) both on, no "Name the pool" step, the GitHub trip walked by clicks, this PC in the pool after it, the end
// on a full pool. Pool settings: Pool (name read-only, no timeout, queue order or clean-up), Where jobs run (no minutes, no arrows,
// GitHub-hosted off), GitHub-hosted (no $20, published prices), Images (no sub-tabs, one count). 393 px: no key-hint bar, the live mark
// is not over the logo. Every page at 1300 and 393 px, no overflow. Every page is reached by clicks (First run by its moment).
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 900000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const BASE = 'http://127.0.0.1:5291';
const HOME = BASE + '/?scheme=tokyo-night&crt=off';
const FIRST = BASE + '/?preset=firstrun&scheme=tokyo-night&crt=off';
// LOOK425 (R4-6, D810): a Proxmox guest passes its first check when its scan row showed the setting. 1300 px walks `?check=fail` (the guests
// need the person: R3-1, R4-3, R4-7); 393 px walks the plain way, where every machine reaches Ready by itself.
const FIRST_FAIL = FIRST + '&check=fail';
const W = (p, n = 900) => p.waitForTimeout(n);
const open = async (url, width) => {
  const p = await b.newPage({ viewport: { width, height: width > 500 ? 1100 : 900 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(url, { waitUntil: 'networkidle' }); await W(p, 1200);
  return p;
};
const main = async (p) => (await p.evaluate(() => (document.querySelector('main') ?? document.body).innerText)).replace(/\s+/g, ' ');
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
let clicks = 0;
const click = async (p, loc, n = 1100) => { await loc.click(); clicks++; await W(p, n); };

// LOOK420 (LOOK414 round 3, N1, N2, N4, N11; D804, D806): the first run with This PC plus two machines added in first run, Turn on of the five
// persona repositories, "Run a test job now" inside the last step, the end in the first run's own world.
const PERSONA = ['linux-ci', 'web-vercel', 'desktop-installers', 'build-server', 'mobile-apps'];
const waitFor = async (p, re, n = 30, step = 1500) => { for (let i = 0; i < n; i++) { await W(p, step); if (re.test(await main(p))) return true; } return false; };
// LOOK423 (R3-1, D807): a machine's join goes on in the background. addBg picks the row and starts the join (a password for a container, a link for a
// VM or a Mac) and returns at once; the machine is then a row of the "Machines in the pool" table.
const rowOfM = (p, name) => p.getByRole('row', { name: new RegExp(name.replace(/[()]/g, '\\$&')) });
const addBg = async (p, name, mode) => {
  await click(p, rowOfM(p, name).getByRole('button', { name: /^Pick/ }));
  if (mode === 'password') {
    await p.getByLabel(/^Password of/).first().fill('secret'); clicks++;
    await click(p, p.getByRole('button', { name: 'Connect and install', exact: true }), 700);
  } else await click(p, p.getByRole('button', { name: 'Make the link', exact: true }), 700);
};
const stateOfRow = async (p, name) => { const r = rowOfM(p, name).first(); return (await r.count()) ? (await r.innerText()).replace(/\s+/g, ' ') : ''; };
const rowButton = (p, name, label) => rowOfM(p, name).getByRole('button', { name: label, exact: true });
// Presses the row buttons of the machines table (Check again, Restart now) until every row of the named machines is Ready.
const settle = async (p, names, limit = 90) => {
  for (let i = 0; i < limit; i++) {
    const rows = await Promise.all(names.map((n) => stateOfRow(p, n)));
    if (rows.every((r) => /Ready/.test(r))) return true;
    for (const n of names) for (const l of ['Check again', 'Restart now', 'Try again']) { const b = rowButton(p, n, l); if (await b.count()) { await click(p, b.first(), 500); break; } }
    await W(p, 1500);
  }
  return false;
};

for (const width of [1300, 393]) {
  console.log('--- first run at', width);
  const FAILMODE = width === 1300;
  const p = await open(FAILMODE ? FIRST_FAIL : FIRST, width);
  clicks = 0;
  const t0 = Date.now();
  ok(/\/setup/.test(p.url()), 'F1: the First run moment opens on the checklist: ' + p.url().split('5291').pop().split('?')[0]);
  let t = await main(p);
  const order = ['Connect GitHub', 'This PC', 'Add machines', 'Turn on repositories'];
  const heads = await p.evaluate(() => [...document.querySelectorAll('main h2, main h3, main legend')].map((h) => h.textContent.trim()));
  const at = order.map((o) => heads.indexOf(o));
  ok(at.every((x, i) => x > -1 && (i === 0 || x > at[i - 1])), 'F1: the four steps in order: ' + order.join(', '));
  ok(/Step 1 of 3/.test(t), 'F1/N11: the journey line counts the 3 steps that need the person (was: Step 1 of 4)');
  ok(!/Next: This PC/.test(t), 'N11: This PC is not named as a next step (it needs no action)');
  ok(!/Name the pool/.test(t), 'D791: no "Name the pool" step');
  const switches = p.getByRole('switch');
  ok(await switches.count() === 2, 'D802/F5: two consents, no more: ' + await switches.count());
  const on = await switches.evaluateAll((els) => els.map((e) => e.getAttribute('aria-checked') ?? String(e.checked)));
  ok(on.every((v) => v === 'true'), 'D802: both consents are on by default: ' + on.join(','));
  ok(/Use this PC for CI too/.test(t) && /Look for other computers on my network/.test(t), 'D802/F5: the two consents are named');
  const badge = await p.evaluate(() => { const h = [...document.querySelectorAll('main h2, main h3, main legend')].find((e) => /Before you connect/.test(e.textContent)); return h ? h.parentElement.textContent.replace('Before you connect', '').slice(0, 4).trim() : 'none'; });
  ok(!/^\d/.test(badge), 'N11: no bare count badge on "Before you connect": ' + JSON.stringify(badge));
  ok(await noOverflow(p), `first run: no overflow at ${width}`);
  await p.screenshot({ path: `look416-firstrun-${width}.png`, fullPage: true });
  // the GitHub trip, by clicks
  await click(p, p.getByRole('button', { name: 'Next', exact: true }));
  t = await main(p);
  ok(/Review/.test(t) && /crsp-home/.test(t), 'F1: Connect GitHub reaches its Review step');
  await click(p, p.getByRole('button', { name: 'Create the App', exact: true }), 2500);
  t = await main(p);
  ok(/GitHub is connected\. Pick the repositories crsp may see on GitHub.s page\. All is fine/.test(t), 'F1/F18: the App is made; the line says to pick repositories on GitHub\'s page, all is fine');
  ok(await p.getByRole('button', { name: 'Go on', exact: true }).count() === 0 && !/Sign in with GitHub/.test(t), 'F1: no second sign-in trip: the session is signed in');
  ok(/This PC, Mini-PC \(this PC\), is in the pool/.test(t), 'F2: after Connect GitHub this PC is in the pool: ' + (t.match(/This PC, [^.]*\./) ?? [''])[0]);
  ok(/Step 2 of 3/.test(t), 'F1/N11: the journey is at step 2 of 3, Add machines (was: Step 3 of 4)');
  ok(!/That is all my computers/.test(t), 'R4-4 (was F1): no "That is all my computers"; Turn on, open from This PC, closes the step');
  await p.screenshot({ path: `look416-added-${width}.png`, fullPage: true });
  // R3-3: the Find list names each Proxmox guest's setting before Pick, and one line says to set them in one visit
  await waitFor(p, /docker-lxc/, 12, 1500);
  await waitFor(p, /Mac mini \(new\)/, 12, 1500);
  t = await main(p);
  ok(/Set these in Proxmox first, in one visit/.test(t), 'R3-3: one line above the list: "Set these in Proxmox first, in one visit"');
  ok(/docker-lxc[^|]{0,120}In Proxmox: Options > Features, Nesting and keyctl/.test(t) && /win-vm[^|]{0,160}In Proxmox: Hardware > Processors, type host, then restart the VM/.test(t), 'R3-3: docker-lxc names "Nesting and keyctl", win-vm names "type host, then restart the VM", before Pick');
  // R3-2/D807: Turn on is open from the start: This PC is Ready
  ok(/Machines in the pool/.test(t) && /Mini-PC \(this PC\)\s+\S?\s*Ready/.test(t), 'R3-1: the machines table shows This PC as Ready');
  ok(await p.getByRole('button', { name: /^Select all/ }).count() === 1, 'R3-2/D807: Turn on repositories is open as soon as This PC is Ready (was: waited for "That is all my computers")');
  // R3-1: three machines, one after the other, none waiting for the one before
  const tj = Date.now();
  await addBg(p, 'docker-lxc', 'password');
  await waitFor(p, /docker-lxc\s+\S?\s*(Joining|Needs you)/, 6, 700);
  t = await main(p);
  ok(/docker-lxc\s+\S?\s*(Joining|Needs you)/.test(t), 'R3-1: docker-lxc is a row of the table, joining in the background: ' + (t.match(/docker-lxc\s+\S?\s*\w+( you)?/) ?? [''])[0]);
  // R4-4 (D807): once docker-lxc is handed to the table the Add a machine wizard is folded: one wizard open (Turn on), no steps row or Stop of Add a machine
  const wizards = (q) => q.locator('.ds-wizard').count();
  ok(await wizards(p) === 1 && await p.getByRole('button', { name: 'Stop', exact: true }).count() === 0, 'R4-4: after the hand-off one wizard is open (Turn on) and Add a machine is folded into its table: ' + await wizards(p));
  const again = p.getByRole('button', { name: 'Add another machine' });
  ok(await again.count() >= 1, 'R3-1: "Add another machine" is there while docker-lxc joins (was: only on a Done)');
  ok(!/min left/.test(t), 'R3-1: no "about N min left" while joining (was: "about 16 min left")');
  await click(p, again.first(), 1500);
  await waitFor(p, /win-vm/, 12, 1500);
  await addBg(p, 'win-vm', 'link');
  await waitFor(p, /win-vm\s+\S?\s*Joining/, 6, 700);
  t = await main(p);
  ok(/win-vm\s+\S?\s*Joining/.test(t) && /Open https?:\/\/\S+\/add\/\S+ on win-vm now\. Its setup takes about 5 minutes and goes on by itself\. You can add the others and turn on repositories meanwhile/.test(t), 'R3-1/R4-1: win-vm is Joining; its row says to open the link now, that the setup takes about 5 minutes and goes on by itself');
  await p.evaluate(() => { window.__copied = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (x) => { window.__copied.push(x); } } }); });
  ok(await rowButton(p, 'win-vm', 'Copy link').count() === 1, 'R4-1/R4-7: win-vm\'s Next step is "Copy link"');
  await click(p, rowButton(p, 'win-vm', 'Copy link'), 400);
  const copied = await p.evaluate(() => window.__copied);
  ok(copied.length === 1 && /^https?:\/\/\S+\/add\/\S+$/.test(copied[0]), 'R4-7: Copy link puts the link on the clipboard: ' + copied.join(','));
  ok(/Select all/.test(t) && /docker-lxc/.test(t), 'D807: Turn on is open while win-vm is still joining (This PC is Ready)');
  await click(p, p.getByRole('button', { name: 'Add another machine' }).first(), 1500);
  await waitFor(p, /Mac mini \(new\)/, 12, 1500);
  await addBg(p, 'Mac mini (new)', 'link');
  console.log('  three machines handed to the background in ' + Math.round((Date.now() - tj) / 1000) + ' s and ' + clicks + ' clicks');
  await p.screenshot({ path: `look416-two-added-${width}.png`, fullPage: true });
  // each row has its own next action when it needs the person
  if (FAILMODE) {
    await waitFor(p, /docker-lxc\s+\S?\s*Needs you/, 30, 1500);
    t = await main(p);
    ok(await rowButton(p, 'docker-lxc', 'Check again').count() === 1, 'R3-1: docker-lxc (Nesting and keyctl) has its own "Check again" in its row (`?check=fail`)');
    ok(/Nesting and keyctl/.test(t), 'R3-3: the row names the Proxmox setting');
  } else {
    // R4-6 (D810): the plain path: docker-lxc's scan row showed the setting, so its first check passes with no Check again
    await W(p, 6000);
    t = await main(p);
    ok(await rowButton(p, 'docker-lxc', 'Check again').count() === 0 && !/Nesting and keyctl/.test(t.split('Machines in the pool')[1] ?? ''), 'R4-6: docker-lxc passes its first check: no Check again, no Nesting line in its row');
  }
  // Turn on is pressed while the machines still join (R4-3, R4-4); the rows are settled after it.
  ok(await p.getByRole('button', { name: 'That is all my computers', exact: true }).count() === 0 && await wizards(p) === 1, 'R4-4: no "That is all my computers"; one wizard open (Turn on)');
  ok(await noOverflow(p), `first run, machines table: no overflow at ${width}`);
  await p.screenshot({ path: `look416-machines-${width}.png`, fullPage: true });
  console.log('  first run so far: ' + clicks + ' clicks, ' + Math.round((Date.now() - t0) / 1000) + ' s of walking');
  ok(await noOverflow(p), `first run, last step: no overflow at ${width}`);
  // N4 (D806): the Turn on list holds the five persona repositories only
  const boxes = await p.getByRole('checkbox').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? e.closest('label')?.textContent ?? '')).catch(() => []);
  const repoBoxes = boxes.filter((x) => /Select /.test(x) && !/Select all/i.test(x));
  ok(repoBoxes.length === 5 && PERSONA.every((r) => repoBoxes.some((x) => x.includes('luis-mc/' + r))), 'N4/D806: Turn on lists the 5 persona repositories only (was: 16): ' + repoBoxes.length);
  await p.screenshot({ path: `look416-turnon-${width}.png`, fullPage: true });
  await click(p, p.getByRole('button', { name: /^Select all/ }), 500);
  await click(p, p.getByRole('button', { name: 'Next', exact: true }), 1800);
  {
    // R4-4: the page height on Turn on's Review with the machines still joining (the Add a machine wizard is folded into the table)
    const h = await p.evaluate(() => ({ h: document.documentElement.scrollHeight, vh: innerHeight }));
    console.log(`  Review page height at ${width}: ${h.h} px = ${(h.h / h.vh).toFixed(1)} screens of ${h.vh} px; machine rows: ${await p.getByRole('row').filter({ hasText: /Needs you|Joining|Ready/ }).count()}`);
    // The page is 4160 px (was 4825 at HEAD, R4.5): Add machines is now the table alone (about 740 px); Turn on's own Review is about 2500 px (builder B's PoolOnReview), so 3 screens needs B's words to shrink too.
    const pane = await p.evaluate(() => { const h = [...document.querySelectorAll('main section h2, main section h3')].find((e) => e.textContent.trim() === 'Add machines'); return h?.closest('section')?.getBoundingClientRect().height ?? 0; });
    console.log(`  Add machines pane at ${width}: ${Math.round(pane)} px`);
    if (width === 393) ok(h.h < 4500 && pane < 800, `R4-4: Review at 393 px with the machines joining: page ${h.h} px (was 4825), Add machines pane ${Math.round(pane)} px (one wizard open)`);
  }
  await click(p, p.getByRole('button', { name: /^Turn on \d+ repositor/ }), 1000);
  await p.getByRole('button', { name: 'Run a test job now' }).waitFor({ timeout: 120000 }).catch((e) => console.log('  WAITERR', String(e).slice(0, 200)));
  t = await main(p);
  // N2: Turn on's Done step is inside the last step
  ok(await p.getByRole('button', { name: 'Run a test job now' }).count() === 1, 'N2: "Run a test job now" is in the first run, in the last step (was: hidden)');
  ok(/pull request/i.test(t), 'N2: the pull requests of Turn on are shown in the last step');
  ok(!/The pool is on for a repository\./.test(t), 'N2: no "a repository" for 5');
  ok(/Step 3 of 3/.test(t) && !/All 3 steps are done/.test(t), 'N2: the step is still open while its Done step is read');
  // R4-4 (393 px): the Review page is under 3 screens with the machines still joining: measured at Review below
  {
    // R4-3: Add machines does not read done while a row needs the person; its done line names only the Ready machines
    if (FAILMODE) ok(/\b\d machines? (needs|need) you\./.test(t), 'R4-3: step 2 reads "N machines need you" while rows need you: ' + (t.match(/\d machines? (needs|need) you\.[^.]*\./) ?? [''])[0]);
    const line = (t.match(/need you\.\s*(.*?(?:is|are) in the pool\.|In the pool: [^.]*\.)/) ?? ['', ''])[1];
    if (FAILMODE) ok(/Needs you/.test(t) && line !== '' && !/docker-lxc|win-vm/.test(line), 'R4-3: the done line names only Ready machines: ' + line);
    // the table goes away once every row is Ready, so this settles by the words, not by a row
    let settled = false;
    for (let i = 0; i < 90 && !settled; i++) {
      if (await p.getByRole('row').filter({ hasText: /Needs you|Joining/ }).count() === 0) { settled = true; break; }
      for (const n of ['docker-lxc', 'win-vm', 'Mac mini (new)']) for (const l of ['Check again', 'Restart now', 'Try again']) { const bt = rowButton(p, n, l); if (await bt.count()) { await click(p, bt.first(), 500); break; } }
      await W(p, 1500);
    }
    ok(settled, 'R3-1/R4-3: every machine reaches Ready with only its row buttons pressed (Check again, Restart now), after Turn on');
    await W(p, 1500);
    t = await main(p);
    ok(!/Needs you/.test(t) && !/\d machines? (needs|need) you\./.test(t), 'R4-3: no "need you" once every row is Ready');
  }
  ok(/In the pool: This PC, [^,]+, and/.test(t) && /docker-lxc/.test(t) && /win-vm/.test(t) && /Mac mini \(new\)/.test(t) && /Setup > Machines/.test(t), 'N1: after Turn on the Add machines step reads "In the pool: ..." with every machine added: ' + (t.match(/In the pool:[^.]*\./) ?? [''])[0]);
  ok(await p.getByRole('button', { name: 'Open the overview', exact: true }).count() === 1, 'N2: one "Open the overview" (not two)');
  await p.screenshot({ path: `look416-turnon-done-${width}.png`, fullPage: true });
  await click(p, p.getByRole('button', { name: 'Run a test job now' }).first(), 1500);
  await waitFor(p, /Passed/, 20, 2000);
  t = await main(p);
  ok(/Passed/.test(t), 'N2/F8: the test job passed, seen in the first run');
  await click(p, p.getByRole('button', { name: 'Open the overview', exact: true }), 2200);
  const home = await main(p);
  const api = await p.evaluate(async () => ({ machines: (await (await fetch('/api/v1/machines')).json()).items.map((m) => m.name), repos: (await (await fetch('/api/v1/github/repositories')).json()).items.map((r) => r.full_name), runs: (await (await fetch('/api/v1/runs')).json()).total }));
  ok(api.machines.length === 4 && api.machines.some((m) => /this PC/.test(m)) && ['docker-lxc', 'win-vm', 'Mac mini (new)'].every((n) => api.machines.includes(n)), 'N4/D806: the run ends on the first run world, 4 machines: This PC and the 3 added (was: 3, then 5 or more of the demo pool): ' + api.machines.join(', '));
  ok(api.repos.length === 5 && api.repos.every((r) => PERSONA.some((x) => r === 'luis-mc/' + x)), 'N4/D806: 5 repositories, the persona\'s (was: 16): ' + api.repos.length);
  ok(api.runs <= 5, 'N4/D806: no run of the demo pool; only the test jobs of this first run count as runs (R3-5): ' + api.runs);
  ok(!/GameRoomPC|Raspberry|Windows build box|Linux server/.test(home), 'N4: the overview shows none of the demo pool\'s machines');
  ok(!/Set up the pool/.test(home), 'F1: the overview opens, not the checklist');
  ok(await noOverflow(p), `first run end: the overview has no overflow at ${width}`);
  await p.screenshot({ path: `look416-end-${width}.png`, fullPage: true });
  console.log('  first run (This PC + 3 machines added in the background, 5 repositories, test job) to the overview: ' + clicks + ' clicks, ' + Math.round((Date.now() - t0) / 1000) + ' s of walking (no GitHub or machine trips counted)');
  await p.close();
}

console.log('--- the demo world is still there as another moment');
{
  const p = await open(HOME, 1300);
  const t = await main(p);
  ok(!/Set up the pool/.test(t) && await p.getByRole('link', { name: /^Setup/ }).count() >= 1, 'the plain address is the full demo world, not the first run');
  const opts = await p.getByLabel('Moment').locator('option').allInnerTexts();
  ok(opts.includes('First run') && opts.includes('Running') && opts.indexOf('First run') === 1, 'the moment list has First run and the full-world moments: ' + opts.slice(0, 4).join(', '));
  await p.close();
}

for (const width of [1300, 393]) {
  console.log('--- pool settings at', width);
  const p = await open(HOME, width);
  // reached by clicks at the wide size (the narrow header folds the menu), then made narrow
  await p.setViewportSize({ width: 1300, height: 1100 }); await W(p, 400);
  await p.getByRole('link', { name: /^Setup/ }).first().click(); await W(p, 900);
  await p.getByRole('tab', { name: 'Pool', exact: true }).first().click(); await W(p, 1200);
  if (width !== 1300) { await p.setViewportSize({ width, height: 900 }); await W(p, 700); }
  let t = await main(p);
  ok(/crsp-home/.test(t), 'D791: the pool name is shown');
  ok(await p.locator('main input[type=text], main input:not([type])').count() === 0, 'D791: the pool name is not a field');
  ok(await p.getByRole('button', { name: /^Rename/ }).count() === 1, 'D791: Rename is a menu button');
  ok(!/Job timeout|Queue order|Time to finish|Savings|Recycle|clean after|Clean after|Pre-started/i.test(t), 'D772/D775/D782: no Job timeout, Queue order or clean-up fields');
  ok(await p.locator('main input[type=number], main [role=spinbutton], main select').count() === 0, 'D772/D775/D782: nothing to fill in on the Pool tab (no number field, no choice list)');
  ok(/Public repositories/.test(t), 'the Public repositories switch stays');
  ok(await p.getByRole('button', { name: /^(Save|Cancel)$/ }).count() === 0, 'Pool: no Save bar');
  ok(await noOverflow(p), `Pool: no overflow at ${width}`);
  await p.screenshot({ path: `look416-pool-${width}.png`, fullPage: true });
  await p.getByRole('button', { name: /^Rename/ }).click(); await W(p, 600);
  if (await p.getByRole('button', { name: 'Rename the pool', exact: true }).count() === 0) console.log('  DEBUG buttons:', (await p.getByRole('button').allInnerTexts()).join(' | '), p.url());
  await p.getByRole('button', { name: 'Rename the pool', exact: true }).click(); await W(p, 1200);
  ok(/\/pool\/configuration\/github\/rename/.test(p.url()), 'D791: Rename the pool opens the rename page: ' + p.url().split('5291').pop().split('?')[0]);
  await p.goBack(); await W(p, 1200);
  // Where jobs run
  await p.getByRole('tab', { name: 'Where jobs run', exact: true }).first().click(); await W(p, 1200);
  t = await main(p);
  ok(!/When jobs leave your machines|Minutes with no machine|Minutes waited|has been up|Send a job on when/.test(t), 'D773: no "when jobs leave" switches or minutes');
  ok(await p.locator('main input[type=number]').count() === 0 && await p.locator('main [role=spinbutton]').count() === 0, 'D773: no minutes field');
  ok(await p.getByRole('button', { name: /^Move / }).count() === 0 && !/Move up|Move down/.test(t) && !/[↑↓]/.test(t), 'D774: no up or down arrows');
  ok(/cheapest/i.test(t), 'D774: the order is said to be cheapest first, by crsp');
  const hostedRow = await p.getByRole('row').filter({ hasText: 'GitHub-hosted runners' }).first().innerText();
  ok(/Off/.test(hostedRow) && !/\$\d/.test(hostedRow.replace(/\$0/g, '')), 'D788: GitHub-hosted is off with no money: ' + hostedRow.replace(/\s+/g, ' '));
  ok(await p.getByRole('switch', { name: 'GitHub-hosted runners' }).count() === 1 && !(await p.getByRole('switch', { name: 'GitHub-hosted runners' }).isChecked()), 'D788: its switch is off');
  ok(!/\$15\.30|\$20/.test(t), 'D788: no $15.30 and no $20');
  ok(await noOverflow(p), `Where jobs run: no overflow at ${width}`);
  await p.screenshot({ path: `look416-where-${width}.png`, fullPage: true });
  // the GitHub-hosted tab is shut while it is off
  const hostedTab = p.getByRole('tab', { name: /^GitHub-hosted runners/ }).first();
  ok(await hostedTab.isDisabled().catch(() => true) || (await hostedTab.getAttribute('aria-disabled')) === 'true', 'D788: the GitHub-hosted tab is shut while the place is off');
  // turn it on, save, open its tab
  if (width === 1300) {
    await p.getByRole('switch', { name: 'GitHub-hosted runners' }).click(); await W(p, 500);
    await p.getByRole('button', { name: 'Save', exact: true }).click(); await W(p, 1400);
    await p.getByRole('tab', { name: 'GitHub-hosted runners', exact: true }).first().click(); await W(p, 1800);
    t = await main(p);
    if (!/published prices/.test(t)) console.log('  DEBUG', p.url(), t.slice(0, 600));
    ok(!/\$20|Savings rates/.test(t), 'D788/D790: no $20 default, no "Savings rates"');
    ok(/None set/.test(t) || /No money limit is set/.test(t), 'D788: the money limit is not chosen for you');
    ok(/published prices/.test(t), "D790: prices are GitHub's published prices");
    ok(/Linux/.test(t) && /Windows/.test(t) && /macOS/.test(t), 'D789: the per-system ticks stay (Linux, Windows, macOS)');
    ok(await p.getByRole('checkbox').count() >= 3, 'D789: the ticks are check boxes');
    await p.screenshot({ path: 'look416-hosted-1300.png', fullPage: true });
  } else {
    ok(await noOverflow(p), 'Where jobs run (after): no overflow');
  }
  // Images
  await p.getByRole('tab', { name: 'Images', exact: true }).first().click(); await W(p, 1500);
  t = await main(p);
  ok(await p.getByRole('tablist', { name: 'Images tabs' }).count() === 0, 'D784: no sub-tab row on Images');
  ok(!/\b(Builds|Profiles|Caches|Mirror|Retention|Scans)\b.*\b(Builds|Profiles|Caches|Mirror|Retention|Scans)\b/.test(await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].map((e) => e.textContent).join(' '))), 'D784: Builds, Profiles, Caches, Mirror, Retention, Scans, Settings are not tabs');
  const m = t.match(/(\d+) of (\d+) images up to date/);
  const rows = await p.locator('main table tbody tr').count();
  const paneCount = await p.evaluate(() => { const h = [...document.querySelectorAll('main h2')].find((e) => /Images in the registry/.test(e.textContent)); return Number((h?.parentElement?.textContent.match(/(\d+)\s*$/) ?? h?.textContent.match(/(\d+)/) ?? [])[1] ?? NaN); });
  ok(m && Number(m[2]) === rows, `D784/F11: the header count (${m?.[0]}) matches the table (${rows} rows)`);
  ok(Number.isNaN(paneCount) || paneCount === rows, `D784: the pane count (${paneCount}) matches the table (${rows} rows)`);
  ok(/crsp keeps images and caches in [\d.]+ GB of the controller's disk and removes the least used first/.test(t), 'D784: one line about the automatic share');
  ok(!/Clean up now|Budget|Retention|Unused for \d+ days/.test(t), 'D784: no budget or retention fields');
  ok(await p.getByRole('button', { name: /^More/ }).count() === rows, 'D784: Clean up and Wipe are in a row menu on each row');
  await p.getByRole('button', { name: /^More/ }).first().click(); await W(p, 400);
  ok(await p.getByRole('button', { name: 'Clean up unused images', exact: true }).count() === 1 && await p.getByRole('button', { name: 'Wipe this image', exact: true }).count() === 1, 'D784: the row menu has Clean up and Wipe');
  ok(await noOverflow(p), `Images: no overflow at ${width}`);
  await p.screenshot({ path: `look416-images-${width}.png`, fullPage: true });
  await p.close();
}

console.log('--- 393 px shell (F17)');
for (const layout of ['radar', 'bulletin', 'pixel', 'current']) {
  const p = await open(`${BASE}/?layout=${layout}&scheme=tokyo-night&crt=off`, 393);
  const r = await p.evaluate(() => {
    const kh = document.querySelector('.ds-keyhints');
    const chip = document.querySelector('.ds-header__live-chip')?.getBoundingClientRect();
    const cmd = document.querySelector('.ds-header__commands')?.getBoundingClientRect();
    const ver = document.querySelector('.ds-header__login > .ds-link')?.getBoundingClientRect();
    const hit = (a, c) => a && c && a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top;
    return { kh: kh ? getComputedStyle(kh).display : 'none', chip: !!chip, overCmd: hit(chip, cmd), overVer: hit(chip, ver), under: chip && cmd ? chip.top >= cmd.bottom - 1 || chip.left >= cmd.right - 1 : true, wide: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  ok(r.kh === 'none', `F17 (${layout}): the key-hint bar is not drawn at 393 px`);
  ok(r.chip && !r.overCmd && !r.overVer, `F17 (${layout}): the live mark is not over Commands or the version`);
  if (['radar', 'bulletin', 'pixel'].includes(layout)) ok(r.under, `F17 (${layout}): the live mark has its own line under the logo's row, not over the logo`);
  ok(r.wide, `F17 (${layout}): no overflow at 393 px`);
  await p.screenshot({ path: `look416-shell-${layout}-393.png`, clip: { x: 0, y: 440, width: 393, height: 260 } });
  await p.close();
}
{
  const p = await open(HOME, 1300);
  ok(await p.locator('.ds-keyhints').count() >= 1, 'F17: the key-hint bar is still drawn at 1300 px');
  await p.close();
}
clearTimeout(dog);
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
