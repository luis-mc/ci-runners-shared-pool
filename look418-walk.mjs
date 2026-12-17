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
  ok(await p.getByRole('button', { name: 'Run a test job now' }).count() === 1, `${name}: Done has Run a test job now`);
  ok(await p.getByRole('button', { name: 'Merge them for me' }).count() === 1, `${name}: Done has "Merge them for me" (D805)`);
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
  // The link goes to Pool > Repositories, where the repository is
  await click(p.getByText('Open in Pool', { exact: true }), p); await W(p, 1000);
  t = await txt(p);
  ok(new RegExp(name).test(t), `${name}: Open in Pool shows the repository in Pool, Repositories ${width} ` + (new RegExp(name).test(t) ? '' : p.url() + ' :: ' + t.slice(0, 300)));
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
// The rows of "Where the jobs run": system, repository, jobs, runs-on text, state, as the table shows them.
const jobRows = (p) => p.evaluate(() => {
  const tbl = [...document.querySelectorAll('main table')].find((t) => /Jobs by system/.test(t.querySelector('caption')?.textContent ?? ''));
  return tbl ? [...tbl.querySelectorAll('tbody tr')].map((r) => [...r.querySelectorAll('td')].map((c) => c.innerText.replace(/[^\x20-\x7e]/g, ' ').replace(/\s+/g, ' ').trim())) : [];
});

const fiveRepos = async (world, width) => {
  const tag = `five ${world} ${width}`;
  console.log('---', tag);
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  clicks = 0;
  let machines = [];
  if (world === 'first') {
    await p.goto('http://127.0.0.1:5291/?preset=firstrun&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await W(p, 1500);
    await click(p.getByRole('button', { name: 'Next', exact: true }), p);
    await click(p.getByRole('button', { name: 'Create the App', exact: true }), p); await W(p, 2000);
    await waitText(p, /docker-lxc/, 12, 1500);
    await addOne(p, 'docker-lxc', 'password');
    // Builder A's "Add another machine" (D804) or, before it lands, this wizard's "Start again".
    const again = p.getByRole('button', { name: /^(Add another machine|Start again)$/ }).or(p.getByRole('link', { name: 'Add another machine' }));
    if (await again.count()) await click(again.first(), p);
    await waitText(p, /Mac mini \(new\)/, 12, 1500);
    await addOne(p, 'Mac mini (new)', 'link');
    await click(p.getByRole('button', { name: 'That is all my computers', exact: true }), p); await W(p, 1500);
    await click(p.getByRole('button', { name: /^Select all/ }), p);
  } else {
    // The list's Turn on button opens the wizard for one repository; the five at once go in through the wizard's own address (the same page).
    await p.goto(HOME, { waitUntil: 'networkidle' }); await W(p, 1000);
    const ids = await p.evaluate(async (names) => { const r = (await (await fetch('/api/v1/github/repositories')).json()).items; return names.map((n) => r.find((x) => x.full_name === 'luis-mc/' + n).id); }, FIVE);
    await p.goto(`http://127.0.0.1:5291/pool/repositories/change?to=on&${ids.map((i) => 'repo=' + i).join('&')}&layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset`, { waitUntil: 'networkidle' }); await W(p, 1500);
  }
  machines = await p.evaluate(async () => (await (await fetch('/api/v1/machines')).json()).items.map((m) => ({ name: m.name, os: m.os })));
  if (world === 'first') await click(p.getByRole('button', { name: 'Next', exact: true }), p);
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
  if (world === 'first') {
    ok(/docker-lxc/.test((linuxRow ?? []).join(' ')), `${tag}: N3 Linux jobs of linux-ci are on docker-lxc`);
    ok(macRows.length === 2 && macRows.every((r) => /macOS, \d+ jobs?: a runner on Mac mini \(new\)/.test(r[1])), `${tag}: N3 macOS jobs are on Mac mini (new)`);
    ok(!/No machine runs macOS/.test(review), `${tag}: N3 never "No machine runs macOS" with a Mac in the pool`);
  } else {
    ok(linuxRow && machines.some((m) => (linuxRow ?? []).join(' ').includes(m.name)), `${tag}: N3 Linux jobs are on a machine of the pool: ${(linuxRow ?? [])[1]}`);
    ok(!hasMac || (macRows.length === 2 && macRows.every((r) => /macOS, \d+ jobs?: a runner on Mac mini/.test(r[1]))), `${tag}: N3 macOS is placed when a Mac is in the pool`);
  }
  if (world === 'first') {
    const big = rows.find((r) => r[0] === 'build-server' && /stays on GitHub \(size large/.test(r[1] ?? ''));
    ok(big && /Add a bigger machine/.test(big.join(' ')), `${tag}: build-server's large jobs no machine holds stay on GitHub with an "Add a bigger machine" link (D788: not GitHub-hosted): ${(big ?? []).join(' | ')}`);
  }
  await p.screenshot({ path: `look422-review-${world}-${width}.png`, fullPage: true });
  // Apply
  await click(p.getByRole('button', { name: /^Turn on 5 repositories$/ }), p);
  for (let i = 0; i < 60; i++) { await W(p, 1000); if (await p.getByRole('button', { name: 'Merge them for me' }).count() || await p.getByRole('button', { name: 'Run a test job now' }).count()) break; }
  await W(p, 1500);
  let t = await mainText(p);
  ok(await p.getByRole('button', { name: 'Merge them for me' }).count() === 1, `${tag}: D805 Done has "Merge them for me"`);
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
    return ((row?.[1] ?? '').match(/Linux, \d+ jobs?: a fresh container for each job, on ([^;]+?)(?:;|$)/) ?? [])[1];
  };
  const bad = jobTbl.filter((r) => { const planned = plannedOf(r[0]); return !planned || !r.join(' ').includes('On ' + planned); });
  ok(jobTbl.length === 5 && bad.length === 0, `${tag}: N3 each test job runs on the machine its plan picked (${jobTbl.length} jobs, ${bad.length} elsewhere)`);
  ok(jobTbl.every((r) => /Passed/.test(r.join(' '))), `${tag}: the five test jobs passed`);
  ok(await noOverflow(p), `${tag}: first job no overflow`);
  await p.screenshot({ path: `look422-firstjob-${world}-${width}.png`, fullPage: true });
  console.log(`  clicks ${clicks}`);
  await p.close();
};
await fiveRepos('full', 1300);
await fiveRepos('full', 393);
await fiveRepos('first', 1300);
await fiveRepos('first', 393);

console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
clearTimeout(dog);
await b.close();
process.exit(fails ? 1 : 0);
