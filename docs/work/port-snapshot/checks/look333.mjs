import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const BASE = 'http://127.0.0.1:5291';
let fails = 0, oks = 0;
const log = (n, c, d = '') => { c ? oks++ : fails++; console.log('ASSERT', n, c ? 'OK' : 'FAIL', c ? '' : d); };
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const L = ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet'];
const open = async (url, l, w) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}layout=${l}&pause=1`); await p.waitForLoadState('networkidle'); await p.waitForSelector('h1', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(700); };
const NOTH = /nothing (to save|changed)/i;
const bars = () => p.evaluate(() => [...document.querySelectorAll('.ds-action-bar')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
await open('/pool/machines', 'current', 1300);
const machineHref = await p.evaluate(() => [...document.querySelectorAll('table a[href^="/pool/machines/"]')].map((a) => a.getAttribute('href')).find((h) => h.split('/').length === 4 && !/add|defaults|issues/.test(h)));
for (const w of [1300, 393]) for (const l of L) {
  const tag = `${l}@${w}`;
  await open('/pool/repositories', l, w);
  const heads = await p.evaluate(() => [...document.querySelectorAll('summary,button,h2,h3')].map((e) => e.textContent.trim()).join('|'));
  log(`${tag} Repositories has no More section`, !/(^|\|)More(\||$)/.test(heads), heads);
  await open('/pool/configuration', l, w);
  let bs = await bars();
  log(`${tag} Pool configuration idle bar has no nothing-text`, bs.length > 0 && !bs.some((x) => NOTH.test(x)), JSON.stringify(bs));
  const inp = p.getByLabel(/pool name/i).first();
  const has = await inp.count();
  if (has) { await inp.fill('zzname'); await p.waitForTimeout(300); bs = await bars();
    const en = await p.evaluate(() => { const bt = [...document.querySelectorAll('.ds-action-bar button')].find((x) => /^Save/.test(x.textContent.trim())); return bt && !bt.disabled; });
    log(`${tag} Pool name change: status names it, Save enabled`, bs.some((x) => /zzname/.test(x)) && en, JSON.stringify(bs)); }
  else log(`${tag} pool name field found`, false);
  await open(`${machineHref}`, l, w);
  const mt = await p.evaluate(() => document.body.textContent);
  log(`${tag} machine page has no nothing-text`, !NOTH.test(mt), (mt.match(NOTH) || [''])[0]);
  const saves = await p.evaluate(() => [...document.querySelectorAll('button')].filter((x) => /^Save/.test(x.textContent.trim())).map((x) => x.disabled));
  log(`${tag} machine page limit Saves disabled while unchanged`, saves.length > 0 && saves.every(Boolean), JSON.stringify(saves));
  await open('/pool/configuration/images', l, w);
  const tab = p.getByRole('tab', { name: 'Profiles' });
  if (await tab.count()) { await tab.click(); await p.waitForTimeout(600); }
  bs = await bars(); const pt = await p.evaluate(() => document.body.textContent);
  log(`${tag} Images profiles: no nothing-text`, !NOTH.test(pt) && !bs.some((x) => NOTH.test(x)), (pt.match(NOTH) || [''])[0]);
}
console.log('machine', machineHref, 'oks', oks, 'fails', fails);
await b.close();
