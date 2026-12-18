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
// LOOK425 (R4-6, D810): a Proxmox guest picked from its scan row passes its first check (the row showed the setting); `?check=fail` keeps the failing path.
const open = async (width, more = '') => {
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(HOME + more, { waitUntil: 'networkidle' }); await W(p, 1000);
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
// With `?check=fail` the first real job fails once as well: press Check again once more, then wait for the pass.
// LOOK461 (D821): the Runners step sits between Check and Done: nothing is made until Make these runners is pressed.
const makeRunners = async (p) => { const mk = p.getByRole('button', { name: 'Make these runners' }); if (await mk.count() && await mk.first().isEnabled()) { p.clicks = (p.clicks ?? 0) + 1; await mk.first().click(); await W(p, 800); return true; } return false; };
const passed = async (p, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (/passed its check/.test(await main(p))) return; await makeRunners(p); await W(p, 500); } throw new Error('no Done'); };
const passCheck = async (p, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const t = await main(p);
    if (/passed its check/.test(t)) return;
    if (await makeRunners(p)) continue;
    const b = p.getByRole('button', { name: 'Check again' });
    if (/The check did not pass/.test(t) && await b.count()) await p.click(b.first(), 'Check again (the job)');
    await W(p, 800);
  }
  throw new Error('no pass');
};
const waitText = async (p, re, ms = 40000) => {
  try { await p.getByText(re).first().waitFor({ timeout: ms }); }
  catch (e) { console.log('WAIT FAILED', String(re), (await main(p)).slice(0, 900)); throw e; }
};
// LOOK421 (N9): every control on the page has an accessible name (the aria snapshot has no nameless button, field or link).
const unnamed = async (p) => (await p.locator('main').ariaSnapshot()).split('\n').filter((l) => /^\s*- (button|textbox|combobox|spinbutton|link|checkbox|radio)(?: \[[^\]]*\])*:?\s*$/.test(l));
// LOOK421 (N14): the step row is not covered, and the action bar comes after the step content, inside the page flow order.
const wizardOrder = (p) => p.evaluate(() => {
  const steps = document.querySelector('.ds-wizard .ds-steps'); const body = document.querySelector('.ds-wizard__body'); const bar = document.querySelector('.ds-action-bar');
  if (!steps || !body || !bar) return { ok: false, why: 'missing part' };
  const df = (a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  steps.scrollIntoView({ block: 'start' });
  const r = steps.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 12);
  return { ok: df(steps, body) && df(body, bar), covered: !hit || !steps.contains(hit), stepsShown: r.height > 0 };
});
const STEPS = /Find|Sign in|Open on that computer|Joining|Get ready|Check|Runners|Done/g;

for (const width of [1300, 393]) {
  console.log('=== width', width);

  // ---- The first screen: one list, no Where, a fixed step row, Proxmox and Mac words
  {
    const p = await open(width);
    await allow(p);
    ok(await rowOf(p, 'AWS machine').count() === 0, 'N9: the AWS row waits until the scan ends (no lone row with a Pick button)');
    await waitRow(p, 'Studio MacBook');
    await waitRow(p, 'OFFICE-PC');
    await waitRow(p, 'Mac mini \\(new\\)');
    await waitRow(p, 'AWS machine');
    const t = await main(p);
    ok(!/Where does the machine run|Local machine/.test(t), 'F5: no Where question (the first screen is the list)');
    ok(await p.getByRole('radio', { name: /Local machine/ }).count() === 0, 'F5: no "Local machine" choice');
    ok(/This PC/.test(t) && /Add this PC/.test(t) && /AWS machine/.test(t), 'F5: This PC and AWS machine are rows of the list');
    ok(/Proxmox host: crsp runs in its containers or VMs, not on the host/.test(t), 'D801: the Proxmox host row says crsp runs in its guests');
    ok(await rowOf(p, '^pve').getByRole('button', { name: /^Pick/ }).count() === 0, 'D801: the Proxmox host has no Pick button');
    ok(/Proxmox container\. SSH is open/.test(t) && /Proxmox VM\. No remote sign-in/.test(t), 'D801: container and VM rows are named');
    ok(/Proxmox container\. SSH is open\. In Proxmox: Options > Features, Nesting and keyctl\./.test(t) && /Proxmox VM\. No remote sign-in: open a link on that computer\. In Proxmox: Hardware > Processors, type host, then restart the VM\./.test(t), 'R3-3: each Proxmox guest row names its setting before Pick (was: learned by a failed Get ready)');
    ok(/Set these in Proxmox first, in one visit/.test(t), 'R3-3: with two guests found, one line says to set them in one visit');
    ok(/Turn on Remote Login in System Settings > General > Sharing/.test(t), 'F7: the Mac with Remote Login off says how to turn it on');
    ok(await noOverflow(p), `find: no overflow at ${width}`);
    ok((await unnamed(p)).length === 0, 'N9: every button, field and link on Find has a name: ' + (await unnamed(p)).join(' ; '));
    // R3-9: the folds are opened and the controls inside are named too (the range field, the "Add it another way" radios)
    for (const fold of ['Scan another range']) { const f = p.getByText(fold).first(); if (await f.count()) await f.click().catch(() => undefined); }
    await W(p, 400);
    ok(await p.getByRole('textbox', { name: 'Range to scan' }).count() === 1 && await p.getByRole('radio', { name: /^Type an address/ }).count() === 1 && await p.getByRole('radio', { name: /^Not listed\?/ }).count() === 1, 'R3-9: the range field and the other-ways radios have names');
    ok((await unnamed(p)).length === 0, 'R3-9: nothing nameless with the folds open: ' + (await unnamed(p)).join(' ; '));
    const wo = await wizardOrder(p);
    ok(wo.ok && wo.stepsShown && !wo.covered, `N14: step row shown and not covered, then content, then the action bar (${width}): ${JSON.stringify(wo)}`);
    // N7: Rescan after Remote Login was turned on flips the Mac to SSH.
    ok(await rowOf(p, 'Mac mini \\(new\\)').getByRole('button', { name: /^Pick/ }).count() === 1, 'N7: the Mac mini (new) can be picked (link way) before Remote Login');
    await p.getByRole('button', { name: 'Rescan', exact: true }).first().click(); await W(p, 500);
    await waitRow(p, 'Mac mini \\(new\\)');
    for (let i = 0; i < 30 && !/Mac mini \(new\) 192\.168\.1\.33 macOS arm64 SSH is open/.test((await main(p))); i++) await W(p, 700);
    ok(/Mac mini \(new\) 192\.168\.1\.33 macOS arm64 SSH is open/.test(await main(p)), 'N7/F7: after Rescan the Mac mini (new) says "SSH is open"');
    await p.screenshot({ path: `look417-find-${width}.png`, fullPage: true });
    const row = async () => (await main(p)).match(/Find .*?Done/)?.[0] ?? '';
    const before = await row();
    ok((before.match(STEPS) ?? []).length === 7, 'F5/D821: seven steps Find, Sign in or Open, Joining, Get ready, Check, Runners, Done: ' + before);
    await p.click(rowOf(p, 'docker-lxc').getByRole('button', { name: /^Pick/ }), 'Pick docker-lxc'); await W(p, 800);
    const t2 = await main(p);
    const after = await row();
    ok((after.match(STEPS) ?? []).length === 7, 'F5/D821: the step row keeps seven steps after a pick: ' + after);
    ok(!/Review/.test(t2), 'F5: no Review step');
    ok(!/fresh containers\?|Persistent runners|Largest job|None for now|Medium/.test(t2), 'D780/D781: no container question, no runner count, no Largest job, no Medium warning on the sign-in step');
    ok(/Runs Linux jobs in (fresh )?containers/.test(t2), 'D780: "Runs" is a fact: ' + (t2.match(/Runs[^.]{0,60}/) ?? [''])[0]);
    ok(/What crsp does with admin rights/.test(t2), 'D780: what crsp does with admin rights is on the sign-in step');
    ok(/usually root/.test(t2), 'F4: the user help says a Proxmox container is usually root');
    ok(await p.getByRole('textbox', { name: /^User/ }).inputValue() === 'root', 'F4: the user is filled in with root');
    {
      const more = p.getByText(/Other ways/).first(); if (await more.count()) await more.click().catch(() => undefined);
      await W(p, 300);
      ok(await p.getByRole('radio', { name: /^Sign in over SSH/ }).count() === 1 && await p.getByRole('radio', { name: /^Installer file/ }).count() === 1 && await p.getByRole('button', { name: /^SSH port 22/ }).count() === 1, 'R3-9: the Other ways radios and the SSH port (a number field, "SSH port 22") are named');
      ok((await unnamed(p)).length === 0, 'R3-9: nothing nameless on Sign in with Other ways open: ' + (await unnamed(p)).join(' ; '));
    }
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
    ok(/Runs Windows jobs; Linux jobs in (fresh )?containers \(WSL 2\)/.test(t), 'D780: Done says what it runs');
    ok(!/No container engine answers/.test(t), 'F3: no false "no container engine" door on this PC');
    ok(!/Set up by crsp.*installed by crsp/.test(t), 'N10: no "installed by crsp" tail');
    ok(await noOverflow(p), `this PC done: no overflow at ${width}`);
    await p.screenshot({ path: `look417-thispc-${width}.png`, fullPage: true });
    // N13: the machines list says "Windows, Linux containers" for this PC, the same words as every machine with WSL 2.
    await p.getByRole('tab', { name: 'Machines', exact: true }).first().click().catch(() => undefined);
    await p.getByRole('link', { name: /^Setup/ }).first().click().catch(() => undefined); await W(p, 800);
    await p.getByRole('tab', { name: 'Machines', exact: true }).first().click().catch(() => undefined); await W(p, 1200);
    const lst = await main(p);
    ok(/Mini-PC \(this PC\)[^|]{0,80}Windows, Linux containers/.test(lst) && !/Mini-PC \(this PC\)\s+Windows\s+(?!,)/.test(lst), 'N13: this PC reads "Windows, Linux containers" in Setup > Machines: ' + (lst.match(/Mini-PC \(this PC\).{0,100}/) ?? [''])[0]);
    console.log(`CLICKS This PC (${width}): ${p.clicks}`);
    ok(p.clicks <= 3, `This PC: ${p.clicks} clicks (Allow scanning once, Add this PC)`);
    await p.close();
  }

  // ---- 2. SSH Linux, a Proxmox container (`?check=fail`: the setting is missing, Check again)
  {
    const p = await open(width, '&check=fail');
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
    await passCheck(p, 90000); await W(p, 600);
    t = await main(p);
    ok(/docker-lxc joined the pool and passed its check/.test(t), 'LXC: Done after Check again');
    ok(/Runs Linux jobs in (fresh )?containers/.test(t) && !/measured/i.test(t), 'LXC: Done facts');
    // R3-7: the share is the CI budget of Setup > Machines (one source), and the guest says it shares its host's cores
    const shareDone = (t.match(/Share for CI (\d+ of \d+ CPUs, \d+ of \d+ GB)/) ?? [])[1];
    ok(Boolean(shareDone) && !/Share for CI \d+ CPUs and/.test(t), 'R3-7: Done reads the share as the CI budget, "' + shareDone + '" (was: the whole machine, "4 CPUs and 8 GB")');
    ok(/Intel N100, 4 cores, shared with win-vm on pve/.test(t), 'R3-7: the guest says its cores are shared on the Proxmox host: ' + (t.match(/Intel N100[^.]{0,60}/) ?? [''])[0]);
    {
      await p.getByRole('link', { name: /^Setup/ }).first().click().catch(() => undefined); await W(p, 800);
      await p.getByRole('tab', { name: 'Machines', exact: true }).first().click().catch(() => undefined); await W(p, 1200);
      const list = await main(p);
      ok(Boolean(shareDone) && list.replace(/\s+/g, ' ').includes(shareDone), 'R3-7: Setup > Machines shows the same share for docker-lxc: ' + (list.match(/docker-lxc.{0,160}/) ?? [''])[0]);
    }
    ok(await noOverflow(p), `lxc done: no overflow at ${width}`);
    await p.screenshot({ path: `look417-lxc-done-${width}.png`, fullPage: true });
    console.log(`CLICKS LXC (${width}): ${p.clicks}`);
    ok(p.clicks <= 6, `SSH Linux (Proxmox LXC, check=fail): ${p.clicks} clicks (Allow scanning once, Pick, Connect and install, Check again, Make these runners (D821); was 5)`);
    await p.close();
  }

  // ---- 3. Windows VM joined by a link (`?check=fail`: the setting is missing, Check again)
  {
    const p = await open(width, '&check=fail');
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
    await passCheck(p, 120000); await W(p, 600);
    t = await main(p);
    ok(/win-vm joined the pool and passed its check/.test(t), 'VM: Done after the restart with no further click');
    ok(/Runs Windows jobs; Linux jobs in (fresh )?containers \(WSL 2\)/.test(t) && !/measured/i.test(t), 'VM: Done facts');
    ok(/Set up by crsp WSL 2, Docker Engine 27\.x Checked/.test(t) && !/Proxmox VM needs|installed by crsp/.test(t), 'N10: Done says "Set up by crsp: WSL 2, Docker Engine 27.x" and nothing glued to it: ' + (t.match(/Set up by crsp.{0,90}/) ?? [''])[0]);
    ok(/Checked processor type host/.test(t), 'N10: the processor check reads "Checked: processor type host"');
    ok(await noOverflow(p), `vm done: no overflow at ${width}`);
    await p.screenshot({ path: `look417-vm-done-${width}.png`, fullPage: true });
    console.log(`CLICKS VM (${width}): ${p.clicks}`);
    ok(p.clicks <= 7, `Windows VM by link: ${p.clicks} clicks (Allow scanning once, Pick, Make the link, Check again, Restart now, Make these runners (D821); was 6)`);
    await p.close();
  }

  // ---- 2b. R4-6 (D810): the same two guests, plain: the scan row showed the setting, so the first check passes (no Check again)
  {
    const p = await open(width);
    await allow(p);
    await waitRow(p, 'docker-lxc');
    ok(/Nesting and keyctl/.test(await rowOf(p, 'docker-lxc').first().innerText()), 'R4-6: the docker-lxc row shows its Proxmox line before Pick');
    await p.click(rowOf(p, 'docker-lxc').getByRole('button', { name: /^Pick/ }), 'Pick docker-lxc');
    await p.getByLabel(/^Password of/).fill('secret');
    await p.click(p.getByRole('button', { name: 'Connect and install' }), 'Connect and install');
    await passed(p, 90000); await W(p, 400);
    const t = await main(p);
    ok(/docker-lxc joined the pool and passed its check/.test(t) && !/Turn on Nesting and keyctl/.test(t) && await p.getByRole('button', { name: 'Check again' }).count() === 0, 'R4-6: docker-lxc passes its first check, no Check again');
    ok(p.clicks <= 4, `R4-6: LXC plain: ${p.clicks} clicks (Allow scanning once, Pick, Connect and install, Make these runners (D821); was 3)`);
    await p.close();
    const q = await open(width);
    await allow(q);
    await waitRow(q, 'win-vm');
    await q.click(rowOf(q, 'win-vm').getByRole('button', { name: /^Pick/ }), 'Pick win-vm');
    await q.click(q.getByRole('button', { name: 'Make the link' }), 'Make the link');
    await waitText(q, /must restart/, 90000); await W(q, 400);
    const tv = await main(q);
    ok(!/processor type to host/.test(tv) && await q.getByRole('button', { name: 'Check again' }).count() === 0, 'R4-6: win-vm does not stop at the processor type: the first check passes');
    await q.click(q.getByRole('button', { name: 'Restart now' }).first(), 'Restart now');
    await passed(q, 120000);
    ok(q.clicks <= 6, `R4-6: VM plain: ${q.clicks} clicks (Allow scanning once, Pick, Make the link, Restart now, Make these runners (D821); was 5)`);
    await q.close();
  }

  // ---- 4. SSH Mac
  {
    const p = await open(width);
    await allow(p);
    await waitRow(p, 'Studio MacBook');
    await p.click(rowOf(p, 'Studio MacBook').getByRole('button', { name: /^Pick/ }), 'Pick Studio MacBook');
    for (let i = 0; i < 20 && !/Runs macOS jobs in Tart VMs/.test(await main(p)); i++) await W(p, 500);
    const t0 = await main(p);
    ok(!/Medium|above the whole CI budget|Largest job/.test(t0), 'F6: no Medium warning on the Mac');
    ok(/Runs macOS jobs in Tart VMs/.test(t0), 'D780: the Mac runs macOS jobs in Tart VMs, a fact');
    await p.getByRole('textbox', { name: /^User/ }).fill('admin');
    await p.getByLabel(/^Password of/).fill('secret');
    await p.click(p.getByRole('button', { name: 'Connect and install' }), 'Connect and install');
    await passed(p, 90000); await W(p, 600);
    const t = await main(p);
    ok(/Studio MacBook joined the pool and passed its check/.test(t), 'Mac: Done by itself after Connect');
    ok(/Runs macOS jobs in Tart VMs/.test(t) && /Apple M2/.test(t) && !/measured/i.test(t), 'Mac: Done facts');
    {
      // R3-7: the Mac runs 2 Tart VMs at a time: its slots on the overview read 2
      const slots = await p.evaluate(async () => { const r = await (await fetch('/api/v1/machines')).json(); const m = r.items.find((x) => /Studio MacBook/.test(x.name)); return m?.settings?.job_slots; });
      ok(slots === 2, 'R3-7: the Mac has 2 job slots, the same as "2 at a time" (was: 5): ' + slots);
    }
    ok(await noOverflow(p), `mac done: no overflow at ${width}`);
    await p.screenshot({ path: `look417-mac-done-${width}.png`, fullPage: true });
    console.log(`CLICKS Mac (${width}): ${p.clicks}`);
    ok(p.clicks <= 5, `SSH Mac: ${p.clicks} clicks (Allow scanning once, Pick, Connect and install, Make these runners (D821); was 4)`);
    await p.close();
  }

  // ---- 5. N12: a container that refuses root with a password: the note and its two buttons; a key file joins
  {
    const p = await open(width);
    await allow(p);
    await waitRow(p, 'lxc-debian');
    await p.click(rowOf(p, 'lxc-debian').getByRole('button', { name: /^Pick/ }), 'Pick lxc-debian');
    await p.getByLabel(/^Password of/).fill('secret');
    await p.click(p.getByRole('button', { name: 'Connect and install' }), 'Connect and install');
    await waitText(p, /Root sign-in with a password is off in this container/, 20000); await W(p, 400);
    let t = await main(p);
    ok(await p.getByRole('button', { name: 'Use a key file' }).count() === 1 && await p.getByRole('button', { name: 'Open a link on it' }).count() === 1, 'N12: the note offers "Use a key file" and "Open a link on it"');
    ok(!/Could not sign in over SSH/.test(t), 'N12: no second, generic failure line');
    ok(await noOverflow(p), `root refused: no overflow at ${width}`);
    await p.screenshot({ path: `look421-root-refused-${width}.png`, fullPage: true });
    await p.click(p.getByRole('button', { name: 'Use a key file' }), 'Use a key file');
    ok(await p.getByRole('textbox', { name: /^Key file/ }).count() === 1 && !/Root sign-in with a password is off/.test(await main(p)), 'N12: Use a key file switches to the key field and clears the note');
    await p.getByRole('textbox', { name: /^Key file/ }).fill('-----BEGIN KEY-----');
    await p.click(p.getByRole('button', { name: 'Connect and install' }), 'Connect and install (key)');
    await waitText(p, /Turn on Nesting and keyctl|Make these runners|passed its check/, 60000);
    ok(true, 'N12: the key file signs in');
    console.log(`CLICKS root refused, key (${width}): ${p.clicks}`);
    await p.close();
    // and the link way
    const q = await open(width);
    await allow(q);
    await waitRow(q, 'lxc-debian');
    await q.click(rowOf(q, 'lxc-debian').getByRole('button', { name: /^Pick/ }), 'Pick lxc-debian');
    await q.getByLabel(/^Password of/).fill('secret');
    await q.click(q.getByRole('button', { name: 'Connect and install' }), 'Connect and install');
    await waitText(q, /Root sign-in with a password is off/, 20000);
    await q.click(q.getByRole('button', { name: 'Open a link on it' }), 'Open a link on it');
    await q.getByRole('button', { name: 'Make the link' }).waitFor({ timeout: 10000 });
    ok(true, 'N12: Open a link on it goes to the link way ("Make the link")');
    await q.close();
  }
}
// ---- N14: the first run's wizard at 393 px (the bar sat over the step row)
{
  const p = await b.newPage({ viewport: { width: 393, height: 852 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(BASE + '/?preset=firstrun&scheme=tokyo-night&crt=off', { waitUntil: 'networkidle' }); await W(p, 1500);
  const wo = await wizardOrder(p);
  ok(wo.ok && wo.stepsShown && !wo.covered, 'N14: first run at 393: step row shown and not covered, then the content, then the action bar: ' + JSON.stringify(wo));
  ok(await noOverflow(p), 'N14: first run at 393: no overflow');
  await p.screenshot({ path: 'look421-first-393.png' });
  await p.close();
}
clearTimeout(dog);
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
