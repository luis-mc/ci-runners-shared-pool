// LOOK413 (owner D768 to D771): the machine page, simplified. One share slider (the CPUs, memory, jobs at once and the WSL cap follow from it),
// WSL memory cap with no copy and paste, every change saves at once with "Saved · Undo" and an Events line, three tabs (Overview, Runners,
// Events), one pause control, the disk as one row, detected facts as read-only text, Issues in Doctor, Actions in a menu on the title row, and
// the old tab names landing on the right new place. Every page is reached by clicks from home; the old addresses are checked at the end.
// Read-only proofs at 1300, 393 and 360 px, then the changes at 1300.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 420000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const BASE = 'http://127.0.0.1:5291';
const HOME = BASE + '/?layout=terminal&scheme=tokyo-night&crt=off&scan=reset&hostkey=reset';
const open = async (width) => {
  const p = await b.newPage({ viewport: { width, height: width > 500 ? 1100 : 900 } });
  p.on('pageerror', (e) => { fails++; console.log('ERR', e.message); });
  await p.goto(HOME, { waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
  return p;
};
const W = (p, n = 900) => p.waitForTimeout(n);
const main = async (p) => (await p.evaluate(() => document.querySelector('main').innerText)).replace(/\s+/g, ' ');
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const goMachine = async (p, name, width = 1300) => {
  // The page is reached by clicks at the wide size (the narrow header folds the menu); then it is made narrow.
  await p.setViewportSize({ width: 1300, height: 1100 }); await W(p, 400);
  await p.getByRole('link', { name: /^Setup/ }).first().click(); await W(p, 800);
  await p.getByRole('tab', { name: 'Machines', exact: true }).first().click(); await W(p, 1000);
  await p.getByRole('link', { name, exact: true }).first().click(); await W(p, 1800);
  if (width !== 1300) { await p.setViewportSize({ width, height: 900 }); await W(p, 700); }
};
const tab = async (p, name) => { await p.getByRole('tablist', { name: 'Machine sections' }).getByRole('tab', { name }).click(); await W(p, 900); };
const slider = (p) => p.getByRole('slider', { name: 'Share of this PC for CI' });

for (const width of [1300, 393, 360]) {
  console.log('--- read-only proofs at', width);
  const p = await open(width);
  await goMachine(p, 'GameRoomPC', width);
  const tabs = await p.getByRole('tablist', { name: 'Machine sections' }).getByRole('tab').allInnerTexts();
  ok(tabs.map((x) => x.trim()).join(',') === 'Overview,Runners,Events', 'D771: three tabs Overview, Runners, Events: ' + tabs.join(','));
  let t = await main(p);
  // D768: one slider and one read-only line
  ok(await slider(p).count() === 1, 'D768: one slider "Share of this PC for CI"');
  ok(/About \d+ Linux and \d+ Windows jobs? at once · \d+ of 8 CPUs · \d+ of 64 GB/.test(t), 'D768: the result in one read-only line: ' + (t.match(/About [^|]*? GB/) ?? [''])[0]);
  ok(!/Recommended: ?\d/.test(t), 'D768: no "Recommended: N" text');
  ok(!/CPUs for jobs|Memory for jobs|Windows jobs at once|Linux jobs \(WSL 2\) at once|Time to finish|job-started hook|CPU cap while/.test(t), 'D768: the old knobs are not on the page (Advanced is closed)');
  ok(await p.locator('main input[type=number], main [role=spinbutton]').count() === 0, 'D768: no number field on the Overview');
  // D769: WSL cap needs no copy and paste
  ok(/WSL memory cap set to 37 GB; WSL restarts when the 1 running Linux job ends/.test(t), 'D769: the WSL cap line says what crsp did and when WSL restarts');
  ok(!/\[wsl2\]|\.wslconfig in your user folder|wsl --shutdown|Copy these lines|Recommended \.wslconfig/.test(t), 'D769: no [wsl2] snippet, no wsl --shutdown text');
  ok(await p.getByRole('button', { name: /^Copy/ }).count() === 0, 'D769: no Copy button');
  // D770: no Save bar
  ok(await p.getByRole('button', { name: /^(Save|Cancel)$/ }).count() === 0, 'D770: no Save or Cancel button');
  ok(!/Unsaved changes|Discard changes/.test(t), 'D770: no "Unsaved changes" text');
  // D771: one pause control
  const radios = await p.getByRole('radio').evaluateAll((els) => els.map((e) => e.closest('label')?.innerText.split('\n')[0].trim()));
  ok(radios.join('|') === 'Take jobs|Pause until…|Pause on battery', 'D771: one pause control Take jobs / Pause until… / Pause on battery: ' + radios.join('|'));
  ok(!/\bMode\b|Always|Automatic|Pause for an hour|End the pause/.test(t), 'D771: no Mode, Always, Automatic or Pause for an hour');
  // D771: disk is a compact row in Overview; the floor field is in Advanced; days only if cleaning cannot help
  ok(/Disk C:\\ - system.*60\.0 GB free of 500 GB \(12%\)/.test(t), 'D771: the disk is a compact row in Overview');
  ok(/crsp cleans old images and caches by itself when free space is low/.test(t), 'D771: auto cleanup said once');
  ok(!/Days until full|Free disk to keep|12 days|full in about/.test(t), 'D771: no days until full while cleaning can help; Free disk to keep is not on the Overview');
  // D771: found, read only
  ok(/WSL 2 Version 2\.4\.8/.test(t) && /Docker Version 27\.1/.test(t), 'D771: WSL 2 and Docker versions are read-only text');
  ok(/Hyper-V off · crsp turns it on when Windows VM jobs start \(one restart\)/.test(t), 'D771: Hyper-V off line says crsp turns it on (one restart)');
  ok(await p.locator('main input[type=checkbox]').count() === 0, 'D771: no check box in the detected facts');
  ok(!/How jobs run/.test(t), 'D771: no "How jobs run" check boxes');
  // D771: Issues in Doctor, Actions in the title menu
  ok(/1 issue · Open in Doctor/.test(t), 'D771: "1 issue · Open in Doctor" link');
  ok(await p.getByRole('button', { name: /^Actions/ }).count() === 1, 'D771: Actions is a menu button on the title row');
  const head = await p.evaluate(() => { const h = document.querySelector('main h1'); const a = [...document.querySelectorAll('main button')].find((x) => /^Actions/.test(x.textContent ?? '')); if (!h || !a) return false; const r1 = h.getBoundingClientRect(), r2 = a.getBoundingClientRect(); return Math.abs((r1.top + r1.bottom) / 2 - (r2.top + r2.bottom) / 2) < 60; });
  ok(head, 'D771: the Actions menu sits on the title row');
  ok(await noOverflow(p), `Overview: no overflow at ${width}`);
  await p.screenshot({ path: `look413-overview-${width}.png`, fullPage: true });
  // Advanced holds the old knobs
  await p.getByText('Override what crsp works out', { exact: false }).click(); await W(p, 600);
  t = await main(p);
  ok(/CPUs for jobs/.test(t) && /Memory for jobs/.test(t) && /Time to finish running jobs/.test(t) && /Wait for the job-started hook/.test(t) && /CPU cap while someone uses the PC/.test(t) && /Free disk to keep/.test(t), 'D768/D771: Advanced holds CPUs, memory, time to finish, hook wait, CPU cap and free disk to keep');
  ok(await p.getByRole('button', { name: /^Change/ }).count() >= 6, 'D768: each Advanced row has a Change row menu (no keypad)');
  ok(await noOverflow(p), `Advanced: no overflow at ${width}`);
  await p.screenshot({ path: `look413-advanced-${width}.png`, fullPage: true });
  // Runners and Events
  await tab(p, 'Runners'); ok(await noOverflow(p), `Runners: no overflow at ${width}`);
  await tab(p, 'Events'); t = await main(p);
  ok(/Cleaned 14 GB of old images on GameRoomPC/.test(t), 'D771: Events shows the auto cleanup "Cleaned 14 GB of old images"');
  ok(/WSL memory cap on GameRoomPC to 37 GB/.test(t), 'D769: Events shows the WSL memory cap line');
  ok(await noOverflow(p), `Events: no overflow at ${width}`);
  await p.screenshot({ path: `look413-events-${width}.png`, fullPage: true });
  // Mac mini: no WSL, no Windows words
  await goMachine(p, 'Mac mini', width);
  t = await main(p);
  ok(await slider(p).count() === 1 && !/WSL memory cap/.test(t) && /About \d+ macOS jobs? at once/.test(t), 'Mac mini: the same slider, no WSL line: ' + (t.match(/About [^|]*? GB/) ?? [''])[0]);
  ok(await p.getByRole('tablist', { name: 'Machine sections' }).getByRole('tab').count() === 3, 'Mac mini: three tabs');
  ok(await noOverflow(p), `Mac mini: no overflow at ${width}`);
  await p.close();
}

console.log('--- changes at 1300');
{
  const p = await open(1300);
  await goMachine(p, 'GameRoomPC');
  // D768 + D770: the slider saves at once, shows Saved · Undo, derives the line, writes the WSL cap event
  await slider(p).fill('75'); await W(p, 1300);
  let t = await main(p);
  ok(/Saved · Share of this PC: 75%/.test(t) && await p.getByRole('button', { name: 'Undo', exact: true }).count() === 1, 'D770: Saved · Undo after the slider moved');
  ok(/About \d+ Linux and \d+ Windows jobs? at once · 6 of 8 CPUs · 48 of 64 GB/.test(t), 'D768: the line follows the share: 75% is 6 of 8 CPUs, 48 of 64 GB');
  ok(/WSL memory cap set to 37 GB; WSL restarts when the 1 running Linux job ends/.test(t), 'D769: the cap stays at what the PC can spare (37 GB)');
  ok(await p.getByRole('button', { name: /^(Save|Cancel)$/ }).count() === 0, 'D770: still no Save bar');
  // leaving the page asks nothing
  await tab(p, 'Events'); t = await main(p);
  ok(await p.getByRole('dialog').count() === 0, 'D770: leaving the tab opens no "Discard changes?" dialog');
  ok(/set the share of GameRoomPC for CI to 75% \(6 of 8 CPUs, 48 of 64 GB\)/.test(t), 'D770: the change is logged in Events');
  await tab(p, 'Overview');
  // Undo puts it back
  await slider(p).fill('80'); await W(p, 1200);
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); await W(p, 1200);
  t = await main(p);
  ok(/Undone/.test(t) && /6 of 8 CPUs · 48 of 64 GB/.test(t), 'D770: Undo puts the 75% share back (line is 6 of 8 CPUs, 48 of 64 GB again)');
  ok(Number(await slider(p).inputValue()) === 75, 'D770: the slider is back at 75');
  // D771: one pause control; saves at once
  await p.getByRole('radio', { name: /^Pause until…/ }).click({ force: true }); await W(p, 1200);
  t = await main(p);
  ok(/Saved · Paused for 1 hour/.test(t) && /Pause until In 1 hour|Pause until/.test(t), 'D771: Pause until… saves at once and asks for how long');
  ok(await p.getByRole('radio', { name: /^Pause until…/ }).isChecked(), 'D771: Pause until… is the one chosen');
  await p.getByLabel('Pause until', { exact: true }).selectOption('resume'); await W(p, 1200);
  t = await main(p);
  ok(/Saved · Paused until you resume/.test(t), 'D771: Pause until I resume saves at once');
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); await W(p, 1000);
  await p.getByRole('radio', { name: /^Take jobs/ }).click({ force: true }); await W(p, 1200);
  t = await main(p);
  ok(/Saved · Take jobs/.test(t) && await p.getByRole('radio', { name: /^Take jobs/ }).isChecked(), 'D771: Take jobs saves at once');
  await p.getByRole('radio', { name: /^Pause on battery/ }).click({ force: true }); await W(p, 1200);
  t = await main(p);
  ok(/Saved · Pause on battery/.test(t), 'D771: Pause on battery saves at once');
  await p.getByRole('radio', { name: /^Take jobs/ }).click({ force: true }); await W(p, 900);
  // D768 + D771: Advanced row menu, no keypad
  await p.getByText('Override what crsp works out', { exact: false }).click(); await W(p, 600);
  const row = p.getByRole('row').filter({ hasText: 'Wait for the job-started hook' });
  await row.getByRole('button', { name: /^Change/ }).click(); await W(p, 400);
  ok(await p.getByRole('dialog').count() === 0 && await p.getByRole('button', { name: 'Clear', exact: true }).count() === 0, 'D768: a row menu opens, not a keypad dialog');
  await p.getByRole('button', { name: '1 min', exact: true }).click(); await W(p, 1200);
  t = await main(p);
  ok(/Saved · Wait for the job-started hook: 1 min/.test(t), 'D770: the Advanced change saves at once with Saved · Undo');
  await p.getByRole('button', { name: 'Undo', exact: true }).first().click(); await W(p, 1000);
  const floor = p.getByRole('row').filter({ hasText: 'Free disk to keep' });
  await floor.getByRole('button', { name: /^Change/ }).click(); await W(p, 400);
  await p.getByRole('button', { name: '20 GB', exact: true }).click(); await W(p, 1200);
  t = await main(p);
  ok(/Saved · Free disk to keep: 20 GB/.test(t), 'D771: Free disk to keep is an Advanced row and saves at once');
  await tab(p, 'Events'); t = await main(p);
  ok(/set the wait for the job-started hook to 1 min/.test(t) && /set the free disk to keep to 20 GB/.test(t) && /paused GameRoomPC until it is resumed/.test(t), 'D770: every change is an Events line');
  await tab(p, 'Overview');
  // Actions menu
  await p.getByRole('button', { name: /^Actions/ }).click(); await W(p, 400);
  ok(await p.getByRole('button', { name: 'Restart the agent', exact: true }).count() === 1 && await p.getByRole('button', { name: 'Remove from pool', exact: true }).count() === 1, 'D771: the Actions menu has Restart the agent and Remove from pool');
  ok(await p.locator('main').getByRole('button', { name: /^Pause$|^Resume$/ }).count() === 0, 'D771: Pause and Resume are not in the menu (the pause control has them)');
  await p.getByRole('button', { name: 'Remove from pool', exact: true }).click(); await W(p, 900);
  ok(await p.getByRole('heading', { name: /Remove GameRoomPC\?/ }).count() + await p.getByText(/Remove GameRoomPC\?/).count() >= 1, 'D771: Remove asks first');
  await p.getByRole('button', { name: 'Cancel', exact: true }).first().click(); await W(p, 600);
  // Issues link opens Doctor
  await p.getByRole('link', { name: /1 issue · Open in Doctor/ }).click(); await W(p, 1500);
  ok(/\/doctor/.test(p.url()), 'D771: the issue link opens Doctor: ' + p.url().split('5291').pop());
  await p.close();
}

console.log('--- old links land on the right new place');
{
  const p = await open(1300);
  const go = async (q) => { await p.goto(`${BASE}/pool/machines/gameroompc${q}`, { waitUntil: 'networkidle' }); await W(p, 1800); };
  await go('?tab=budget'); ok(/#share$/.test(p.url()) && !/tab=/.test(p.url()) && await slider(p).count() === 1, '?tab=budget lands on the share slider: ' + p.url().split('5291').pop());
  await go('?tab=settings'); ok(/#when$/.test(p.url()) && await p.getByRole('radio', { name: /^Take jobs/ }).count() === 1, '?tab=settings lands on the pause control: ' + p.url().split('5291').pop());
  await go('?tab=disks'); ok(/#disk$/.test(p.url()) && /60\.0 GB free of 500 GB/.test(await main(p)), '?tab=disks lands on the disk row: ' + p.url().split('5291').pop());
  await go('?tab=actions'); ok(!/tab=/.test(p.url()) && await p.getByRole('button', { name: /^Actions/ }).count() === 1, '?tab=actions lands on the Overview with the Actions menu');
  await go('?tab=issues'); ok(/\/doctor/.test(p.url()), '?tab=issues lands on Doctor: ' + p.url().split('5291').pop());
  await go('#gate-max-wait'); ok(/Wait for the job-started hook/.test(await main(p)), '#gate-max-wait opens Advanced at the hook wait');
  await p.close();
}
clearTimeout(dog);
console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
await b.close();
