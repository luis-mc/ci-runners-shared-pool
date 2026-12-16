// LOOK417 (LOOK414 round 2, builder A; owner D780, D781, D801, F2 to F7): Add a machine in at most about 4 clicks per machine.
// This PC, an SSH Linux machine that is a Proxmox container, a Windows VM joined by a link, and an SSH Mac, each at 1300 and 393 px,
// by clicks from home, with no horizontal overflow. Clicks are counted from the first press inside Add a machine.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 1200000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const BASE = 'http://127.0.0.1:5291';
const HOME = BASE + '/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset';
const W = (p, n = 800) => p.waitForTimeout(n);
const main = async (p) => (await p.evaluate(() => document.querySelector('main').innerText)).replace(/\s+/g, ' ');
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const open = async (width) => {
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(HOME, { waitUntil: 'networkidle' }); await W(p, 1000);
  await p.getByRole('link', { name: /^Setup/ }).first().click(); await W(p, 800);
  await p.getByRole('tab', { name: 'Machines', exact: true }).first().click(); await W(p, 900);
  await p.getByText(/Add a machine/).first().click(); await W(p, 1200);
  if (width !== 1300) { await p.setViewportSize({ width, height: 900 }); await W(p, 600); }
  p.clicks = 0;
  p.click = async (loc, what) => { p.clicks++; process.stderr.write(`click ${p.clicks} ${what}\n`); await loc.click(); await W(p, 500); };
  return p;
};
const allow = async (p) => { const a = p.getByRole('button', { name: 'Allow scanning' }); if (await a.count()) await p.click(a, 'Allow scanning'); };
const rowOf = (p, name) => p.getByRole('row', { name: new RegExp(name) });
const waitRow = async (p, name) => { await rowOf(p, name).first().waitFor({ timeout: 20000 }); await W(p, 300); };
const waitText = async (p, re, ms = 40000) => {
  try { await p.getByText(re).first().waitFor({ timeout: ms }); }
  catch (e) { console.log('WAIT FAILED', String(re), (await main(p)).slice(0, 900)); throw e; }
};
const STEPS = /Find|Sign in|Open on that computer|Joining|Get ready|Check|Done/g;

for (const width of [1300, 393]) {
  console.log('=== width', width);

  // ---- The first screen: one list, no Where, a fixed step row, Proxmox and Mac words
  {
    const p = await open(width);
    await allow(p);
    await waitRow(p, 'Studio MacBook');
    await waitRow(p, 'OFFICE-PC');
    await waitRow(p, 'Mac mini \\(new\\)');
    const t = await main(p);
    ok(!/Where does the machine run|Local machine/.test(t), 'F5: no Where question (the first screen is the list)');
    ok(await p.getByRole('radio', { name: /Local machine/ }).count() === 0, 'F5: no "Local machine" choice');
    ok(/This PC/.test(t) && /Add this PC/.test(t) && /AWS machine/.test(t), 'F5: This PC and AWS machine are rows of the list');
    ok(/Proxmox host: crsp runs in its containers or VMs, not on the host/.test(t), 'D801: the Proxmox host row says crsp runs in its guests');
    ok(await rowOf(p, '^pve').getByRole('button', { name: /^Pick/ }).count() === 0, 'D801: the Proxmox host has no Pick button');
    ok(/Proxmox container\. SSH is open/.test(t) && /Proxmox VM\. No remote sign-in/.test(t), 'D801: container and VM rows are named');
    ok(/Turn on Remote Login in System Settings > General > Sharing/.test(t), 'F7: the Mac with Remote Login off says how to turn it on');
    ok(await noOverflow(p), `find: no overflow at ${width}`);
    await p.screenshot({ path: `look417-find-${width}.png`, fullPage: true });
    const row = async () => (await main(p)).match(/Find .*?Done/)?.[0] ?? '';
    const before = await row();
    ok((before.match(STEPS) ?? []).length === 6, 'F5: six steps Find, Sign in or Open, Joining, Get ready, Check, Done: ' + before);
    await p.click(rowOf(p, 'docker-lxc').getByRole('button', { name: /^Pick/ }), 'Pick docker-lxc'); await W(p, 800);
    const t2 = await main(p);
    const after = await row();
    ok((after.match(STEPS) ?? []).length === 6, 'F5: the step row keeps six steps after a pick: ' + after);
    ok(!/Review/.test(t2), 'F5: no Review step');
    ok(!/fresh containers\?|Persistent runners|Largest job|None for now|Medium/.test(t2), 'D780/D781: no container question, no runner count, no Largest job, no Medium warning on the sign-in step');
    ok(/Runs Linux jobs in fresh containers/.test(t2), 'D780: "Runs" is a fact: ' + (t2.match(/Runs[^.]{0,60}/) ?? [''])[0]);
    ok(/What crsp does with admin rights/.test(t2), 'D780: what crsp does with admin rights is on the sign-in step');
    ok(/usually root/.test(t2), 'F4: the user help says a Proxmox container is usually root');
    ok(await p.getByRole('textbox', { name: /^User/ }).inputValue() === 'root', 'F4: the user is filled in with root');
    ok(await noOverflow(p), `sign in: no overflow at ${width}`);
    await p.screenshot({ path: `look417-signin-${width}.png`, fullPage: true });
    await p.close();
  }

  // ---- 1. This PC
  {
    const p = await open(width);
    await allow(p);
    await waitRow(p, 'This PC');
    await p.click(rowOf(p, 'This PC').getByRole('button', { name: /^Add this PC/ }), 'Add this PC');
    await waitText(p, /The machine joined the pool/, 30000); await W(p, 800);
    const t = await main(p);
    console.log('THIS PC DONE:', t.slice(0, 700));
    ok(/Mini-PC \(this PC\)/.test(t) && /Windows/.test(t), 'F3: Done shows this PC (Windows), not another machine');
    ok(!/Linux server|EPYC|128 GB/.test(t), 'F3: no data of another machine');
    ok(!/measured|7 days/i.test(t) && /estimate until 24 hours of use/i.test(t), 'F3: an estimate until 24 hours of use, no "measured, 7 days"');
    ok(/Runs Windows jobs; Linux jobs in fresh containers \(WSL 2\)/.test(t), 'D780: Done says what it runs');
    ok(!/No container engine answers/.test(t), 'F3: no false "no container engine" door on this PC');
    ok(await noOverflow(p), `this PC done: no overflow at ${width}`);
    await p.screenshot({ path: `look417-thispc-${width}.png`, fullPage: true });
    console.log(`CLICKS This PC (${width}): ${p.clicks}`);
    ok(p.clicks <= 3, `This PC: ${p.clicks} clicks (Allow scanning once, Add this PC)`);
    await p.close();
  }

  // ---- 2. SSH Linux, a Proxmox container
  {
    const p = await open(width);
    await allow(p);
    await waitRow(p, 'docker-lxc');
    await p.click(rowOf(p, 'docker-lxc').getByRole('button', { name: /^Pick/ }), 'Pick docker-lxc');
    await p.getByLabel(/^Password of/).fill('secret');
    await p.click(p.getByRole('button', { name: 'Connect and install' }), 'Connect and install');
    await waitText(p, /Turn on Nesting and keyctl/, 60000); await W(p, 500);
    let t = await main(p);
    ok(/Docker can run in this container/.test(t) && /Options > Features/.test(t), 'D801: Get ready names the one Proxmox setting for the container');
    ok(await noOverflow(p), `lxc get ready: no overflow at ${width}`);
    await p.screenshot({ path: `look417-lxc-ready-${width}.png`, fullPage: true });
    await p.click(p.getByRole('button', { name: 'Check again' }).first(), 'Check again');
    await waitText(p, /passed its check/, 90000); await W(p, 600);
    t = await main(p);
    ok(/docker-lxc joined the pool and passed its check/.test(t), 'LXC: Done after Check again');
    ok(/Runs Linux jobs in fresh containers/.test(t) && !/measured/i.test(t), 'LXC: Done facts');
    ok(await noOverflow(p), `lxc done: no overflow at ${width}`);
    await p.screenshot({ path: `look417-lxc-done-${width}.png`, fullPage: true });
    console.log(`CLICKS LXC (${width}): ${p.clicks}`);
    ok(p.clicks <= 5, `SSH Linux (Proxmox LXC): ${p.clicks} clicks (Allow scanning once, Pick, Connect and install, Check again)`);
    await p.close();
  }

  // ---- 3. Windows VM joined by a link
  {
    const p = await open(width);
    await allow(p);
    await waitRow(p, 'win-vm');
    await p.click(rowOf(p, 'win-vm').getByRole('button', { name: /^Pick/ }), 'Pick win-vm');
    const t0 = await main(p);
    ok(/Open a short link on win-vm/.test(t0) && await p.getByRole('button', { name: 'Make the link' }).count() === 1, 'VM: the step opens a link on win-vm');
    ok(!/Persistent runners|Largest job|fresh containers\?/.test(t0), 'D780: no runner questions for the VM either');
    await p.click(p.getByRole('button', { name: 'Make the link' }), 'Make the link');
    await waitText(p, /processor type to host/, 90000); await W(p, 500);
    let t = await main(p);
    ok(/Windows can run virtual machines here/.test(t) && /Hardware > Processors/.test(t), 'D801: Get ready names the processor type for the VM');
    ok(await noOverflow(p), `vm get ready: no overflow at ${width}`);
    await p.screenshot({ path: `look417-vm-ready-${width}.png`, fullPage: true });
    await p.click(p.getByRole('button', { name: 'Check again' }).first(), 'Check again');
    await waitText(p, /must restart/, 90000); await W(p, 500);
    await p.click(p.getByRole('button', { name: 'Restart now' }).first(), 'Restart now');
    await waitText(p, /passed its check/, 120000); await W(p, 600);
    t = await main(p);
    ok(/win-vm joined the pool and passed its check/.test(t), 'VM: Done after the restart with no further click');
    ok(/Runs Windows jobs; Linux jobs in fresh containers \(WSL 2\)/.test(t) && !/measured/i.test(t), 'VM: Done facts');
    ok(await noOverflow(p), `vm done: no overflow at ${width}`);
    await p.screenshot({ path: `look417-vm-done-${width}.png`, fullPage: true });
    console.log(`CLICKS VM (${width}): ${p.clicks}`);
    ok(p.clicks <= 6, `Windows VM by link: ${p.clicks} clicks (Allow scanning once, Pick, Make the link, Check again, Restart now)`);
    await p.close();
  }

  // ---- 4. SSH Mac
  {
    const p = await open(width);
    await allow(p);
    await waitRow(p, 'Studio MacBook');
    await p.click(rowOf(p, 'Studio MacBook').getByRole('button', { name: /^Pick/ }), 'Pick Studio MacBook');
    const t0 = await main(p);
    ok(!/Medium|above the whole CI budget|Largest job/.test(t0), 'F6: no Medium warning on the Mac');
    ok(/Runs macOS jobs in Tart VMs/.test(t0), 'D780: the Mac runs macOS jobs in Tart VMs, a fact');
    await p.getByRole('textbox', { name: /^User/ }).fill('admin');
    await p.getByLabel(/^Password of/).fill('secret');
    await p.click(p.getByRole('button', { name: 'Connect and install' }), 'Connect and install');
    await waitText(p, /passed its check/, 90000); await W(p, 600);
    const t = await main(p);
    ok(/Studio MacBook joined the pool and passed its check/.test(t), 'Mac: Done by itself after Connect');
    ok(/Runs macOS jobs in Tart VMs/.test(t) && /Apple M2/.test(t) && !/measured/i.test(t), 'Mac: Done facts');
    ok(await noOverflow(p), `mac done: no overflow at ${width}`);
    await p.screenshot({ path: `look417-mac-done-${width}.png`, fullPage: true });
    console.log(`CLICKS Mac (${width}): ${p.clicks}`);
    ok(p.clicks <= 4, `SSH Mac: ${p.clicks} clicks (Allow scanning once, Pick, Connect and install)`);
    await p.close();
  }
}
clearTimeout(dog);
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
