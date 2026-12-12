import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const errs = []; p.on('pageerror', e => errs.push(String(e)));
for (const l of ['current','pixel','radar']) {
  await p.goto(`http://127.0.0.1:5291/runs/8000001?layout=${l}&t=300&pause=1`);
  const a = p.locator('a', { hasText: /all checks of/ }); await a.first().waitFor({ timeout: 15000 }); await a.first().click();
  await p.waitForURL(/\/runs\/checks\//); await p.waitForTimeout(1500);
  const txt = await p.evaluate(() => document.querySelector('main, .ds-main')?.innerText ?? '');
  console.log('ASSERT', l, !/Could not load/.test(txt) && /lint|go test/.test(txt) ? 'OK' : 'FAIL', txt.slice(0, 300).replace(/\n/g, ' | '));
  if (l === 'pixel') await p.screenshot({ path: 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/checks312-pixel.png' });
}
console.log('errors', errs.length); await b.close();
