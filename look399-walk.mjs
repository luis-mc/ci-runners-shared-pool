// LOOK399: Settings home regrouped in topic frames (D727), Defaults for new machines and Cloud overflow link (D728). 1300, 393 and 360 px.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 300000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let errs = 0;
p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
p.on('console', m => { if (m.type() === 'error' && /descendant of|cannot contain a nested/.test(m.text())) return; if (m.type() === 'error') { errs++; console.log('CONSOLE', m.text().slice(0, 300)); } });
const txt = async (n = 4000) => (await p.evaluate(() => (document.querySelector('main') || document.body).innerText)).replace(/\n+/g, ' | ').slice(0, n);
const ok = (c, m) => console.log(c ? 'PASS' : 'FAIL', m);
const BASE = 'http://127.0.0.1:5291/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset';
const home = async () => { await p.goto(BASE, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200); if (p.viewportSize().width < 500) await p.goto('http://127.0.0.1:5291/settings', { waitUntil: 'networkidle' }); else await p.getByRole('link', { name: /^Settings/ }).first().click(); await p.waitForTimeout(900); };
const shot = async (n) => { for (const [w, h, tag] of [[1300, 1100, ''], [393, 900, '-393'], [360, 900, '-360']]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); if (w !== 1300 && await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) console.log('OVERFLOW at', w, 'in', n); if (w !== 393) await p.screenshot({ path: `look399-${n}${tag}.png`, fullPage: true }); } await p.setViewportSize({ width: 1300, height: 1100 }); await p.waitForTimeout(300); };
await home();
const frames = await p.evaluate(() => [...document.querySelectorAll('main h2')].map(h => h.textContent.trim()));
console.log('FRAMES', JSON.stringify(frames));
const want = ['You', 'People and access', 'Updates', 'Notices', 'GitHub', 'Data and history', 'Network', 'Jobs'];
ok(want.every((w, i) => frames[i] && frames[i].startsWith(w)), 'eight topic frames in the order of D727');
ok(!frames.some(f => /Advanced|System/.test(f)), 'no Advanced or System frame');
let t = await txt(); console.log(t);
ok(/Look \| \w[\w ]* . Tokyo Night . system/.test(t), 'Look row says layout, scheme, mode');
ok(!/1 hours/.test(t), 'no "1 hours"');
ok(/Defaults for new machines/.test(t) && !/\bBudgets\b/.test(t) && /each machine's Budget tab can change it/.test(t), 'Budgets renamed');
const cols = await p.evaluate(() => { const f = [...document.querySelectorAll('main h2')].slice(0, 3).map(h => h.getBoundingClientRect().left); return f; });
ok(cols[1] > cols[0] + 100 || cols[2] > cols[0] + 100, 'two columns at 1300 ' + JSON.stringify(cols));
await shot('home');
const rows = [['Look', 'Look'], ['Stay signed in', 'Stay signed in'], ['Users', 'Users'], ['Sign-in address', 'Sign-in address'], ['CLI tokens', 'CLI tokens'], ['Tray links', 'Tray links'], ['Update window', 'Update window'], ['Agent installers', 'Agent installers'], ['Notices', 'Notices'], ['GitHub App key', 'GitHub App key'], ['Webhooks', 'Webhooks'], ['Keep job history', 'Keep job history'], ['Log retention', 'Log retention'], ['Backups', 'Backups'], ['Config export', 'Config export'], ['Audit log', 'Audit log'], ['Network ports', 'Network ports'], ['Scan the local network', 'Scan'], ['Metrics', 'Metrics'], ['Defaults for new machines', 'Defaults for new machines'], ['Cloud overflow', 'Pool']];
for (const w of [1300, 360]) {
  await p.setViewportSize({ width: w, height: w === 360 ? 900 : 1100 });
  for (const [name, h1] of rows) {
    await home(); await p.setViewportSize({ width: w, height: w === 360 ? 900 : 1100 });
    const link = p.locator('main').getByText(name, { exact: true })[name === 'Notices' ? 'last' : 'first']();
    if (!(await link.count())) { ok(false, `${w}: row ${name} found`); continue; }
    await link.click(); await p.waitForTimeout(900);
    const hs = await p.evaluate(() => [...document.querySelectorAll('h1')].map(h => h.textContent.trim()).join(' / '));
    ok(new RegExp(h1, 'i').test(hs), `${w}: ${name} opens "${hs}"`);
    if (w === 1300 && name === 'Cloud overflow') { ok(/\/pool\/configuration\/cloud/.test(p.url()), 'Cloud overflow opens Cloud connectors: ' + p.url()); await shot('cloud'); }
    if (w === 1300 && name === 'Defaults for new machines') { const tt = await txt(); console.log(tt.slice(0, 700)); ok(/Budget tab/.test(tt) && /added/.test(tt), 'defaults page explains'); await shot('defaults'); }
  }
}
await p.goto('http://127.0.0.1:5291/settings/cloud', { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
ok(/pool\/configuration\/cloud/.test(p.url()), 'old /settings/cloud address opens the Cloud connectors tab');
console.log('errors', errs);
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(0);
