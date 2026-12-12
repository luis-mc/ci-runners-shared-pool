import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const BASE = 'http://127.0.0.1:5291';
let fails = 0, oks = 0;
const log = (n, c, d = '') => { c ? oks++ : fails++; console.log('ASSERT', n, c ? 'OK' : 'FAIL', c ? '' : d); };
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const L = ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet'];
const open = async (url, l, w) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}layout=${l}&pause=1`); await p.waitForLoadState('networkidle'); await p.waitForSelector('h1', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(900); };
await open('/pool/machines', 'current', 1300);
const mh = await p.evaluate(() => [...document.querySelectorAll('table a[href^="/pool/machines/"]')].map((a) => a.getAttribute('href')).find((h) => h.split('/').length === 4 && !/add|defaults|issues/.test(h)));
const LIVE = /Round trip|Last heartbeat|Reconnects in|Clock skew|\bSwap\b|Memory kills|Last memory kill|Temperature|Slowed by heat|Docker disk|Docker images|Docker build cache|Docker volumes|Docker containers|Uptime \(7 days\)|Last boot|Last wake|Restarted without|Restart pending|Why it is pending|May restart now|May stop running|Updates waiting|Update active hours|Automatic updates|GitHub reachable|Budget the pool may use|Runner limit|Pool size|Recommended WSL/;
for (const w of [1300, 393]) for (const l of L) {
  const tag = `${l}@${w}`;
  await open(mh, l, w);
  const d = await p.evaluate(() => {
    const main = document.querySelector('main') || document.body;
    const t = main.innerText;
    const heads = [...main.querySelectorAll('h1,h2,h3')].map((e) => e.textContent.trim());
    const fold = [...main.querySelectorAll('details, summary, [aria-expanded]')].filter((e) => !/^Sort/.test(e.textContent.trim()) && !e.closest('header, .ds-page-header') && !/live|usermenu/.test((e.className + e.getAttribute('aria-controls')))).length;
    const star = [...main.querySelectorAll('.ds-fact-grid__value')].filter((e) => e.textContent.trim() === '*').length;
    const agent = [...main.querySelectorAll('.ds-fact-grid__item')].filter((e) => /^Agent/.test(e.textContent.trim())).length;
    const labels = [...main.querySelectorAll('label')].map((e) => e.textContent);
    const saveBtns = [...main.querySelectorAll('button')].filter((x) => /^Save/.test(x.textContent.trim())).length;
    return { t, heads, fold, star, agent, hasHook: /job-started hook/.test(t), hasCap: /CPU cap/.test(t), hint: /Recommended: .*\(about/.test(t), foot: /Unknown on/.test(t), more: heads.some((h) => /^More$/.test(h)) || [...main.querySelectorAll('summary')].some((s) => /^More/.test(s.textContent)) };
  });
  log(`${tag} no More section`, !d.more, d.heads.join('|'));
  log(`${tag} no folds or toggles`, d.fold === 0, String(d.fold));
  const order = ['Machine facts', 'Runners', 'Uptime', 'Disks', 'When it works', 'Budget and slots', 'Machine actions'].map((h) => d.heads.findIndex((x) => x.startsWith(h)));
  log(`${tag} section order`, order.every((i) => i >= 0) && order.every((v, i) => i === 0 || v > order[i - 1]), JSON.stringify(order) + d.heads.join('|'));
  log(`${tag} no * facts and no footnote`, d.star === 0 && !d.foot, `${d.star}`);
  log(`${tag} no live facts words`, !LIVE.test(d.t), (d.t.match(LIVE) || [''])[0]);
  log(`${tag} one agent version`, d.agent <= 1, String(d.agent));
  log(`${tag} hint present`, d.hint);
  log(`${tag} hook wait and CPU cap on the page`, d.hasHook && d.hasCap);
  // change hook and cap: bar counts them
  const hook = p.locator('#gate-max-wait button.ds-number');
  if (await hook.count()) {
    const cur = (await hook.textContent()).trim()[0];
    await hook.click(); await p.click(`[data-keypad-key="${cur === '1' ? '2' : '1'}"]`); await p.getByRole('button', { name: 'Done' }).click(); await p.waitForTimeout(400);
    const bar = await p.evaluate(() => [...document.querySelectorAll('.ds-action-bar')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
    const en = await p.evaluate(() => { const bt = [...document.querySelectorAll('.ds-action-bar button')].find((x) => /^Save/.test(x.textContent.trim())); return !!bt && !bt.disabled; });
    log(`${tag} hook change fills the Save bar`, /1 (change|unsaved)|Unsaved/i.test(bar) && en, bar);
    const radio = p.getByRole('radio', { name: /^(25|50|75)%$/ }).first();
    if (await radio.count()) {
      await radio.evaluate((e) => e.click()); await p.waitForTimeout(300);
      const bar2 = await p.evaluate(() => [...document.querySelectorAll('.ds-action-bar')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
      log(`${tag} CPU cap change joins the Save bar (2 changes)`, /\(2\)|2 (changes|unsaved)/i.test(bar2), bar2);
    } else log(`${tag} CPU cap choices found`, false);
  } else log(`${tag} hook field found`, false);
}
console.log('machine', mh, 'oks', oks, 'fails', fails);
await b.close();
