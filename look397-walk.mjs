// LOOK397: the repository page in tabs (Overview, Setup steps, Jobs, Image, Policy). ci-runners-shared-pool (on crsp) and lan-link (not yet),
// each tab at 1300 and 360 px, 393 px checked for overflow.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 300000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let errs = 0;
p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
p.on('console', m => { if (m.type() === 'error' && /descendant of|cannot contain a nested/.test(m.text())) return; if (m.type() === 'error') { errs++; console.log('CONSOLE', m.text().slice(0, 300)); } });
const txt = async (n = 5000) => (await p.evaluate(() => (document.querySelector('main') || document.body).innerText)).replace(/\n+/g, ' | ').slice(0, n);
const click = async (loc) => { await loc.click(); await p.waitForTimeout(700); };
const ok = (c, m) => console.log(c ? 'PASS' : 'FAIL', m);
const shot = async (n) => { await p.waitForTimeout(500); await p.screenshot({ path: `look397-${n}.png`, fullPage: true }); await p.setViewportSize({ width: 360, height: 900 }); await p.waitForTimeout(500); await p.screenshot({ path: `look397-${n}-360.png`, fullPage: true }); await p.setViewportSize({ width: 393, height: 900 }); await p.waitForTimeout(400); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) console.log('OVERFLOW at 393 in', n); await p.setViewportSize({ width: 1300, height: 1100 }); await p.waitForTimeout(300); };
const tab = async (name) => click(p.getByRole('tablist', { name: 'Repository sections' }).getByRole('tab', { name }));
for (const [flag, name, tag] of [['', 'ci-runners-shared-pool', 'crsp'], ['&problem=repooff', 'lan-link', 'notyet'], ['', 'padevia', 'padevia']]) {
  await p.goto('http://127.0.0.1:5291/?layout=radar&scheme=radar-default&crt=off&scan=reset&hostkey=reset' + flag, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await click(p.getByRole('link', { name: /^Setup/ }).first()); await click(p.getByText('Repositories', { exact: true }).first());
  await click(p.getByRole('link', { name, exact: true }).first());
  let t = await txt(); console.log('=====', name, 'OVERVIEW:', t);
  const tabs = await p.getByRole('tablist', { name: 'Repository sections' }).getByRole('tab').allTextContents();
  console.log('TABS', JSON.stringify(tabs));
  ok(JSON.stringify(tabs) === JSON.stringify(['Overview', 'Setup steps', 'Jobs', 'Image', 'Policy']), 'five tabs');
  ok(!/pool on.*Jobs go to: pool off|pool off.*Why.*pool on/.test(t), 'no contradiction');
  await shot(tag + '-overview');
  await tab('Setup steps'); t = await txt(); console.log(name, 'STEPS:', t); await shot(tag + '-steps');
  await tab('Jobs'); t = await txt(); console.log(name, 'JOBS:', t); await shot(tag + '-jobs');
  await tab('Image'); t = await txt(); console.log(name, 'IMAGE:', t); ok(!/Use this profile/.test(t) && (t.match(/Adds nothing/g) ?? []).length <= 1, 'Image: no duplicated notes, no disabled button'); await shot(tag + '-image');
  await tab('Policy'); t = await txt(); console.log(name, 'POLICY:', t); ok(/Default: 6/.test(t), 'Policy: Default: 6'); await shot(tag + '-policy');
}
console.log('errors', errs);
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(0);
