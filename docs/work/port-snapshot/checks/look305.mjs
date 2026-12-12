import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const ok = (n, c, d = '') => console.log('ASSERT', n, c ? 'OK' : 'FAIL', d);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
for (const l of ['radar', 'current', 'mission', 'terminal', 'neon', 'bulletin']) {
  await p.goto(`http://127.0.0.1:5291/runs/8000001?layout=${l}&t=300&pause=1`); await p.waitForSelector('.ds-sideframe');
  const r = await p.evaluate(() => { const f = document.querySelector('.ds-sideframe'); const c = getComputedStyle(f); const lead = [...document.querySelectorAll('a')].find(a => /commit|PR/.test(a.parentElement?.textContent || '')); return { w: c.borderTopWidth, col: c.borderTopColor, pad: c.paddingTop, gap: Math.round(f.getBoundingClientRect().top - (f.previousElementSibling?.getBoundingClientRect().bottom ?? 0)) }; });
  ok(`${l} rule above frame`, r.w !== '0px' && !/rgba\(0, 0, 0, 0\)/.test(r.col) && parseFloat(r.pad) >= 12, JSON.stringify(r));
  if (l === 'radar') await p.screenshot({ path: `${OUT}sep305-${l}.png`, clip: { x: 0, y: 300, width: 1300, height: 500 } });
}
await p.setViewportSize({ width: 393, height: 850 }); await p.goto('http://127.0.0.1:5291/runs/8000001?layout=current&t=300&pause=1'); await p.waitForSelector('.ds-sideframe');
const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok('393 no sideways scroll', ov <= 0, String(ov));
await b.close();
