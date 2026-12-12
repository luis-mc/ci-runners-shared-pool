import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const ok = (n, c, d = '') => console.log('ASSERT', n, c ? 'OK' : 'FAIL', d);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const lit = () => p.evaluate(() => [...document.querySelectorAll('[aria-current="page"], [aria-selected="true"]')].map(e => e.textContent.trim()).join('|'));
for (const l of ['radar', 'current', 'mission']) {
  await p.goto(`http://127.0.0.1:5291/jobs/9000036?layout=${l}&t=184&pause=1`);
  await p.waitForURL(/\/runs\/\d+\/jobs\/9000036/); await p.waitForSelector('.ds-jobslist__lead');
  const u = new URL(p.url());
  ok(`${l} /jobs/9000036 moves to /runs/<run>/jobs/9000036`, /^\/runs\/\d+\/jobs\/9000036$/.test(u.pathname), u.pathname);
  ok(`${l} query kept`, u.searchParams.get('layout') === l && u.searchParams.get('t') === '184', u.search);
  const tabs = await lit(); ok(`${l} Timeline tab lit (D532), not Jobs`, /Timeline/.test(tabs) && !/^Jobs$|\|Jobs\|?/.test(tabs.replace(/Jobs \d/, '')), tabs);
  // pick another job in the list, then Run Summary
  await p.locator('.ds-jobslist__row:not([data-lead])').first().click(); await p.waitForTimeout(400);
  ok(`${l} list pick stays /runs/<run>/jobs/<job>`, /^\/runs\/\d+\/jobs\/\d+$/.test(new URL(p.url()).pathname), new URL(p.url()).pathname);
  const lead = p.locator('.ds-jobslist__row[data-lead]');
  ok(`${l} lead says Run Summary`, (await lead.innerText()).includes('Run Summary'));
  const st = await lead.evaluate(e => { const c = getComputedStyle(e); const r = getComputedStyle(e.parentElement); return { w: c.fontWeight, bar: c.borderInlineStartColor, rule: r.borderBottomWidth }; });
  ok(`${l} lead bold, bar, rule under`, Number(st.w) >= 600 && st.bar !== 'rgba(0, 0, 0, 0)' && st.rule !== '0px', JSON.stringify(st));
  await lead.click(); await p.waitForTimeout(400);
  ok(`${l} Run Summary goes to /runs/<run>`, /^\/runs\/\d+$/.test(new URL(p.url()).pathname), new URL(p.url()).pathname);
  await p.screenshot({ path: `${OUT}runsummary-${l}-1300.png`, clip: { x: 0, y: 0, width: 1300, height: 900 } });
}
await b.close();
