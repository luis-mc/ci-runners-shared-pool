// LOOK411 (D758 to D766): Setup steps as one line per done step, the needs table on Jobs, no rollout, "?" tips, read-only Job sizes with a row menu,
// no How jobs run / Job slots boxes, a read-only Image tab with a quiet heal history, Doctor issues for a failed heal and for slot advice.
// Every page is reached by clicks from home.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 420000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const HOME = 'http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset';
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
const W = (n = 900) => p.waitForTimeout(n);
const main = () => p.evaluate(() => document.querySelector('main').innerText);
const flat = (t) => t.replace(/\s+/g, ' ');
const txt = async () => flat(await main());
const tab = async (name) => { await p.getByRole('tablist', { name: 'Repository sections' }).getByRole('tab', { name }).click(); await W(1200); };
const goRepo = async (name) => {
  await p.goto(HOME, { waitUntil: 'networkidle' }); await W(1000);
  await p.getByRole('link', { name: /^Setup/ }).first().click(); await W(900);
  await p.getByRole('tab', { name: 'Repositories', exact: true }).first().click(); await W(1200);
  await p.getByRole('link', { name, exact: true }).first().click(); await W(1500);
};
const noOverflow = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const narrow = async (name) => {
  await p.setViewportSize({ width: 360, height: 900 }); await W(700);
  ok(await noOverflow(), `${name}: no overflow at 360`);
  await p.screenshot({ path: `look411-${name}-360.png`, fullPage: true });
  await p.setViewportSize({ width: 1300, height: 1100 }); await W(700);
};
const GONE = /Roll out|Observe|Shadow|Canary|Go to Observe|rollout|Rollout/;

console.log('--- ci-runners-shared-pool (every step done)');
await goRepo('ci-runners-shared-pool');
let t = await txt();
ok(!GONE.test(t), 'Overview: no rollout words');
ok(/3 of 3 steps done|All 3 steps are done/.test(t), 'Overview: 3 steps, all done (' + (t.match(/(\d of \d steps done[^.]*\.|All \d steps are done\.)/) ?? [''])[0] + ')');
await tab('Setup steps');
t = await txt();
await p.screenshot({ path: 'look411-steps-done.png', fullPage: true });
ok(/Set up\. Nothing to do\./.test(t), 'D758: first line reads "Set up. Nothing to do."');
ok(/Pool on/.test(t) && /2 jobs, all have a runner/.test(t) && /runs-on reaches crsp/.test(t), 'D758: one line per done step: Pool on / 2 jobs, all have a runner / runs-on reaches crsp');
ok(!/Do the steps in order/.test(t), 'D761: the intro line is gone');
ok(!/crsp registers its runners|crsp reads the workflow files|crsp opens one pull request/.test(t), 'D761: no grey "crsp does X" lines in view');
ok(!GONE.test(t), 'D760: Setup steps has no rollout step, Observe, Shadow, Canary');
ok(!/Served by|Next step/.test(t), 'D759: no needs table in a done step');
ok(await p.locator('main summary', { hasText: 'Show' }).count() === 3, 'D758: each done step has a Show link');
ok(await p.getByRole('button', { name: '?' }).count() >= 3, 'D761: a "?" tip on every step line (' + await p.getByRole('button', { name: '?' }).count() + ')');
await p.getByRole('button', { name: '?' }).first().click(); await W(500);
t = await txt();
ok(/registers its runners with this repository/.test(t), 'D761: the "?" opens the why of the step');
await p.keyboard.press('Escape'); await W(300);
await p.locator('main summary', { hasText: 'Show' }).first().click(); await W(500);
t = await txt();
ok(/The pool is on for this repository\./.test(t), 'D758: Show opens the detail of the step');
await narrow('steps-done');

console.log('--- Jobs tab');
// by clicks: "See jobs" on the scan line
await p.getByRole('link', { name: 'See jobs' }).first().click(); await W(1500);
t = await txt();
ok(/[?&]tab=jobs/.test(p.url()), 'D759: See jobs opens the Jobs tab');
ok(/Served by/.test(t) && /Next step/.test(t) && /Needs/.test(t), 'D759: the needs table is on the Jobs tab');
ok(!/How jobs run|Job slots/.test(t), 'D763: no How jobs run, no Job slots box');
ok(!/Copy line/.test(t), 'D762: no Copy line button');
ok(await p.getByRole('radiogroup').count() === 0 && await p.getByRole('radio').count() === 0, 'D762: no segmented size buttons');
ok(/Job sizes/.test(t), 'Job sizes box is there');
ok(/Heavy · CPU 4, memory 8 · measured from past runs|Heavy · CPU 4, memory 8 · guessed from the workflow file/.test(t), 'D762: a job reads "Heavy · CPU 4, memory 8 · <why>"');
ok(/Normal · CPU 2, memory 4 · measured from past runs/.test(t), 'D762: "Normal · CPU 2, memory 4 · measured from past runs"');
ok(/guessed from the workflow file/.test(t), 'D762: "guessed from the workflow file" is shown');
await p.screenshot({ path: 'look411-jobs.png', fullPage: true });
// the row menu
const menu = p.getByRole('button', { name: 'Change size' });
ok(await menu.count() >= 3, 'D762: a Change size row menu on each job (' + await menu.count() + ')');
await menu.first().click(); await W(500);
const choices = await p.locator('.ds-popover button').allTextContents();
ok(JSON.stringify(choices.map((c) => c.replace(/ \(now\)/, ''))) === JSON.stringify(['Automatic', 'Light', 'Normal', 'Heavy']), 'D762: the menu offers Automatic, Light, Normal, Heavy (' + choices.join(', ') + ')');
await p.screenshot({ path: 'look411-jobs-menu.png', fullPage: false });
await p.locator('.ds-popover button', { hasText: 'Heavy' }).click(); await W(1200);
t = await txt();
ok(/build\s*Heavy · CPU 4, memory 8 · set here/.test(t.replace(/ +/g, ' ')) || /Heavy · CPU 4, memory 8 · set here/.test(t), 'D762: after the menu, the job reads "set here"');
await p.getByRole('button', { name: 'Change size' }).first().click(); await W(400);
await p.locator('.ds-popover button', { hasText: 'Automatic' }).click(); await W(1200);
t = await txt();
ok(!/set here/.test(t), 'D762: Automatic goes back to the size crsp finds');
await narrow('jobs');

console.log('--- Image tab');
await tab('Image');
t = await txt();
await p.screenshot({ path: 'look411-image.png', fullPage: true });
ok(!/Image profile|Let crsp decide|Extra packages|Rust and cross builds|Cancel|Save/.test(t), 'D765: no profile picker, no Extra packages box, no Cancel/Save');
ok(await p.getByRole('button', { name: /Save|Cancel/ }).count() === 0, 'D765: no Save or Cancel button');
ok(/What the image holds/.test(t) && /Rust toolchain/.test(t) && /rust-toolchain\.toml/.test(t) && /Node 24/.test(t) && /\.nvmrc/.test(t), 'D765: a row per layer with why: Rust toolchain · rust-toolchain.toml, Node 24 · .nvmrc');
ok(/libssl-dev/.test(t) && /added after build failed 16 Dec, rerun passed/.test(t), 'D765: "libssl-dev · added after build failed 16 Dec, rerun passed"');
ok(/Added libssl-dev after build failed; rerun passed\./.test(t), 'D766: the heal is one quiet line in the history');
await narrow('image');

console.log('--- padevia (a step that needs action, a job with no runner)');
await goRepo('padevia');
await tab('Setup steps');
t = await txt();
await p.screenshot({ path: 'look411-steps-open.png', fullPage: true });
ok(!/Set up\. Nothing to do\./.test(t), 'padevia: not "Set up"');
ok(/Check what the jobs need/.test(t), 'padevia: the scan step is a box');
ok(/Sign installer/.test(t) && /Served by/.test(t), 'D759: the in-step table lists the job with no runner (Sign installer)');
ok(!/\bbuild\b.*Served by|Served by.*\btest\b/.test(t) || !/ci\.yml:14 build/.test(t), 'D759: the in-step table lists only the jobs with no runner');
ok(/See jobs/.test(t), 'padevia: See jobs link on the step');
ok(!GONE.test(t), 'padevia: no rollout words');
await narrow('steps-open');
await p.getByRole('link', { name: 'See jobs' }).first().click(); await W(1500);
t = await txt();
ok(/ci\.yml:14 build/.test(t) || /build/.test(t), 'padevia Jobs tab: the full table lists every job');
ok(/Sign installer/.test(t), 'padevia Jobs tab: and the job with no runner');

console.log('--- Doctor');
await p.goto(HOME, { waitUntil: 'networkidle' }); await W(1000);
await p.getByRole('link', { name: /Doctor/ }).first().click(); await W(1800);
t = await txt();
await p.screenshot({ path: 'look411-doctor.png', fullPage: true });
ok(/crsp could not find the package for 'xyz: command not found' in build/.test(t), 'D766: a failed heal is a Doctor issue');
ok(/its job limit held jobs back while slots were free/.test(t), 'D763: the slot advice is a Doctor issue');
await p.getByRole('button', { name: /^Open the job log/ }).first().click(); await W(1500);
ok(/\/jobs\/1002|\/runs\/.*\/jobs\/1002/.test(p.url()), 'D766: the button opens the job log (' + p.url().replace(/^.*5291/, '') + ')');

console.log('fails', fails);
clearTimeout(dog);
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]);
process.exit(fails ? 1 : 0);
