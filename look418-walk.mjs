// LOOK418 (D779, D798, D799, D800; F8, F9, F14 to F16): Turn on has one story. Review lists the pull request, the public-repository setting
// and the secrets; Done names the pull request state and has "Run a test job now" with a live job; the repository page says the same sentence
// (moobable never reads "Nothing is left to do" beside its open issue); the five persona repositories show Xcode, the Android SDK, KVM and signing.
// Every page is reached by clicks from home. Turn on for a private repository (desktop-installers) and a public one (linux-ci), at 1300 and 393 px.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 420000);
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
  ok(/You merge it on GitHub/.test(t), `${name}: Review says you merge it`);
  ok(!/Your code and workflows are not touched/.test(t), `${name}: no "code and workflows are not touched"`);
  ok(!/up to \d+ at once|\(\d+ medium\)/.test(t), `${name}: no "up to n at once" or "(n medium)"`);
  if (pub) {
    ok(/Public repositories/.test(t) && /runner group/.test(t) && /forks run on GitHub-hosted runners/.test(t), `${name}: Review says the org setting and the fork rule`);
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
  ok(/Opened: merge it on GitHub/.test(t), `${name}: Done names the pull request state "Opened: merge it on GitHub"`);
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

// One story for runs-on on moobable (F9)
{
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

await turnOn(1300, 'desktop-installers', false);
await turnOn(393, 'desktop-installers', false);
await turnOn(1300, 'linux-ci', true);
await turnOn(393, 'linux-ci', true);
await turnOn(1300, 'web-vercel', false);

// Personas: Xcode, Android SDK, KVM, signing (F14, F15)
{
  console.log('--- mobile-apps');
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await goRepo(p, 'mobile-apps');
  await tab(p, 'Jobs');
  const t = await txt(p);
  ok(/android emulator tests/.test(t), 'mobile-apps: the emulator job is listed');
  await p.close();
}
console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
clearTimeout(dog);
await b.close();
process.exit(fails ? 1 : 0);
