import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const BASE = 'http://127.0.0.1:5291';
let fails = 0, oks = 0;
const log = (n, c, d = '') => { c ? oks++ : fails++; console.log('ASSERT', n, c ? 'OK' : 'FAIL', c ? '' : d); };
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const L = ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet'];
const open = async (url, l, w) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}layout=${l}&pause=1`); await p.waitForLoadState('networkidle'); await p.waitForSelector('h1', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800); };
const text = () => p.evaluate(() => (document.querySelector('main') || document.body).innerText);
await open('/pool/machines', 'current', 1300);
const other = await p.evaluate(() => [...document.querySelectorAll('table a[href^="/pool/machines/"]')].map((a) => a.getAttribute('href')).filter((h) => h.split('/').length === 4 && !/add|defaults|issues|gameroompc/i.test(h))[0]);
const repo = '/pool/repositories/luis-mc/ci-runners-shared-pool';
for (const w of [1300, 393]) for (const l of L) {
  const tag = `${l}@${w}`;
  await open('/pool/machines', l, w); let t = await text();
  log(`${tag} Machines list: no Disk used column`, !/Disk used/.test(t));
  log(`${tag} Machines list: no Over budget`, !/Over budget/i.test(t));
  await open(other, l, w); t = await text();
  log(`${tag} machine page: no Over budget, no Disk used`, !/Over budget|Disk used/.test(t));
  const pause = p.getByRole('button', { name: /^Pause$/ }).first();
  if (await pause.count() && await pause.isEnabled()) {
    await pause.evaluate((e) => e.click()); await p.waitForTimeout(400); t = await text();
    log(`${tag} Pause question says what it does, names no job`, /Running jobs finish first/.test(t) && !/luis-mc\/|\bjob_name|build \(|test \(/.test(t.split(/Pause [^?]+\?/)[1] ?? ''), (t.split(/Pause [^?]+\?/)[1] ?? '').slice(0, 200));
    await p.getByRole('button', { name: 'Cancel' }).first().evaluate((e) => e.click()).catch(() => {});
  } else log(`${tag} Pause button found`, false);
  const rem = p.getByRole('button', { name: /^Remove from pool$/ }).first();
  if (await rem.count() && await rem.isEnabled()) {
    await rem.evaluate((e) => e.click()); await p.waitForTimeout(700); t = await text();
    const q = t.split(/Remove [^?]+\?/)[1];
    // The prototype's controller answers the first press without a question when no job runs: then no question shows.
    log(`${tag} Remove question (when shown) says what goes and names no job; the page names none`, !/luis-mc\//.test(t.slice(t.indexOf('Machine actions') >= 0 ? t.indexOf('Machine actions') : 0)) && (q === undefined || (/Running jobs finish first/.test(q) && /runners, images, caches/.test(q))), (q ?? '').slice(0, 200));
  } else log(`${tag} Remove button found`, false);
  await open('/pool/configuration/github', l, w); t = await text();
  log(`${tag} GitHub App tab: no Hosted minutes this month; webhook status kept`, !/Hosted minutes this month/i.test(t) && /webhook/i.test(t), t.slice(0, 100));
  await open(repo, l, w); t = await text();
  log(`${tag} repository page: no Hosted minutes this month`, !/Hosted minutes this month/i.test(t));
  await open('/pool/configuration/images', l, w);
  const tabs = await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].map((x) => x.textContent.trim()));
  log(`${tag} Images keeps Builds and Caches tabs`, tabs.includes('Builds') && tabs.includes('Caches'), tabs.join('|'));
  await open('/pool/configuration/cloud', l, w); t = await text();
  log(`${tag} Cloud connectors usage list kept`, /min\b/.test(t) || /usage|Used/i.test(t), t.slice(0, 120));
}
console.log('oks', oks, 'fails', fails);
await b.close();
