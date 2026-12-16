// LOOK392 (original: the Add runners wizard) repaired by LOOK417. The stand-alone Add runners wizard is gone (LOOK393, D712, D715) and the
// kept-runner form is decided away (D781: crsp places and sizes them), so the pick / size / review / done steps and the "Next disabled with
// a reason" checks are deleted. What is left is the one thing an old link still does: open the machine's Runners tab (D715).
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
let errs = 0, fails = 0;
p.on('pageerror', e => { errs++; console.log('ERR', e.message); });
p.on('console', m => { if (m.type() === 'error' && !/descendant of|cannot contain a nested/.test(m.text())) { errs++; console.log('CONSOLE', m.text().slice(0, 300)); } });
const txt = async (n = 700) => (await p.evaluate(() => (document.querySelector('main') || document.body).innerText)).replace(/\n+/g, ' | ').slice(0, n);
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const w = (ms = 1500) => p.waitForTimeout(ms);
const go = async (path) => { await p.goto('http://127.0.0.1:5291' + path + (path.includes('?') ? '&' : '?') + 'layout=radar&scheme=radar-default&crt=off', { waitUntil: 'networkidle' }); await w(2200); };

// Setup > Runners is a read-only list: no Add runners button or link (LOOK393)
await p.goto('http://127.0.0.1:5291/?layout=radar&scheme=radar-default&crt=off', { waitUntil: 'networkidle' }); await w();
await p.getByRole('link', { name: /^Setup/ }).first().click(); await w(800);
await p.getByText('Runners', { exact: true }).first().click(); await w(1000);
ok(!(await p.getByRole('button', { name: /Add runners/ }).count()) && !(await p.getByRole('link', { name: /Add runners/ }).count()), 'Setup > Runners has no Add runners button or link');

// An old Add runners address lands on the machine's Runners tab (D715)
await go('/pool/runners/add?machine=gameroompc');
ok(/\/pool\/machines\/gameroompc/.test(p.url()) && /tab=runners/.test(p.url()), 'old address with a machine lands on that machine\'s Runners tab: ' + p.url().split('5291').pop());
ok(/Runners on GameRoomPC/.test(await txt(1500)), 'the Runners tab of GameRoomPC shows its runners');
await go('/pool/runners/add?machine=linuxsrv');
const t = await txt(2500); console.log('LINUX:', t);
ok(/tab=runners/.test(p.url()) && /Linux jobs run in a fresh container each time/.test(t), 'a Linux-only machine lands on its Runners tab and says each job gets a fresh container');
await go('/pool/runners/add?os=windows');
ok(/\/pool\/machines\//.test(p.url()) && /tab=runners/.test(p.url()), 'old address with only a system lands on the first machine of that system: ' + p.url().split('5291').pop());
await go('/pool/runners/add');
ok(/\/pool\/machines/.test(p.url()) && !/tab=runners/.test(p.url()), 'old address with nothing lands on Machines: ' + p.url().split('5291').pop());
console.log('errors', errs, 'fails', fails);
await b.close();
