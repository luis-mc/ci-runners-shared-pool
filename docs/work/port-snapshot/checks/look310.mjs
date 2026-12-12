import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
for (const l of ["current","phosphor","terminal","gates","mission","pixel","neon","sheet","radar","bulletin","prompt"]) for (const u of ['/runs/8000001','/runs/8000001/jobs/9000034','/pool/timeline','/settings']) {
  await p.goto(`http://127.0.0.1:5291${u}?layout=${l}&t=300&pause=1`); await p.waitForSelector('main, .ds-main', { timeout: 15000 }); await p.waitForTimeout(400);
  const n = await p.evaluate(() => document.querySelectorAll('[data-frame-crumb], .ds-breadcrumbs, nav[aria-label="You are here"]').length);
  console.log('ASSERT', l, u, n === 0 ? 'OK' : 'FAIL', n);
}
await b.close();
