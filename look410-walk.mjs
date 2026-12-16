// LOOK410 (D750 to D754): one issue per cause, a button on every To fix row, Doctor counts, Checks columns, the Kind column of Runners.
// Every page is reached by clicks from home. Read-only proofs at 1300 and 360 px, then the buttons and the fixes at 1300.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 420000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const HOME = 'http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset';
const open = async (width) => {
  const p = await b.newPage({ viewport: { width, height: width > 500 ? 1100 : 900 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(HOME, { waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
  return p;
};
const W = (p, n = 900) => p.waitForTimeout(n);
const main = (p) => p.evaluate(() => document.querySelector('main').innerText);
const flat = (t) => t.replace(/\s+/g, ' ');
const goDoctor = async (p) => { await p.getByRole('link', { name: /Doctor/ }).first().click(); await W(p, 1800); };
const goSetup = async (p, tab) => {
  await p.getByRole('link', { name: /^Setup/ }).first().click(); await W(p, 900);
  await p.getByRole('tab', { name: tab, exact: true }).first().click(); await W(p, 1200);
};
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const narrow = async (p, name) => {
  await p.setViewportSize({ width: 360, height: 900 }); await W(p, 700);
  ok(await noOverflow(p), `${name}: no overflow at 360`);
  const t = flat(await main(p));
  await p.screenshot({ path: `look410-${name}-360.png`, fullPage: true });
  await p.setViewportSize({ width: 1300, height: 1100 }); await W(p, 700);
  return t;
};
const ROWS = ['Resume', 'Clean up', 'Fix', 'Update agent', 'Finish setup', 'Restart agent', 'Choose where macOS jobs run', 'Add a Mac machine'];

for (const width of [1300]) {
  const tag = width === 1300 ? '' : '-360';
  console.log('--- read-only proofs at', width);
  const p = await open(width);
  // D750, D752: Doctor header and one issue for moobable
  await goDoctor(p);
  let t = flat(await main(p));
  ok(/6 to fix · 2 warnings · 75 checks/.test(t), 'header reads "6 to fix · 2 warnings · 75 checks"');
  ok(!/failing/.test(t), 'no "failing" count in the header');
  ok(await p.getByRole('tab', { name: /^To fix 6$|^To fix 6\b/ }).count() === 1, 'tab To fix 6 (red issues only; the 2 warnings are listed below)');
  ok(/moobable setup is incomplete \(CRSP_RUNS_ON_WINDOWS missing\) \(from 3 checks\)/.test(t), 'moobable is one issue named by its cause, "(from 3 checks)"');
  ok(!/no event seen for 3 h/.test(t), 'the symptom "no event seen for 3 h" is not the issue title');
  ok((t.match(/moobable setup is incomplete/g) ?? []).length === 1, 'moobable appears as one issue row');
  // D751: a button on every row
  for (const name of ROWS) ok(await p.getByRole('button', { name: new RegExp('^' + name) }).count() >= 1, `button on a row: ${name}`);
  const rowCount = await p.locator('main [id^="problem-"]').count();
  ok(rowCount === 8, `8 issue rows (${rowCount})`);
  const buttons = await p.locator('main [id^="problem-"]').evaluateAll((els) => els.map((el) => {
    const tr = el.closest('tr') ?? el.closest('[role=row]') ?? el.parentElement;
    return tr ? tr.querySelectorAll('button:not([aria-expanded])').length : 0;
  }));
  ok(buttons.length === 8 && buttons.every((n) => n >= 1), 'every issue row has an action button: ' + buttons.join(','));
  // the row's details list the 3 checks
  await p.locator('[id="problem-repo-moobable"]').click(); await W(p, 600);
  t = flat(await main(p));
  ok(/Repository variable CRSP_RUNS_ON_WINDOWS set/.test(t) && /Every runs-on line has a runner/.test(t) && /Last event seen/.test(t), 'the issue lists its 3 checks by name');
  ok(/1 line has no runner/.test(t) && /missing/.test(t) && /none for 3 h/.test(t), 'each of the 3 checks has its own result');
  ok((t.match(/The repository was moved to the pool by hand/g) ?? []).length === 1, 'the Why is said once');
  await p.screenshot({ path: 'look410-doctor.png', fullPage: true });
  ok(await noOverflow(p), 'Doctor To fix: no overflow at 1300');
  { const n = await narrow(p, 'doctor'); ok(/6 to fix · 2 warnings · 75 checks/.test(n) && /Finish setup/.test(n) && /Add a Mac machine/.test(n), '360: header and the buttons are there'); }
  // D753: Checks tab
  await p.getByRole('tab', { name: /^Checks/ }).click(); await W(p, 900);
  t = flat(await main(p));
  ok(/What it checks/.test(t) && /Result/.test(t) && !/\bNow\b/.test(t), 'Checks columns: What it checks, Result; no Now');
  ok(/8 failed · 2 warnings · 65 passed/.test(t), 'Checks tab has its own counts "8 failed · 2 warnings · 65 passed"');
  ok(/macOS jobs have a machine/.test(t) && /2 jobs failed/.test(t), 'a check is named "macOS jobs have a machine", result "2 jobs failed"');
  ok(/Repository variable CRSP_RUNS_ON_WINDOWS set/.test(t) && /answers in 63 ms/.test(t), 'check named for the variable; a passed row keeps its value "answers in 63 ms"');
  ok(!/no machine offers macOS/.test(t) && !/The repository was moved to the pool by hand/.test(t), 'no cause or advice text repeated on the check rows');
  const moob = await p.locator('tr', { hasText: 'moobable' }).evaluateAll((trs) => trs.map((r) => r.innerText.replace(/\s+/g, ' ')));
  ok(moob.length >= 3, 'moobable has 3 check rows (' + moob.length + ')');
  const results = ['1 line has no runner', 'missing', 'none for 3 h'];
  ok(results.every((r) => moob.some((x) => x.includes(r))), 'moobable rows each have their own result');
  await p.screenshot({ path: 'look410-checks.png', fullPage: true });
  ok(await noOverflow(p), 'Checks: no overflow at 1300');
  { const n = await narrow(p, 'checks'); ok(/What it checks/.test(n) && /2 jobs failed/.test(n) && /macOS jobs have a machine/.test(n), '360: Checks shows the check and its result'); }
  // See issue opens the issue, open and in view
  const moobRow = p.locator('tr', { hasText: 'moobable' }).first();
  await moobRow.getByRole('link', { name: 'See issue' }).click(); await W(p, 1200);
  ok(/#problem-repo-moobable/.test(p.url()) && !/tab=checks/.test(p.url()), 'See issue opens To fix at the moobable issue: ' + p.url().split('/').pop());
  ok(await p.locator('[id="problem-repo-moobable"]').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), 'the issue row is in view');
  t = flat(await main(p));
  ok(/Repository variable CRSP_RUNS_ON_WINDOWS set/.test(t) && /Why/.test(t), 'the issue is open (its checks and Why are shown)');
  // D750: Setup > Repositories > Issues
  await goSetup(p, 'Repositories');
  const itab = p.getByRole('tablist', { name: 'Repositories sections' }).getByRole('tab', { name: /^Issues/ });
  ok(/Issues 1$/.test((await itab.innerText()).trim()), 'Repositories Issues tab count is 1: ' + (await itab.innerText()).trim());
  await itab.click(); await W(p, 1200);
  t = flat(await main(p));
  ok((t.match(/moobable setup is incomplete/g) ?? []).length === 1 && /from 3 checks/.test(t), 'Repositories > Issues shows moobable once, "(from 3 checks)"');
  ok(await p.locator('main [id^="problem-"]').count() === 1, 'one issue row on Repositories > Issues');
  await p.screenshot({ path: 'look410-repo-issues.png', fullPage: true });
  ok(await noOverflow(p), 'Repositories Issues: no overflow at 1300');
  { const n = await narrow(p, 'repo-issues'); ok(/setup is incomplete/.test(n) && /Finish setup/.test(n), '360: one moobable issue with its button'); }
  // D754: Runners Kind column
  await goSetup(p, 'Runners');
  t = flat(await main(p));
  ok(!/For Keep caches/.test(t), 'no "For Keep caches" tag');
  ok(/Kind/.test(t) && /Fresh/.test(t) && /Persistent \(keeps caches\)/.test(t) && /Persistent(?! \()/.test(t), 'Runners has a Kind column: Fresh, Persistent, Persistent (keeps caches)');
  const kinds = await p.locator('tr', { hasText: 'native' }).first().innerText(); ok(/Persistent(?! \()/.test(kinds) && !/keeps caches/.test(kinds), 'a Windows host runner reads Persistent');
  const tagBesideName = await p.locator('main td a, main [role=cell] a').evaluateAll((as) => as.some((a) => a.nextElementSibling && /keeps|Keep/.test(a.nextElementSibling.textContent ?? '')));
  ok(!tagBesideName, 'nothing sits beside a runner name');
  await p.screenshot({ path: 'look410-runners.png', fullPage: true });
  ok(await noOverflow(p), 'Runners: no overflow at 1300');
  { const n = await narrow(p, 'runners'); ok(/Kind/.test(n) && /Persistent \(keeps caches\)/.test(n) && !/For Keep caches/.test(n), '360: Runners has the Kind values'); }
  await p.close();
}

console.log('--- buttons and fixes at 1300');
{
  const p = await open(1300);
  await goDoctor(p);
  await p.getByRole('button', { name: /^Choose where macOS jobs run/ }).click(); await W(p, 1200);
  ok(/\/pool\/configuration\/where/.test(p.url()), 'Choose where macOS jobs run opens Where jobs run: ' + p.url().split('127.0.0.1:5291').pop().slice(0, 40));
  await p.goBack(); await W(p, 1200);
  await p.getByRole('button', { name: /^Add a Mac machine/ }).click(); await W(p, 1200);
  ok(/\/pool\/machines\/add/.test(p.url()), 'Add a Mac machine opens Add a machine');
  await p.goBack(); await W(p, 1200);
  // Update agent
  await p.getByRole('button', { name: /^Update agent/ }).click(); await W(p, 700);
  ok(await p.getByRole('button', { name: /Updating/ }).count() >= 1, 'Update agent shows its busy state');
  await W(p, 5500);
  let t = flat(await main(p));
  ok(await p.getByRole('button', { name: /^Update agent/ }).count() === 0 && /6 to fix · 1 warning · 75 checks/.test(t), 'Update agent done: the warning is gone, "6 to fix · 1 warning"');
  // Finish setup
  await p.getByRole('button', { name: /^Finish setup/ }).click(); await W(p, 700);
  ok(await p.getByRole('button', { name: /Finishing setup/ }).count() >= 1, 'Finish setup shows its busy state');
  await W(p, 5500);
  t = flat(await main(p));
  ok(!/moobable setup is incomplete/.test(t) && /5 to fix · 1 warning · 75 checks/.test(t), 'Finish setup done: the issue is gone, "5 to fix · 1 warning"');
  await p.getByRole('tab', { name: /^Checks/ }).click(); await W(p, 900);
  const moob = await p.locator('tr', { hasText: 'moobable' }).evaluateAll((trs) => trs.map((r) => r.innerText.replace(/\s+/g, ' ')));
  ok(moob.length >= 3 && moob.every((x) => /pass/i.test(x)), 'moobable\'s 3 checks pass now');
  t = flat(await main(p));
  ok(/\b5 failed · 1 warning · 69 passed\b/.test(t), 'Checks tab counts follow: ' + (t.match(/\d+ failed · \d+ warnings? · \d+ passed/) ?? [''])[0]);
  await goSetup(p, 'Repositories');
  const itab = p.getByRole('tablist', { name: 'Repositories sections' }).getByRole('tab', { name: /^Issues/ });
  ok(/Issues$/.test((await itab.innerText()).trim()), 'Repositories Issues tab has no count after the fix');
  await p.close();
}
clearTimeout(dog);
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
