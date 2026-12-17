// LOOK453, LOOK454, LOOK455, LOOK456 (owner #423, #424, #425; D694, D816): every resource page has the same tab order, Issues always last and always
// shown; no 'kept' or 'fresh' names a runner type; no repeated frame title on the machine page; the old tab addresses land on the new tab.
// Pages are reached by clicks from the first screen. Needs the review server on 5291 (never started here). Run: node look455-walk.mjs
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const dog = setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 600000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); };
const BASE = 'http://127.0.0.1:5291';
const Q = 'preset=running&scheme=radar-default&crt=off&layout=radar';
const W = (p, n = 900) => p.waitForTimeout(n);
const main = async (p) => (await p.evaluate(() => (document.querySelector('main') ?? document.body).innerText)).replace(/[ \t]+/g, ' ');
const click = async (p, loc, n = 1100) => { await loc.first().click(); await W(p, n); };
const LIST = '[role=tablist][aria-label$="sections"]';
const tabs = (p) => p.evaluate((sel) => { const t = [...document.querySelectorAll(sel)].find((e) => /^(Machine|Repository|Runner) sections$/.test(e.getAttribute('aria-label') ?? '')); return t ? [...t.querySelectorAll('[role=tab]')].map((e) => e.innerText.replace(/[✕✓!]/g, '').replace(/\s+\d+$/, '').trim()) : []; }, LIST);
const current = (p) => p.evaluate((sel) => { const t = [...document.querySelectorAll(sel)].find((e) => /^(Machine|Repository|Runner) sections$/.test(e.getAttribute('aria-label') ?? '')); const e = t?.querySelector('[role=tab][aria-selected=true]'); return e ? e.innerText.replace(/[✕✓!]/g, '').replace(/\s+\d+$/, '').trim() : ''; }, LIST);
const BAD_KEPT = /\bkept\b/i;
const BAD_FRESH = /\bfresh (runner|Tart|Linux|Windows|macOS)|\bkept (runner|Windows|macOS|Linux)|^\s*fresh\s*$/im;
const sameTabs = (a, b2) => a.join('|') === b2.join('|');

for (const [w, h] of [[1300, 900], [393, 850]]) {
  console.log('=== viewport', w);
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`${BASE}/?${Q}`, { waitUntil: 'networkidle' }); await W(p, 1500);
  // Machines: Setup > Machines > a machine, by clicks
  await click(p, p.getByRole('link', { name: /^Machines$/ }).first().or(p.getByRole('tab', { name: /^Machines/ }).first()), 1500);
  const machines = ['GameRoomPC', 'Mac mini', 'Linux server'];
  for (const name of machines) {
    await p.goto(`${BASE}/pool/machines?${Q}`, { waitUntil: 'networkidle' }); await W(p, 1000);
    await click(p, p.getByRole('link', { name, exact: true }), 1500);
    const t = await tabs(p);
    const ownTabs = ['Overview', 'Runners', 'Settings', 'About', 'Activity', 'Issues'];
    ok(sameTabs(t, ownTabs), `${name}: tabs in order ${t.join(' · ')}`);
    ok(t[t.length - 1] === 'Issues', `${name}: Issues is the last tab, shown also with no issues`);
    if (name === 'GameRoomPC') {
      let tx = await main(p);
      ok(!/Open in Doctor/.test(tx), 'machine Overview has no "Open in Doctor" line');
      if (w === 1300) { const hgt = await p.evaluate(() => document.documentElement.scrollHeight); ok(hgt <= 2.3 * h, `machine Overview fits about 2 screens (${hgt}px of ${h}px)`); }
      for (const tab of ['Overview', 'Runners', 'Settings', 'About', 'Activity', 'Issues']) {
        await click(p, p.getByRole('tablist', { name: /^(Machine|Repository|Runner) sections$/ }).getByRole('tab', { name: new RegExp('^[^A-Za-z]*' + tab) }), 900);
        tx = await main(p);
        ok(!BAD_KEPT.test(tx) && !BAD_FRESH.test(tx), `GameRoomPC ${tab}: no kept, no fresh as a type`);
        const lines = tx.split('\n').map((s) => s.trim()).filter(Boolean);
        for (const title of (tab === 'Runners' ? [] : ['Share of this PC for CI', 'When it takes jobs', 'Found on this machine', 'Jobs', 'Now', 'Machine'])) {
          const n = lines.filter((l) => l === title).length;
          ok(n <= 1, `GameRoomPC ${tab}: frame title "${title}" at most once (${n})`);
        }
        if (tab === 'Overview') ok(/Jobs/.test(tx) && !/Share of this PC/.test(tx), 'Overview holds the Jobs lines, the share is in Settings');
        if (tab === 'Settings') ok(/Share of this PC for CI/.test(tx) && /When it takes jobs/.test(tx) && /Advanced/.test(tx), 'Settings holds the share, When it takes jobs and Advanced');
        if (tab === 'About') ok(/Found on this machine/.test(tx) && /Hardware/.test(tx), 'About holds Found on this machine and the facts');
        if (tab === 'Activity') ok(/Uptime|online/.test(tx), 'Activity holds the uptime');
        if (tab === 'Overview') ok(!/\bephemeral\b.*\bephemeral\b/s.test((await p.locator('main').innerText()).split('Jobs')[1]?.slice(0, 300) ?? ''), 'a Jobs line says its type once');
      }
      // old addresses land on the new tab
      for (const [old, want] of [['?tab=events', 'Activity'], ['?tab=budget', 'Settings'], ['?tab=disks', 'About'], ['?tab=issues', 'Issues']]) {
        await p.goto(`${BASE}/pool/machines/gameroompc${old}&${Q}`, { waitUntil: 'networkidle' }); await W(p, 1500);
        ok((await current(p)) === want, `machine ${old} lands on ${want} (${await current(p)})`);
      }
    }
  }
  // Repository
  await p.goto(`${BASE}/repositories?${Q}`, { waitUntil: 'networkidle' }); await W(p, 1000);
  await click(p, p.getByRole('tab', { name: /^Pool/ }).first().or(p.getByRole('link', { name: /^Pool/ }).first()), 800).catch(() => {});
  await p.goto(`${BASE}/pool/repositories?${Q}`, { waitUntil: 'networkidle' }); await W(p, 1200);
  const repoLink = p.locator('a[href*="/pool/repositories/luis-mc/"]').first();
  await click(p, repoLink, 1500);
  const rt = await tabs(p);
  ok(sameTabs(rt, ['Overview', 'Jobs', 'Settings', 'About', 'Activity', 'Issues']), `repository tabs in order: ${rt.join(' · ')}`);
  ok(rt[rt.length - 1] === 'Issues', 'repository: Issues is last');
  const repoUrl = new URL(p.url()).pathname;
  for (const tab of rt) { await click(p, p.getByRole('tablist', { name: /^(Machine|Repository|Runner) sections$/ }).getByRole('tab', { name: new RegExp('^[^A-Za-z]*' + tab) }), 900); const tx = await main(p); ok(!BAD_KEPT.test(tx) && !BAD_FRESH.test(tx), `repository ${tab}: no kept, no fresh as a type`); }
  for (const [old, want] of [['?tab=steps', 'Overview'], ['?tab=policy', 'Settings'], ['?tab=image', 'Settings'], ['?tab=jobs', 'Jobs'], ['?tab=issues', 'Issues']]) {
    await p.goto(`${BASE}${repoUrl}${old}&${Q}`, { waitUntil: 'networkidle' }); await W(p, 1500);
    ok((await current(p)) === want, `repository ${old} lands on ${want} (${await current(p)})`);
  }
  // Runner
  await p.goto(`${BASE}/pool/runners?${Q}`, { waitUntil: 'networkidle' }); await W(p, 1200);
  const runLink = p.locator('a[href*="/pool/runners/"]').first();
  await click(p, runLink, 1500);
  const nt = await tabs(p);
  ok(nt[0] === 'Overview' && nt[nt.length - 1] === 'Issues' && nt.every((x, i) => ['Overview', 'Jobs', 'Settings', 'About', 'Activity', 'Issues'].indexOf(x) > (i ? ['Overview', 'Jobs', 'Settings', 'About', 'Activity', 'Issues'].indexOf(nt[i - 1]) : -1)), `runner tabs keep the order, Issues last: ${nt.join(' · ')}`);
  for (const tab of nt) { await click(p, p.getByRole('tablist', { name: /^(Machine|Repository|Runner) sections$/ }).getByRole('tab', { name: new RegExp('^[^A-Za-z]*' + tab) }), 900); const tx = await main(p); ok(!BAD_KEPT.test(tx) && !BAD_FRESH.test(tx), `runner ${tab}: no kept, no fresh as a type`); }
  // other pages with the type words
  for (const [path, label] of [['/pool/machines', 'Machines list'], ['/pool/runners', 'Runners list'], ['/doctor', 'Doctor'], ['/settings', 'Settings'], ['/help', 'Help'], ['/overview', 'Overview']]) {
    await p.goto(`${BASE}${path}?${Q}`, { waitUntil: 'networkidle' }); await W(p, 1200);
    const tx = await main(p); ok(!BAD_FRESH.test(tx) && !/\bkept (runner|runners)\b|\bNo kept\b|\bnone kept\b/i.test(tx), `${label}: no kept or fresh runner type`);
  }
  await p.close();
}
console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
clearTimeout(dog); await b.close(); process.exit(fails ? 1 : 0);
