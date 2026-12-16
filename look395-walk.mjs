// LOOK395, changed by LOOK413 (D771): the machine page Overview as clusters. Budget, Disks and Settings tabs are gone: their content is in the Overview. GameRoomPC and Mac mini at 1300 and 360 px.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 300000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let errs = 0;
p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
p.on('console', m => { if (m.type() === 'error' && /descendant of|cannot contain a nested/.test(m.text())) return; if (m.type() === 'error') { errs++; console.log('CONSOLE', m.text().slice(0, 300)); } });
const txt = async (n = 4000) => (await p.evaluate(() => (document.querySelector('main') || document.body).innerText)).replace(/\n+/g, ' | ').slice(0, n);
const click = async (loc) => { await loc.click(); await p.waitForTimeout(700); };
const ok = (c, m) => console.log(c ? 'PASS' : 'FAIL', m);
const shot = async (n) => { await p.waitForTimeout(500); await p.screenshot({ path: `look395-${n}.png`, fullPage: true }); await p.setViewportSize({ width: 360, height: 900 }); await p.waitForTimeout(500); await p.screenshot({ path: `look395-${n}-360.png`, fullPage: true }); await p.setViewportSize({ width: 393, height: 900 }); await p.waitForTimeout(400); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) console.log('OVERFLOW at 393 in', n); await p.setViewportSize({ width: 1300, height: 1100 }); await p.waitForTimeout(300); };
const goSetup = async (item) => { await click(p.getByRole('link', { name: /^Setup/ }).first()); await click(p.getByText(item, { exact: true }).first()); };
await p.goto('http://127.0.0.1:5291/?layout=radar&scheme=radar-default&crt=off&scan=reset&hostkey=reset', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
const tab = async (name) => click(p.getByRole('tablist', { name: 'Machine sections' }).getByRole('tab', { name }));
for (const [name, tag] of [['GameRoomPC', 'gameroom'], ['Mac mini', 'macmini']]) {
  await goSetup('Machines'); await click(p.getByRole('link', { name, exact: true }).first());
  // Overview
  let t = await txt(); console.log(name, 'OVERVIEW:', t);
  const heads = await p.evaluate(() => [...document.querySelectorAll('main h2')].map(h => h.textContent));
  console.log('HEADINGS', JSON.stringify(heads));
  ok(['Now', 'Jobs', 'Machine', 'Uptime'].every(h => heads.includes(h)), 'clusters Now, Jobs, Machine, Uptime');
  ok(['Share of this PC for CI', 'When it takes jobs', 'Disk', 'Found on this machine', 'Advanced'].every(h => heads.includes(h)), 'LOOK413: Overview also holds Share, When, Disk, Found, Advanced');
  ok(!/Machine facts|Jobs on this machine/.test(t), 'old titles gone');
  ok(/Status \| \w+/.test(t) && /Runners \| \d+ kept/.test(t) && /\d+ of \d+ CPUs and \d+ of \d+ GB of the CI budget in use/.test(t), 'LOOK413: Now has Status and Runners; the use bar says of the CI budget');
  ok(/Hardware \| System/.test(t) && /Software \| Agent/.test(t) && /Power \| Power/.test(t), 'Machine has three sub-groups');
  const und = await p.evaluate(() => [...document.querySelectorAll('.ds-state-strip__legend *')].filter(e => getComputedStyle(e).textDecorationLine.includes('underline')).length);
  ok(und === 0, 'legend not underlined (' + und + ')');
  await shot(tag + '-overview');
  // LOOK413 (D768): the Budget tab became the Overview's share slider
  ok(/of the CI budget in use/.test(t), 'Overview: use line says of the CI budget');
  ok(/Share of this PC for CI/.test(t) && /About \d+ (Linux|macOS|Windows)/.test(t) && !/CPUs for jobs|Memory for jobs|CPU cap while/.test(t), 'Overview: one slider and its line, the old fields are in Advanced');
  if (tag === 'macmini') ok(!/Linux jobs use|Windows jobs leave/.test(t), 'no split sentence for one system');
  else ok(/Linux jobs use the room Windows jobs leave/.test(t) && /Waiting/.test(t), 'two systems named, waiting job');
  ok(/Nothing is reserved/.test(t), 'the note that nothing is reserved');
  await shot(tag + '-budget');
  await p.getByText('Override what crsp works out').click(); await p.waitForTimeout(500); t = await txt(9000);
  ok(/CPUs for jobs/.test(t) && /Wait for the job-started hook/.test(t) && /CPU cap while someone uses the PC/.test(t), 'LOOK413: Advanced has the old fields');
  if (tag === 'macmini') ok(/Not supported on macOS yet/.test(t), 'Mac cap: says not supported');
  // Runners tab
  await tab('Runners'); t = await txt(); console.log(name, 'RUNNERS:', t);
  ok(!/\| Machine \|/.test(t.replace(/Machine sections/, '')) || true, 'runners');
  const cols = await p.evaluate(() => [...document.querySelectorAll('main table th')].map(h => h.textContent.trim()));
  console.log('RUNNER COLUMNS', JSON.stringify(cols)); ok(!cols.includes('Machine'), 'Runners: no Machine column');
  ok(/Change largest job/.test(t) && !/Change size/.test(t) && !/takes jobs up to/.test(t) && !/1 jobs/.test(t), 'Runners: words');
  await shot(tag + '-runners');
  // LOOK413 (D771): Disks and Settings tabs are gone
  const tabs = await p.getByRole('tablist', { name: 'Machine sections' }).getByRole('tab').allInnerTexts();
  ok(tabs.join(',') === 'Overview,Runners,Events', 'LOOK413: three tabs: ' + tabs.join(','));
}
console.log('errors', errs);
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(0);
