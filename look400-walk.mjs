// LOOK400: Settings home as five tabs (D729). 1300, 393 and 360 px. Every row opens its page from its tab; the tab is in the address; Back returns to the tab.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 420000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let errs = 0, fails = 0;
p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
p.on('console', m => { if (m.type() === 'error' && /descendant of|cannot contain a nested/.test(m.text())) return; if (m.type() === 'error') { errs++; console.log('CONSOLE', m.text().slice(0, 300)); } });
const txt = async (n = 4000) => (await p.evaluate(() => (document.querySelector('main') || document.body).innerText)).replace(/\n+/g, ' | ').slice(0, n);
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const ORIGIN = 'http://127.0.0.1:5291';
const BASE = ORIGIN + '/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset';
const home = async () => { await p.goto(BASE, { waitUntil: 'networkidle' }); await p.waitForTimeout(1000); await p.goto(ORIGIN + '/settings', { waitUntil: 'networkidle' }); await p.waitForTimeout(700); };
const TABS = [
  ['you', 'You', ['Look', 'Stay signed in'], ['You']],
  ['access', 'Access', ['Users', 'Sign-in address', 'CLI tokens', 'Tray links', 'GitHub App key', 'Webhooks'], ['People and access', 'GitHub']],
  ['updates', 'Updates and notices', ['Update window', 'Agent installers', 'Notices'], ['Updates', 'Notices']],
  ['data', 'Data', ['Keep job history', 'Log retention', 'Backups', 'Config export', 'Audit log'], ['Data and history']],
  ['network', 'Network and jobs', ['Network ports', 'Scan the local network', 'Metrics', 'Defaults for new machines', 'Cloud overflow'], ['Network', 'Jobs']],
];
const H1 = { 'Stay signed in': 'Stay signed in', 'Scan the local network': 'Scan', 'Cloud overflow': 'Pool', 'Update window': 'Update window' };
const openTab = async (id, label) => { const t = p.getByRole('tab', { name: new RegExp('^' + label + ' \\d') }); if (await t.count()) await t.first().click(); else await p.getByText(new RegExp('^' + label + ' \\d')).first().click(); await p.waitForTimeout(500); };
const shot = async (n) => { for (const [w, h, tag] of [[1300, 1100, ''], [393, 900, '-393'], [360, 900, '-360']]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) console.log('OVERFLOW at', w, 'in', n); if (w !== 393) await p.screenshot({ path: `look400-${n}${tag}.png`, fullPage: true }); } await p.setViewportSize({ width: 1300, height: 1100 }); await p.waitForTimeout(300); };
await home();
ok(!/[?&]tab=/.test(p.url()), 'old /settings link opens without tab');
let tabLabels = await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].map(t => t.textContent.trim()).filter(t => /\d$/.test(t)));
console.log('TABS', JSON.stringify(tabLabels));
ok(tabLabels.length === 5, 'five tabs');
ok(await p.evaluate(() => /Last change/.test(document.querySelector('main').innerText)), 'last change line on You');
for (const [id, label, rows, groups] of TABS) {
  await home(); await openTab(id, label);
  ok(id === 'you' ? !/tab=/.test(p.url()) : p.url().endsWith('tab=' + id), `${id}: tab in address ${p.url()}`);
  const frames = await p.evaluate(() => [...document.querySelectorAll('main h2')].map(h => h.textContent.trim()));
  ok(groups.every((g, i) => frames[i] && frames[i].startsWith(g)) && frames.length === groups.length, `${id}: frames ${JSON.stringify(frames)}`);
  const lastLine = await p.evaluate(() => /Last change.*Open the audit log/s.test(document.querySelector('main').innerText));
  ok(lastLine, `${id}: Last change line under the frames`);
  const ys = await p.evaluate(() => [...document.querySelectorAll('main h2')].map(h => Math.round(h.getBoundingClientRect().left)));
  ok(new Set(ys).size === 1, `${id}: frames in one column ${JSON.stringify(ys)}`);
  await shot(id);
}
// direct address and rows
for (const w of [1300, 360]) {
  for (const [id, label, rows] of TABS) {
    for (const name of rows) {
      await p.setViewportSize({ width: w, height: w === 360 ? 900 : 1100 });
      await p.goto(ORIGIN + '/settings' + (id === 'you' ? '' : '?tab=' + id), { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
      const link = p.locator('main').getByText(name, { exact: true })[name === 'Notices' ? 'last' : 'first']();
      if (!(await link.count())) { ok(false, `${w}: row ${name} found on ${id}`); continue; }
      await link.click(); await p.waitForTimeout(800);
      const hs = await p.evaluate(() => [...document.querySelectorAll('h1')].map(h => h.textContent.trim()).join(' / '));
      ok(new RegExp(H1[name] || name, 'i').test(hs), `${w}: ${id}/${name} opens "${hs}"`);
      if (name === 'Cloud overflow') { ok(/pool\/configuration\/cloud/.test(p.url()), 'Cloud overflow opens Cloud connectors'); continue; }
      // The prototype's frames draw the place as a band, not links, so Back is the browser's: the tab switch replaces the address, so it returns to the tab.
      const want = id === 'you' ? '/settings' : '/settings?tab=' + id;
      await p.goBack(); await p.waitForTimeout(700);
      ok(p.url() === ORIGIN + want, `${w}: ${name} Back returns to ${p.url()}`);
      const cur = await p.evaluate(() => [...document.querySelectorAll('[role=tab][aria-selected=true]')].map(t => t.textContent.trim()).find(t => /\d$/.test(t))); ok(new RegExp('^' + label).test(cur || ''), `${w}: tab "${cur}" selected`);
    }
  }
}
// Help
await p.setViewportSize({ width: 1300, height: 1100 });
await p.goto(ORIGIN + '/help/settings', { waitUntil: 'networkidle' }); await p.waitForTimeout(900);
const ht = await txt(6000); console.log(ht.slice(0, 900));
ok(/You \| You \|/.test(ht) || /Access/.test(ht), 'help names tabs');
ok(['You', 'Access', 'Updates and notices', 'Data', 'Network and jobs'].every(t => ht.includes(t)), 'help lists the five tabs');
await p.screenshot({ path: 'look400-help.png', fullPage: true });
console.log('errors', errs, 'fails', fails);
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(0);
