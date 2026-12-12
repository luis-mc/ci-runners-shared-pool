// LOOK327 + LOOK328 + LOOK329 + LOOK330: Setup is the pool's management, not what runs; one Action column on Repositories;
// the shared services are tabs of Pool configuration; the pool name has one place; no "Same as default" line.
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const BASE = 'http://127.0.0.1:5291';
let fails = 0, oks = 0;
const log = (n, c, d = '') => { c ? oks++ : fails++; console.log('ASSERT', n, c ? 'OK' : 'FAIL', c ? '' : d); };
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
const L = ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet'];
const open = async (url, l, w) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}layout=${l}&pause=1`); await p.waitForLoadState('networkidle'); await p.waitForSelector('h1', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(700); };
const BAD = /busy|idle|running now|Jobs today|Live\. State|no data/i;
const scan = () => p.evaluate(() => {
  const norm = (e) => e.textContent.replace(/\s+/g, ' ').trim();
  const zones = [...document.querySelectorAll('table, .ds-page-header')];
  const ths = [...document.querySelectorAll('th')].map((e) => norm(e).replace(/[↕↑↓]/g, '').trim());
  return { zones: zones.map(norm), ths, over: document.documentElement.scrollWidth - innerWidth, sup: document.querySelectorAll('.ds-pane__number').length };
});
const tabsOf = () => p.evaluate(() => {
  const tl = [...document.querySelectorAll('[role=tablist]')].map((t) => [...t.querySelectorAll('[role=tab]')].map((x) => x.textContent.trim()));
  return tl;
});
// find the detail addresses once
await open('/pool/repositories', 'current', 1300);
const repoHref = await p.evaluate(() => [...document.querySelectorAll('table a[href^="/pool/repositories/"]')].map((a) => a.getAttribute('href')).find((h) => h.split('/').length === 5 && !/add|change|turn-on/.test(h)));
await open('/pool/machines', 'current', 1300);
const machineHref = await p.evaluate(() => [...document.querySelectorAll('table a[href^="/pool/machines/"]')].map((a) => a.getAttribute('href')).find((h) => h.split('/').length === 4 && !/add|defaults|issues/.test(h)));
await open('/pool/runners', 'current', 1300);
const runnerHref = await p.evaluate(() => [...document.querySelectorAll('table a[href^="/pool/runners/"]')].map((a) => a.getAttribute('href')).find((h) => h.split('/').length === 4 && !/add|issues/.test(h)));
console.log('detail pages', repoHref, machineHref, runnerHref);
log('found a repository, a machine and a runner page to open', !!(repoHref && machineHref && runnerHref), `${repoHref} ${machineHref} ${runnerHref}`);
const PAGES = [
  ['/pool/repositories', 'Repositories'], ['/pool/configuration', 'Pool configuration (Pool tab)'], ['/pool/configuration/github', 'GitHub App tab'], ['/pool/configuration/images', 'Images tab'], ['/pool/configuration/cloud', 'Cloud connectors tab'],
  ['/pool/machines', 'Machines'], ['/pool/machines/defaults', 'Machines defaults'], ['/pool/machines/issues', 'Machines issues'], ['/pool/runners', 'Runners'], ['/pool/runners/issues', 'Runners issues'],
  [repoHref, 'repository page'], [machineHref, 'machine page'], [runnerHref, 'runner page'],
].filter(([u]) => u);
const SETUP = ['/pool/repositories', '/pool/configuration', '/pool/configuration/github', '/pool/configuration/images', '/pool/configuration/cloud', '/pool/machines', '/pool/runners'];
for (const w of [1300, 393]) for (const l of L) {
  const tag = `${l}@${w}`;
  let nameFields = 0;
  for (const [u, name] of PAGES) {
    await open(u, l, w);
    const r = await scan();
    const bad = r.zones.filter((z) => BAD.test(z)).map((z) => (BAD.exec(z) || [])[0] + ' in ' + z.slice(0, 80));
    log(`${tag} ${name}: no busy/idle/running now/Jobs today/Live. State/no data in tables or headers`, bad.length === 0, bad.join(' | '));
    log(`${tag} ${name}: no CPU or Memory column`, !r.ths.some((t) => /^(CPU|Memory)$/i.test(t)), r.ths.join(','));
    if (SETUP.includes(u)) nameFields += await p.evaluate(() => [...document.querySelectorAll('label')].filter((x) => /^Pool name/i.test(x.textContent.trim())).length);
    if (w === 393) log(`${tag} ${name}: no sideways scroll`, r.over <= 0, String(r.over));
    if (u === '/pool/repositories') {
      log(`${tag} Repositories: no stray raised digit before a pane title (LOOK328 4)`, r.sup === 0, String(r.sup));
      const q = await p.evaluate(() => {
        const t = document.querySelector('table'); const hs = [...t.querySelectorAll('th')].map((x) => x.textContent.replace(/[↕↑↓]/g, '').trim());
        const iA = hs.indexOf('Action'); const rows = [...t.querySelectorAll('tbody tr')].filter((tr) => tr.querySelector('td')).slice(0, 40);
        const cells = rows.map((tr) => { const st = tr.textContent; const btns = [...tr.querySelectorAll('button, a[role=button], a.ds-button')].map((x) => x.textContent.trim()); return { st, btns }; });
        return { hs, actionCols: hs.filter((h) => h === 'Action').length, removeCols: hs.filter((h) => /^Remove$/.test(h)).length, iA, rows: cells.map((c) => ({ needs: /Needs you/.test(c.st), off: /Not using the pool/.test(c.st), on: /Using the pool/.test(c.st) && !/Not using/.test(c.st), btns: c.btns })), danger: document.querySelectorAll('main [data-kind="danger"], .ds-page [data-kind="danger"]').length, dangerInTable: t.querySelectorAll('[data-kind="danger"]').length };
      });
      log(`${tag} Repositories: exactly one Action column, no Remove column`, q.actionCols === 1 && q.removeCols === 0, JSON.stringify(q.hs));
      const word = (r) => (r.needs ? 'Fix' : r.off ? 'Turn on' : 'Turn off');
      const wrong = q.rows.filter((r) => (r.needs || r.off || r.on) && !(r.btns.length >= 1 && r.btns.includes(word(r)) && r.btns.filter((x) => /^(Fix|Turn on|Turn off|Remove)$/.test(x)).length === 1)).length;
      log(`${tag} Repositories: Needs you shows Fix, Not using the pool shows Turn on, Using the pool shows Turn off (one button each)`, wrong === 0 && q.rows.length > 0, `wrong rows ${wrong}`);
      log(`${tag} Repositories: no button named Remove on the list`, !q.rows.some((r) => r.btns.includes('Remove')), '');
      log(`${tag} Repositories: no danger-styled button in the list table`, q.dangerInTable === 0, String(q.dangerInTable));
      const acc = await p.evaluate(() => ({ link: [...document.querySelectorAll('a')].some((a) => /Give crsp access to more repositories/.test(a.textContent) && a.getAttribute('href')), hint: /A repository missing here: give the crsp GitHub App access to it\./.test(document.body.textContent), oldAdd: [...document.querySelectorAll('button, a')].some((x) => /^Add a repository$/.test(x.textContent.trim())), primary: document.querySelectorAll('.ds-action-bar [data-kind="primary"], .ds-action-bar .ds-button[data-kind="primary"]').length }));
      log(`${tag} Repositories: the access link and its hint are there`, acc.link && acc.hint, JSON.stringify(acc));
      log(`${tag} Repositories: the old Add a repository button is gone`, !acc.oldAdd && acc.primary === 0, JSON.stringify(acc));
    }
    if (['/pool/repositories', '/pool/machines', '/pool/runners'].includes(u)) {
      const f = await p.evaluate(() => {
        const fr = document.querySelector('.ds-view-frame'); const bar = fr && fr.querySelector('.ds-filter-bar');
        const q = (e) => e.getBoundingClientRect();
        const items = bar ? [...bar.querySelectorAll('.ds-filter, .ds-chip, .ds-input, .ds-list-toolbar__count, .ds-filter-bar__on')].map(q).filter((r) => r.width > 0) : [];
        const tops = items.map((r) => r.top); const bq = bar ? q(bar) : null;
        const pane = fr && fr.querySelector('.ds-pane');
        return { frame: !!fr, inFrame: !!bar, rows: fr ? fr.querySelectorAll(':scope > .ds-page-controls').length : 0, spread: tops.length ? Math.max(...tops) - Math.min(...tops) : 0, barH: bq ? bq.height : 0, filtersAbovePane: bar && pane ? q(bar).bottom <= q(pane).top + 1 : false, paneTitle: pane ? (pane.querySelector('.ds-pane__title') || {}).textContent : null, strayBar: [...document.querySelectorAll('.ds-filter-bar')].filter((x) => !(fr && fr.contains(x))).length };
      });
      log(`${tag} ${name}: the filter line is inside the view frame, above the frame's pane (title and count in the pane)`, f.frame && f.inFrame && f.filtersAbovePane && f.strayBar === 0 && !!f.paneTitle, JSON.stringify(f));
      if (w === 1300) log(`${tag} ${name}: the filters are one row at 1300`, f.spread < 12 && f.barH < 80, JSON.stringify(f));
    }
    if (u === '/pool/configuration') {
      const t = await tabsOf();
      const row = t.find((x) => x.join('|') === 'Pool|GitHub App|Images|Cloud connectors');
      log(`${tag} Pool configuration: tab row is Pool, GitHub App, Images, Cloud connectors`, !!row, JSON.stringify(t));
      const sr = t.find((x) => x.includes('Machines'));
      log(`${tag} Setup row has no Shared services`, !!sr && !sr.some((x) => /Shared services/.test(x)) && sr.join('|').endsWith('Repositories|Pool configuration|Machines|Runners'), JSON.stringify(sr));
      const s = await p.evaluate(() => ({ same: /Same as default/i.test(document.body.textContent), def: (document.body.textContent.match(/Pool default:/g) || []).length, useDef: [...document.querySelectorAll('button')].filter((x) => /Use the default/.test(x.textContent)).length, field: [...document.querySelectorAll('label')].some((x) => /^Pool name/i.test(x.textContent.trim())) }));
      log(`${tag} Pool tab: no "Same as default" line, "Pool default:" still shown`, !s.same && s.def >= 1, JSON.stringify(s));
      log(`${tag} Pool tab: has the pool name field`, s.field, JSON.stringify(s));
      for (const [name, to] of [['GitHub App', '/pool/configuration/github'], ['Images', '/pool/configuration/images'], ['Cloud connectors', '/pool/configuration/cloud']]) {
        await p.getByRole('tab', { name, exact: true }).first().click(); await p.waitForTimeout(700);
        log(`${tag} the ${name} tab opens by a click, at its own address`, new URL(p.url()).pathname === to, p.url());
      }
    }
    if (u === '/pool/configuration/github') {
      const g = await p.evaluate(() => ({ name: /Pool name|Rename the pool/.test(document.body.textContent.replace(/Pool configuration/g, '')), app: /GitHub App/.test(document.body.textContent) }));
      log(`${tag} GitHub App tab: no pool name and no rename`, !g.name, JSON.stringify(g));
    }
    if (u.startsWith('/pool/configuration')) {
      const t = (await tabsOf()).find((x) => x.join('|').startsWith('Pool|GitHub App'));
      log(`${tag} ${name}: opens by address with the tab row`, !!t, '');
    }
    if (u === '/pool/configuration/images') {
      const ok = await p.evaluate(() => !document.body.textContent.includes('Live '));
      log(`${tag} Images tab: no live line`, ok);
    }
    if ((l === 'current' || l === 'phosphor') && ['/pool/repositories', '/pool/configuration', '/pool/runners', '/pool/machines'].includes(u)) await p.screenshot({ path: OUT + `look327-${u.split('/').pop()}-${l}-${w}.png`, fullPage: false });
  }
  log(`${tag} exactly one place in Setup shows the pool name field`, nameFields === 1, String(nameFields));
  // the rename Save still opens the wizard
  if (l === 'current') {
    await open('/pool/configuration', l, w);
    const inp = p.getByLabel('Pool name').first();
    if (await inp.count()) {
      await inp.fill('crsp-look327-test'); await p.waitForTimeout(600);
      const save = p.getByRole('button', { name: 'Save', exact: true }).first();
      if (await save.isEnabled().catch(() => false)) { await save.click(); await p.waitForTimeout(900); log(`${tag} Pool tab Save opens the rename wizard`, /\/pool\/configuration\/github\/rename/.test(p.url()), p.url()); }
      else log(`${tag} Pool tab Save opens the rename wizard`, false, 'Save stayed disabled');
    } else log(`${tag} Pool tab Save opens the rename wizard`, false, 'no Pool name field');
  }
}
console.log('page errors', errs.length, errs.slice(0, 3));
console.log(`look327: ${oks} OK, ${fails} FAIL`);
await b.close();
