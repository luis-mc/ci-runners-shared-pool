import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
let ok = 0, bad = 0;
for (const u of ['/pool/timeline?show=jobs', '/overview', '/', '/runs/8000001', '/pool/board']) {
  await p.goto(`http://127.0.0.1:5291${u}${u.includes('?') ? '&' : '?'}layout=neon&t=300&pause=1`); await p.waitForTimeout(2000);
  const r = await p.evaluate(() => [...document.querySelectorAll('.ds-status')].map(e => { const c = getComputedStyle(e); return [c.borderTopStyle, c.borderTopWidth, c.backgroundColor]; }));
  const boxed = r.filter(([s, w, bg]) => (s !== 'none' && w !== '0px') || !/rgba\(0, 0, 0, 0\)|transparent/.test(bg));
  boxed.length ? bad++ : ok++; console.log('ASSERT', u, r.length, 'status words,', boxed.length ? 'FAIL ' + JSON.stringify(boxed[0]) : 'OK');
  if (u === '/') await p.screenshot({ path: 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/neon313-crsp.png' });
}
console.log('SUMMARY', ok, bad); await b.close();
