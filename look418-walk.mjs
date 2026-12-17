// LOOK418 (D779, D798, D799, D800; F8, F9, F14 to F16): Turn on has one story. Review lists the pull request, the public-repository setting
// and the secrets; Done names the pull request state and has "Run a test job now" with a live job; the repository page says the same sentence
// (moobable never reads "Nothing is left to do" beside its open issue); the five persona repositories show Xcode, the Android SDK, KVM and signing.
// Every page is reached by clicks from home. Turn on for a private repository (desktop-installers) and a public one (linux-ci), at 1300 and 393 px.
// LOOK422 (LOOK414 round 3, N3, N5, N6, N8, D781, D788, D805): the plan places jobs on the machines in the pool, the Review is lean (no "Your answers", one
// pull request table, one secrets sentence, no GitHub-hosted advice, no "add 1 persistent runner"), Done says what runs now and what runs after the merge,
// and "Merge them for me" merges what it can and falls back to "Open on GitHub". All five persona repositories are turned on in the full demo pool
// and in the first run's own pool (This PC, docker-lxc, Mac mini (new)), at 1300 and 393 px.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 1500000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const HOME = 'http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset';
const flat = (t) => t.replace(/\s+/g, ' ');
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const W = (p, n = 900) => p.waitForTimeout(n);
const txt = async (p) => { await p.waitForSelector('main', { timeout: 15000 }); return flat(await p.evaluate(() => document.querySelector('main')?.innerText ?? '')); };
let clicks = 0;
const click = async (loc, p) => { await loc.first().click(); clicks++; await W(p, 700); };

const toRepos = async (p, publicTab = false) => {
  await p.goto(HOME, { waitUntil: 'networkidle' }); await W(p, 1000);
  await p.setViewportSize({ width: 1300, height: 1100 }); await W(p, 400);
  await click(p.getByRole('link', { name: /^Setup/ }), p);
  await click(p.getByRole('tab', { name: 'Repositories', exact: true }), p); await W(p, 800);
  if (publicTab) await click(p.getByRole('tab', { name: /^Public/ }), p);
};
const goRepo = async (p, name) => {
  await toRepos(p);
  const link = p.getByRole('link', { name, exact: true });
  if (await link.count() === 0) await click(p.getByRole('tab', { name: /^Public/ }), p);
  await click(p.getByRole('link', { name, exact: true }), p); await W(p, 1200);
};
const tab = async (p, name) => { await p.getByRole('tablist', { name: 'Repository sections' }).getByRole('tab', { name }).click(); await W(p, 1000); };

const turnOn = async (width, name, pub) => {
  console.log('--- Turn on', name, 'at', width);
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  clicks = 0;
  await toRepos(p, pub);
  const row = p.locator('tr, li, [role=row]').filter({ has: p.getByRole('link', { name, exact: true }) });
  await click(row.getByRole('button', { name: /^Turn on/ }), p); await W(p, 1500);
  if (width !== 1300) { await p.setViewportSize({ width, height: 900 }); await W(p, 700); }
  let t = await txt(p);
  ok(/Pull requests/.test(t) && /Changes \d+ runs-on lines? to crsp's labels/.test(t), `${name}: Review lists the pull request`);
  ok(/once the pull requests are merged/.test(t), `${name}: Review says the jobs run once the pull requests are merged (was: "You merge it on GitHub")`);
  ok(!/Your answers|Recommended|persistent runner to add|add \d persistent runner/i.test(t), `${name}: Review has no "Your answers", no "Recommended", no runner to add (N5, D781)`);
  ok(!/Your code and workflows are not touched/.test(t), `${name}: no "code and workflows are not touched"`);
  ok(!/up to \d+ at once|\(\d+ medium\)/.test(t), `${name}: no "up to n at once" or "(n medium)"`);
  if (pub) {
    ok(/Public repositories/.test(t) && /runner group/.test(t) && /forks run on GitHub-hosted runners/.test(t), `${name}: Review says the org setting and the fork rule`);
    ok(new RegExp(`${name} is public\\.`).test(t), `${name}: Review names the public repository: "${name} is public." (N8, was: "This repository is public.")`);
  } else {
    ok(!/Public repositories/.test(t.replace(/Public repositories are off/g, '')), `${name}: private repository has no public pane`);
  }
  if (name === 'desktop-installers') {
    ok(/Secrets/.test(t) && /WINDOWS_SIGNING_CERT/.test(t) && /stay in GitHub/.test(t), `${name}: Review has a secrets line that says they stay in GitHub`);
    ok(/Xcode 16/.test(t), `${name}: Review names Xcode on the Mac`);
  }
  if (name === 'web-vercel') ok(!/Secrets/.test(t) || !/web-vercel uses/.test(t), `${name}: no secrets line for Vercel (F16)`);
  ok(await noOverflow(p), `${name}: Review no overflow at ${width}`);
  await p.screenshot({ path: `look418-review-${name}-${width}.png`, fullPage: true });
  // Apply
  await click(p.getByRole('button', { name: /^Turn on \d+ repositor/ }).or(p.getByRole('button', { name: /^Turn on$/ })), p);
  for (let i = 0; i < 40; i++) { await W(p, 1000); if (await p.getByRole('button', { name: 'Run a test job now' }).count()) break; }
  t = await txt(p);
  // LOOK424 (R3-10): the button is in its pane and again as the main button of the sticky bar, so two of each: was 1 (pane only)
  ok(await p.getByRole('button', { name: 'Run a test job now' }).count() >= 1, `${name}: Done has Run a test job now`);
  ok(await p.getByRole('button', { name: 'Merge them for me' }).count() >= 1, `${name}: Done has "Merge them for me" (D805)`);
  ok(/After (it is|they are) merged, \d+ jobs? runs? on the pool/.test(t) && !/\d+ jobs? runs? on the pool now/.test(t), `${name}: before the merge Done says what runs after it, never "runs on the pool now" (N6, F9)`);
  ok(/Open on GitHub/.test(t), `${name}: Done has "Open on GitHub" for the open pull request`);
  ok(!/Open the pool queue|Pool, Queue/.test(t), `${name}: no link to a Queue that does not exist`);
  ok(!/What now\?/.test(t), `${name}: no What now pane`);
  ok(!/Nothing is left to do/.test(t), `${name}: no "Nothing is left to do" while a pull request is open`);
  ok(await noOverflow(p), `${name}: Done no overflow at ${width}`);
  await click(p.getByRole('button', { name: 'Run a test job now' }), p);
  const seen = new Set();
  for (let i = 0; i < 25; i++) {
    t = await txt(p);
    for (const s of ['Queued', 'Running', 'Passed']) if (new RegExp(`First job.*${s}`).test(t)) seen.add(s);
    if (seen.has('Passed')) break;
    await W(p, 700);
  }
  ok(seen.has('Passed') && (seen.has('Queued') || seen.has('Running')), `${name}: the test job is seen moving to Passed: ${[...seen].join(',')}`);
  ok(/On [A-Za-z0-9 -]+/.test(t) && /Open in Pool/.test(t), `${name}: the job names its machine and links to Pool`);
  ok(await noOverflow(p), `${name}: first job no overflow at ${width}`);
  await p.screenshot({ path: `look418-done-${name}-${width}.png`, fullPage: true });
  // LOOK448 (owner #417, #418): the link opens the job's own page (was: Pool > Repositories filtered to the repository)
  await click(p.getByText('Open in Pool', { exact: true }), p); await W(p, 1000);
  t = await txt(p);
  ok(/\/runs\/\d+\/jobs\/\d+/.test(new URL(p.url()).pathname) && !/Could not load/.test(t), `${name}: Open in Pool opens the job page (LOOK448) ` + p.url());
  // The repository page tells the same story
  await goRepo(p, name);
  t = await txt(p);
  ok(/Pull request #\d+ is open/.test(t) || /merged/.test(t), `${name}: the repository sentence knows the pull request`);
  ok(!/Nothing is left to do/.test(t) || /merged/.test(t), `${name}: no "Nothing is left" while the pull request is open`);
  await tab(p, 'Setup steps');
  t = await txt(p);
  ok(/Pull request #\d+/.test(t), `${name}: Setup steps name the pull request`);
  await tab(p, 'Policy');
  t = await txt(p);
  ok(!/\bLabels\b/.test(t) && !/Runner groups/.test(t), `${name}: Policy has no Labels and no Runner groups`);
  ok(await p.locator('main input[type=text]').count() === 0, `${name}: Policy has no text field`);
  ok(/Override/.test(t) || await p.getByRole('button', { name: /Override/ }).count() > 0, `${name}: Policy has the Override row menus`);
  ok(await noOverflow(p), `${name}: Policy no overflow`);
  console.log(`clicks to Done + first job (${name}):`, clicks);
  await p.close();
};

// ONLY_FIVE=1 skips these single-repository sections and runs the five-repository ones only.
const full = !process.env.ONLY_FIVE;
// One story for runs-on on moobable (F9)
if (full) {
  console.log('--- moobable: one sentence');
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await goRepo(p, 'moobable');
  let t = await txt(p);
  ok(/1 thing needs you: .*CRSP_RUNS_ON_WINDOWS/i.test(t) || /needs you/.test(t), 'moobable: Overview counts the open issue');
  ok(!/Nothing is left to do/.test(t), 'moobable: Overview never says "Nothing is left to do"');
  ok(await p.getByRole('link', { name: 'Fix' }).count() > 0 || await p.getByRole('button', { name: 'Fix' }).count() > 0, 'moobable: a Fix button');
  await tab(p, 'Setup steps');
  t = await txt(p);
  ok(!/Set up\. Nothing to do\./.test(t), 'moobable: Setup steps do not say "Set up. Nothing to do."');
  ok(/CRSP_RUNS_ON_WINDOWS/.test(t), 'moobable: Setup steps show the issue');
  await p.close();
}

if (full) {
  await turnOn(1300, 'desktop-installers', false);
  await turnOn(393, 'desktop-installers', false);
  await turnOn(1300, 'linux-ci', true);
  await turnOn(393, 'linux-ci', true);
  await turnOn(1300, 'web-vercel', false);
}

// Personas: Xcode, Android SDK, KVM, signing (F14, F15)
if (full) {
  console.log('--- mobile-apps');
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await goRepo(p, 'mobile-apps');
  await tab(p, 'Jobs');
  const t = await txt(p);
  ok(/android emulator tests/.test(t), 'mobile-apps: the emulator job is listed');
  await p.close();
}

// LOOK422: all five persona repositories, with machines in the pool, at 1300 and 393 px (N3, N5, N6, N8, D781, D805).
const FIVE = ['linux-ci', 'web-vercel', 'desktop-installers', 'build-server', 'mobile-apps'];
const mainText = async (p) => flat(await p.evaluate(() => (document.querySelector('main') ?? document.body).innerText));
const waitText = async (p, re, n = 30, step = 1500) => { for (let i = 0; i < n; i++) { await W(p, step); if (re.test(await mainText(p))) return true; } return false; };
const addOne = async (p, name, mode) => {
  await click(p.getByRole('row', { name: new RegExp(name.replace(/[()]/g, '\\$&')) }).getByRole('button', { name: /^Pick/ }), p);
  for (let k = 0; k < 8; k++) {
    const t = await mainText(p);
    // LOOK461 (D821): the Runners step sits between Check and Done: press Make these runners.
    const mk = p.getByRole('button', { name: 'Make these runners', exact: true });
    if (await mk.count() && await mk.first().isEnabled()) { await click(mk.first(), p); continue; }
    if (/passed its check|joined the pool/.test(t) && !/Check again|Restart now/.test(t)) break;
    const pw = p.getByLabel(/^Password of/);
    if (await pw.count() && !(await pw.first().inputValue())) await pw.first().fill('secret');
    let pressed = false;
    for (const n of (mode === 'link' ? ['Make the link', 'Check again'] : ['Connect and install', 'Check again'])) {
      const btn = p.getByRole('button', { name: n, exact: true });
      if (await btn.count() && await btn.first().isEnabled()) { await click(btn.first(), p); pressed = true; break; }
    }
    if (!pressed) await W(p, 1500);
    await waitText(p, /Check again|passed its check|Add another machine|Restart now/, 20, 1500);
  }
};
// LOOK424 (D807): the first run's machines join in the background (LOOK423). `startJoin` picks a machine and presses its one start button; the machine
// goes on joining while the walk goes on. `finishJoins` presses what a row asks (Check again, Restart now) until every machine is Ready.
const startJoin = async (p, name, mode) => {
  await click(p.getByRole('row', { name: new RegExp(name.replace(/[()]/g, '\\$&')) }).getByRole('button', { name: /^Pick/ }), p);
  const pw = p.getByLabel(/^Password of/);
  if (mode !== 'link' && await pw.count() && !(await pw.first().inputValue())) await pw.first().fill('secret');
  await click(p.getByRole('button', { name: mode === 'link' ? 'Make the link' : 'Connect and install', exact: true }), p);
  await W(p, 1500);
};
const joinStates = (p) => p.evaluate(async () => (await (await fetch('/api/v1/machine-joins')).json()).items.map((m) => `${m.name}:${m.state}`));
const finishJoins = async (p, max = 80) => {
  for (let i = 0; i < max; i++) {
    const st = await joinStates(p);
    if (st.every((x) => /:ready$/.test(x))) return st;
    for (const n of ['Check again', 'Restart now']) {
      const b = p.getByRole('button', { name: n, exact: true });
      if (await b.count() && await b.first().isVisible() && await b.first().isEnabled()) { await click(b.first(), p); break; }
    }
    await W(p, 1500);
  }
  return joinStates(p);
};
// The rows of "Where the jobs run": system, repository, jobs, runs-on text, state, as the table shows them.
// The main (primary) button of the wizard's sticky action bar: the last button of the bar.
const barMain = (p) => p.evaluate(() => {
  const bar = document.querySelector('[aria-label$=" actions"]');
  const bs = bar ? [...bar.querySelectorAll('button')].map((b) => b.innerText.trim()).filter(Boolean) : [];
  return bs[bs.length - 1] ?? '';
});
const jobRows = (p) => p.evaluate(() => {
  const tbl = [...document.querySelectorAll('main table')].find((t) => /Jobs by system/.test(t.querySelector('caption')?.textContent ?? ''));
  return tbl ? [...tbl.querySelectorAll('tbody tr')].map((r) => [...r.querySelectorAll('td')].map((c) => c.innerText.replace(/[^\x20-\x7e]/g, ' ').replace(/\s+/g, ' ').trim())) : [];
});

const fiveRepos = async (world, width) => {
  const tag = `five ${world} ${width}`;
  console.log('---', tag);
  const firstLike = world !== 'full';
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  clicks = 0;
  let machines = [];
  if (world === 'first' || world === 'late') {
    await p.goto('http://127.0.0.1:5291/?preset=firstrun&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await W(p, 1500);
    await click(p.getByRole('button', { name: 'Next', exact: true }), p);
    await click(p.getByRole('button', { name: 'Create the App', exact: true }), p); await W(p, 2000);
    await waitText(p, /docker-lxc/, 12, 1500);
    // LOOK423: the machines join in the background; "Add another machine" is there at once.
    await startJoin(p, 'docker-lxc', 'password');
    await click(p.getByRole('button', { name: 'Add another machine', exact: true }).first(), p);
    await waitText(p, /Mac mini \(new\)/, 12, 1500);
    await startJoin(p, 'Mac mini (new)', 'link');
    // 'first': every machine Ready before Turn on. 'late' (D807): Turn on while docker-lxc and the Mac are still joining.
    if (world === 'first') console.log('  joins:', (await finishJoins(p)).join(', '));
    else console.log('  joins at Turn on:', (await joinStates(p)).join(', '));
    await click(p.getByRole('button', { name: /^Select all/ }), p);
  } else {
    // The list's Turn on button opens the wizard for one repository; the five at once go in through the wizard's own address (the same page).
    await p.goto(HOME, { waitUntil: 'networkidle' }); await W(p, 1000);
    const ids = await p.evaluate(async (names) => { const r = (await (await fetch('/api/v1/github/repositories')).json()).items; return names.map((n) => r.find((x) => x.full_name === 'luis-mc/' + n).id); }, FIVE);
    await p.goto(`http://127.0.0.1:5291/pool/repositories/change?to=on&${ids.map((i) => 'repo=' + i).join('&')}&layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset`, { waitUntil: 'networkidle' }); await W(p, 1500);
  }
  machines = await p.evaluate(async () => (await (await fetch('/api/v1/machines')).json()).items.map((m) => ({ name: m.name, os: m.os })));
  if (world !== 'full') await click(p.getByRole('button', { name: 'Next', exact: true }).last(), p);
  await W(p, 2500);
  if (width !== 1300) { await p.setViewportSize({ width, height: 900 }); await W(p, 700); }
  const review = await mainText(p);
  // The lines of the Review itself: from its first block on (the shell and the wizard's step row above it are not counted).
  const all = (await p.evaluate(() => (document.querySelector('main') ?? document.body).innerText)).split('\n').map((x) => x.trim()).filter(Boolean);
  const lines = all.length - Math.max(0, all.indexOf('Where the jobs run'));
  console.log(`  Review: ${lines} text lines, machines in the pool: ${machines.map((m) => m.name).join(', ')}`);
  ok(lines <= (width < 500 ? 65 : 40), `${tag}: N5 the Review is lean: ${lines} lines (was about 60 at 1300, counted the same way)`);
  ok(!/Your answers|Recommended|Wait\b.*Add a machine/.test(review), `${tag}: N5 no "Your answers", no recommendation`);
  ok(!/add \d persistent runner|persistent runner to add/i.test(review), `${tag}: D781 no "add 1 persistent runner" in Review`);
  ok(await p.getByRole('button', { name: /^Turn on 5 repositories$/ }).count() === 1, `${tag}: the button reads "Turn on 5 repositories" (was "... and add 1 persistent runner")`);
  ok(!/GitHub-hosted, as today|Recommended: GitHub-hosted/.test(review), `${tag}: D788 GitHub-hosted is never recommended`);
  ok((review.match(/They stay in GitHub/g) ?? []).length === 1, `${tag}: N5 one secrets sentence: ${(review.match(/They stay in GitHub/g) ?? []).length}`);
  ok(await p.locator('main table').evaluateAll((ts) => ts.filter((t) => /Pull requests/.test(t.querySelector('caption')?.textContent ?? '')).length) === 1, `${tag}: N5 one pull request table`);
  ok(/linux-ci is public\./.test(review) && !/This repository is public/.test(review), `${tag}: N8 "linux-ci is public." names the repository`);
  ok(!/fresh Windows VM|fresh macOS VM/.test(review), `${tag}: N5 no "fresh VM" words that contradict the runner kind`);
  ok(await noOverflow(p), `${tag}: Review no overflow`);
  // N3: placement follows the machines in the pool
  const rows = await jobRows(p);
  // The Review has one row for each repository: [repository, "Linux, 3 jobs: ...; macOS, 2 jobs: ...", link].
  const linuxRow = rows.find((r) => r[0] === 'linux-ci');
  const macRows = rows.filter((r) => /macOS, \d+ jobs?/.test(r[1] ?? ''));
  const hasMac = machines.some((m) => /macos/i.test(m.os ?? '') || /Mac/.test(m.name));
  const place = (r) => ((r ?? []).join(' ').match(/(?:on|runner on) ([^,]+?)(?: [A-Za-z ]*(?:ready|stays)|$)/) ?? [])[1];
  console.log('  placement rows:\n    ' + rows.map((r) => r.join(' | ')).join('\n    '));
  if (firstLike) {
    ok(/docker-lxc/.test((linuxRow ?? []).join(' ')), `${tag}: N3 Linux jobs of linux-ci are on docker-lxc`);
    ok(macRows.length === 2 && macRows.every((r) => /macOS, \d+ jobs?: a runner on Mac mini \(new\)/.test(r[1])), `${tag}: N3 macOS jobs are on Mac mini (new)`);
    ok(!/No machine runs macOS/.test(review), `${tag}: N3 never "No machine runs macOS" with a Mac in the pool`);
  } else {
    ok(linuxRow && machines.some((m) => (linuxRow ?? []).join(' ').includes(m.name)), `${tag}: N3 Linux jobs are on a machine of the pool: ${(linuxRow ?? [])[1]}`);
    ok(!hasMac || (macRows.length === 2 && macRows.every((r) => /macOS, \d+ jobs?: a runner on Mac mini/.test(r[1]))), `${tag}: N3 macOS is placed when a Mac is in the pool`);
  }
  // LOOK426 (D808, R4-2): with docker-lxc still joining the Linux jobs run meanwhile on This PC and say so; with every machine Ready there is no such word.
  const linuxText = (linuxRow ?? []).join(' ');
  if (world === 'late') {
    ok(/on docker-lxc \(on Mini-PC \(this PC\) until docker-lxc is ready\)/.test(linuxText) && !/starts when docker-lxc is ready/.test(linuxText), `${tag}: D808 Linux jobs of linux-ci run on Mini-PC (this PC) until docker-lxc is ready: ${linuxText.slice(0, 200)}`);
    const mobileLinux = (rows.find((r) => r[0] === 'mobile-apps') ?? []).join(' ');
    ok(!/with KVM for each job, on [^(]*\(on Mini-PC/.test(mobileLinux), `${tag}: D808 a KVM job is never placed on This PC (it has no KVM): ${mobileLinux.slice(0, 160)}`);
  } else ok(!/until .* is ready/.test(review), `${tag}: D808 no "until ... is ready" when every machine is Ready`);
  // R3-6: the emulator job is placed only on a machine with KVM; with none, one row says how to get it
  const mobile = (rows.find((r) => r[0] === 'mobile-apps') ?? []).join(' ');
  const allMachines = await p.evaluate(async () => (await (await fetch('/api/v1/machines')).json()).items.map((m) => ({ id: m.id, name: m.name })));
  const kvmHost = allMachines.find((m) => m.id === 'linuxsrv' || m.id === 'added-win-vm');
  if (kvmHost) ok(new RegExp(`with KVM for each job, on ${kvmHost.name}`).test(mobile), `${tag}: R3-6 the emulator job is on ${kvmHost.name}, which has KVM: ${mobile.slice(0, 200)}`);
  else ok(/needs KVM, and no machine has it: turn on \/dev\/kvm for docker-lxc/.test(mobile) && !/with KVM/.test(mobile), `${tag}: R3-6 no machine has KVM: one row with the fix: ${mobile.slice(0, 220)}`);
  ok(!/with KVM for each job, on docker-lxc/.test(mobile), `${tag}: R3-6 the emulator job is never on docker-lxc (was: all 4 mobile-apps Linux jobs on docker-lxc)`);
  ok(!/more than any machine here has/.test(review), `${tag}: R3-8 "more than any <system> machine here has"`);
  if (firstLike) {
    const big = rows.find((r) => r[0] === 'build-server' && /stays on GitHub \(size large/.test(r[1] ?? ''));
    ok(big && /Add a bigger machine/.test(big.join(' ')), `${tag}: build-server's large jobs no machine holds stay on GitHub with an "Add a bigger machine" link (D788: not GitHub-hosted): ${(big ?? []).join(' | ')}`);
  }
  await p.screenshot({ path: `look422-review-${world}-${width}.png`, fullPage: true });
  // Apply
  await click(p.getByRole('button', { name: /^Turn on 5 repositories$/ }), p);
  for (let i = 0; i < 60; i++) { await W(p, 1000); if (await p.getByRole('button', { name: 'Merge them for me' }).count() || await p.getByRole('button', { name: 'Run a test job now' }).count()) break; }
  await W(p, 1500);
  let t = await mainText(p);
  ok(await p.getByRole('button', { name: 'Merge them for me' }).count() >= 1, `${tag}: D805 Done has "Merge them for me" (R3-10: also the sticky bar's main button, so 2 where it was 1)`);
  // R3-10: Pull requests and First job come before the job table; the sticky bar's main button is the next undone action
  const pos = [t.indexOf('Pull requests'), t.indexOf('First job'), t.indexOf('Where the jobs run')];
  if (pos[0] < 0) console.log('  DONE TEXT:', t.slice(0, 600));
  ok(pos[0] >= 0 && pos[0] < pos[1] && pos[1] < pos[2], `${tag}: R3-10 Done order is Pull requests, First job, Where the jobs run: ${pos.join(' < ')} (was: Where the jobs run, Pull requests, First job)`);
  ok(await barMain(p) === 'Merge them for me', `${tag}: R3-10 the sticky bar's main button is "Merge them for me": "${await barMain(p)}" (was: Open the overview)`);
  await p.evaluate(() => window.scrollTo(0, 0)); await W(p, 300);
  // The distance is read from the top of the step content (the shell and the prototype panel above are not the page's own).
  const mergeBox = await p.getByRole('button', { name: 'Merge them for me' }).first().boundingBox();
  // (in the first run the step sits below the earlier steps, so the distance is read from the top of Done's own sentence)
  const mainTop = await p.evaluate(() => { const e = [...document.querySelectorAll('main *')].find((x) => x.children.length === 0 && /^The pool is on for/.test(x.textContent ?? '')); return (e ?? document.querySelector('main'))?.getBoundingClientRect().top ?? 0; });
  const fromTop = Math.round((mergeBox?.y ?? 99999) - mainTop);
  ok(fromTop < (width < 500 ? 650 : 700), `${tag}: R3-10 "Merge them for me" is in the first screen of Done at ${width} px (${fromTop} px below the top of Done; was about 1.5 screens (1300 px) down at 393)`);
  if (world === 'late') {
    // D807, D808: Turn on opened with one machine Ready; a machine still joining shows "starts when <machine> is ready" and the Linux jobs run meanwhile on
    // This PC. The demo joins in seconds, so under load docker-lxc may be Ready by the time Done is read: then the rows must already have moved (no "until" words).
    const joiningNow = (await joinStates(p)).some((x) => /^docker-lxc:(joining|needs_you)/.test(x));
    console.log('  docker-lxc still joining when Done is read:', joiningNow);
    if (joiningNow) {
    ok(/starts when its machine is ready/.test(t) && /\d+ jobs? starts? when .*docker-lxc is ready/.test(t), `${tag}: D807 Done says the jobs of a machine that is not Ready start when it is (the Mac may be Ready by then, as the link joins in seconds): ${(t.match(/\d+ jobs? starts? when [^.]*\./g) ?? []).join(' ')}`);
    // D808: the Linux rows turn out as placed (on This PC meanwhile), never as "starts when its machine is ready", and one sentence says what This PC does now
    const doneRows = await jobRows(p);
    const doneLinux = doneRows.filter((r) => /^Linux/.test(r[0]) || /Linux/.test(r[1] ?? '') || /fresh container for each job, on docker-lxc/.test(r.join(' ')));
    ok(/Mini-PC \(this PC\) runs \d+ jobs? until docker-lxc is ready, then they move there\./.test(t), `${tag}: D808 Done says what This PC does now: ${(t.match(/Mini-PC \(this PC\) runs [^.]*\./g) ?? []).join(' ')}`);
    ok(!/Mini-PC \(this PC\) has no job now/.test(t), `${tag}: D808 This PC is no longer the spare while it runs docker-lxc's jobs`);
    ok(doneLinux.some((r) => /until docker-lxc is ready/.test(r.join(' '))) && doneLinux.every((r) => !/starts when its machine is ready/.test(r.join(' ')) || !/docker-lxc/.test(r.join(' '))), `${tag}: D808 the Linux rows on Done carry the "until docker-lxc is ready" words and a placed state: ${doneLinux.map((r) => r.join(' ').slice(0, 150)).join(' || ')}`);
    } else ok(!/until docker-lxc is ready|starts when docker-lxc is ready/.test(t), `${tag}: D808 docker-lxc was Ready by Done: its jobs already moved (no until or starts-when words)`);
    ok(!/waits for its runner|until the runner on/.test(t), `${tag}: R3-8 never "waits for its runner"`);
    ok(await p.getByRole('button', { name: 'Run a test job now' }).count() >= 1, `${tag}: D807 the first job can start while machines join (on This PC)`);
    // the machines become Ready after Turn on: their jobs are placed by themselves
    console.log('  joins after Turn on:', (await finishJoins(p)).join(', '));
    const placed = await waitText(p, /5 pull requests are open\. After they are merged, \d+ jobs run on the pool\./, 20, 1500);
    const t2 = await mainText(p);
    const movedRows = (await jobRows(p)).map((r) => r.join(' ')).join(' | ');
    ok(placed && !/until docker-lxc is ready/.test(t2) && !/until docker-lxc is ready/.test(movedRows) && /fresh container for each job, on docker-lxc/.test(movedRows), `${tag}: D808 once docker-lxc is Ready the Linux rows move to it: no "until" words left`);
    ok(placed && !/starts when .* is ready/.test(t2) && !/starts when its machine is ready/.test(t2), `${tag}: D807 once Ready the machines pick up their planned jobs: no row says "starts when"`);
    const rr = await p.evaluate(async () => (await (await fetch('/api/v1/runners')).json()).items.map((r) => `${r.machine_name}|${r.os}`));
    ok(rr.some((r) => /Mac mini \(new\)\|macos/.test(r)), `${tag}: D807 Mac mini (new) got its runner after it became Ready: ${rr.filter((r) => /macos/.test(r)).join(', ')}`);
    t = t2;
  } else
  ok(!/waits for its runner|until the runner on/.test(t) && !/starts when .* is ready/.test(t), `${tag}: R3-4 no row waits for a runner when every machine is Ready`);
  ok(!/\$ Save the setting/.test(t), `${tag}: R3-8 no command log line on Done`);
  ok(/After they are merged, \d+ jobs? run on the pool/.test(t) && !/\d+ jobs? runs? on the pool now/.test(t), `${tag}: N6 before the merge: what runs after it, not "on the pool now"`);
  ok((t.match(/Open on GitHub/g) ?? []).length === 5, `${tag}: five open pull requests, each with "Open on GitHub": ${(t.match(/Open on GitHub/g) ?? []).length}`);
  ok((t.match(/Where the jobs run/g) ?? []).length === 1 && (t.match(/Pull requests/g) ?? []).length <= 2, `${tag}: N8 one title per block`);
  console.log('  info (the shared Wizard part is builder B\'s): Back buttons on Done =', await p.getByRole('button', { name: /^Back$/ }).count() + await p.getByRole('button', { name: /^Back to the repositor/ }).count());
  ok(await noOverflow(p), `${tag}: Done no overflow`);
  await p.screenshot({ path: `look422-done-${world}-${width}.png`, fullPage: true });
  // D805: merge them for me
  await click(p.getByRole('button', { name: 'Merge them for me' }), p); await W(p, 2500);
  t = await mainText(p);
  ok((t.match(/Merged/g) ?? []).length >= 4, `${tag}: D805 four pull requests merged: ${(t.match(/Merged/g) ?? []).length}`);
  ok(/Needs a review on GitHub/.test(t) && (t.match(/Open on GitHub/g) ?? []).length === 1, `${tag}: D805 build-server needs a review: it falls back to "Open on GitHub": ${(t.match(/Open on GitHub/g) ?? []).length}`);
  ok(await p.getByRole('button', { name: 'Merge them for me' }).count() === 0, `${tag}: D805 the button is gone when nothing is left to merge`);
  ok(/\d+ jobs? runs? on the pool now/.test(t), `${tag}: N6 after the merge: "runs on the pool now"`);
  ok(await barMain(p) === 'Run a test job now', `${tag}: R3-10 after the merge the sticky bar's main button is "Run a test job now": "${await barMain(p)}"`);
  ok(/so you see it work before the pull request is merged\./.test(t) && !/before the pull requests are merged/.test(t), `${tag}: R3-8 after the merge only build-server's pull request is open: the First job lead says "the pull request" (was: "the pull requests are merged")`);
  await p.screenshot({ path: `look422-merged-${world}-${width}.png`, fullPage: true });
  // N3: the test job runs on the machine the plan picked
  await click(p.getByRole('button', { name: 'Run a test job now' }), p);
  await waitText(p, /Passed/, 25, 1000);
  await W(p, 1500);
  const jobTbl = await p.evaluate(() => {
    const tbl = [...document.querySelectorAll('main table')].find((x) => /Test jobs/.test(x.querySelector('caption')?.textContent ?? ''));
    return tbl ? [...tbl.querySelectorAll('tbody tr')].map((r) => [...r.querySelectorAll('td')].map((c) => c.innerText.replace(/\s+/g, ' ').trim())) : [];
  });
  console.log('  test jobs:\n    ' + jobTbl.map((r) => r.join(' | ')).join('\n    '));
  const plannedOf = (repo) => {
    const row = rows.find((r) => r[0] === repo);
    return ((row?.[1] ?? '').match(/Linux, \d+ jobs?: a fresh container for each job, on ([^;(]+?)(?: \((?:starts when|on ).*? is ready\))?(?:;|$)/) ?? [])[1];
  };
  const bad = jobTbl.filter((r) => { const planned = plannedOf(r[0]); return !planned || !r.join(' ').includes('On ' + planned); });
  ok(jobTbl.length === 5 && bad.length === 0, `${tag}: N3 each test job runs on the machine its plan picked (${jobTbl.length} jobs, ${bad.length} elsewhere)`);
  ok(jobTbl.every((r) => /Passed/.test(r.join(' '))), `${tag}: the five test jobs passed`);
  const lastBar = await barMain(p);
  ok(/^(Open the overview|Open Repositories|Back to the repositor(y|ies))$/.test(lastBar), `${tag}: R3-10 once merged and tested the main button is the way out: "${lastBar}"`);
  // R3-4: runners of the Ready machines exist and are shown
  const runners = await p.evaluate(async () => (await (await fetch('/api/v1/runners')).json()).items.map((r) => `${r.machine_name}|${r.os}`));
  const macName = machines.find((m) => /Mac/.test(m.name))?.name;
  ok(!macName || runners.includes(`${macName}|macos`), `${tag}: R3-4 ${macName} has its runner: ${runners.filter((r) => /macos/.test(r)).join(', ')}`);
  if (firstLike) ok(runners.some((r) => /Mini-PC.*windows/.test(r)), `${tag}: R3-4 This PC has the Windows runner: ${runners.filter((r) => /windows/.test(r)).join(', ')}`);
  ok(await noOverflow(p), `${tag}: first job no overflow`);
  await p.screenshot({ path: `look422-firstjob-${world}-${width}.png`, fullPage: true });
  if (firstLike) {
    // R3-5: test jobs and merged-PR runs are runs: the overview counts them (was: "Passed, last 24 h: no run yet")
    await click(p.getByRole('button', { name: 'Open the overview', exact: true }).last(), p); await W(p, 2500);
    const ov = await mainText(p);
    const meter = await p.evaluate(() => [...document.querySelectorAll('[aria-label*="runs passed in the last 24 hours"]')].map((e) => e.getAttribute('aria-label')).join(' | '));
    const m = /(\d+) of (\d+) runs passed/.exec(meter);
    ok(m && Number(m[1]) >= 5 && m[1] === m[2], `${tag}: R3-5 the overview counts the test jobs and the merged runs as passed runs: "${meter}" (was: "no run yet")`);
    ok(!/No run in the last 24 hours/.test(ov), `${tag}: R3-5 the overview no longer says "No run in the last 24 hours"`);
    const rc = Number((/Runners\s+(\d+)/.exec(ov) ?? [])[1] ?? -1);
    ok(rc >= 3, `${tag}: R3-4 the Runners card counts the runners made on the Ready machines: ${rc} (was 0)`);
    await p.screenshot({ path: `look424-overview-${world}-${width}.png`, fullPage: true });
    // LOOK426 (R4-5): the machine list's words, by clicking to it from the overview
    const nav = p.getByRole('link', { name: /^Machines$/ }).first();
    if (await nav.count()) {
      await click(nav, p); await W(p, 2000);
      const list = await mainText(p);
      console.log('  machine list:', list.split('\n').filter((x) => /Windows:|macOS:|Linux:|shares/.test(x)).join(' // ').slice(0, 600));
      ok(/macOS: 2 fresh Tart VMs/.test(list) && !/macOS: 2 persistent runners/.test(list), `${tag}: R4-5 the Mac reads "macOS: 2 fresh Tart VMs"`);
      ok(!/no persistent runner yet/.test(list), `${tag}: R4-5 no "no persistent runner yet" (a machine without a runner is the spare)`);
      ok(/shares pve's 4 cores with win-vm/.test(list), `${tag}: R4-5 docker-lxc's CI budget names its shared host: "shares pve's 4 cores with win-vm"`);
      ok(await noOverflow(p), `${tag}: R4-5 machine list no overflow`);
      await p.screenshot({ path: `look426-machines-${world}-${width}.png`, fullPage: true });
    } else console.log('  (no Machines link on the overview: list words not checked)');
  }
  console.log(`  clicks ${clicks}`);
  await p.close();
};
// RUN=full-1300,first-393 runs only those (a debugging aid); no RUN runs all four.
for (const [w, width] of [['full', 1300], ['full', 393], ['first', 1300], ['first', 393], ['late', 1300], ['late', 393]])
  if (!process.env.RUN || process.env.RUN.split(',').includes(`${w}-${width}`)) await fiveRepos(w, width);

console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
clearTimeout(dog);
await b.close();
process.exit(fails ? 1 : 0);
