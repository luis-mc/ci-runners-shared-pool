import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const BASE='http://127.0.0.1:5291'; const b=await chromium.launch(); const p=await b.newPage(); let ok=0,fail=0;
const L=['current','radar','pixel','neon','phosphor','prompt','bulletin','gates','mission','sheet'];
const [setup, pool] = [process.argv[2].split(','), process.argv[3].split(',')];
for (const l of L) for (const w of [1300,393]) {
  await p.setViewportSize({width:w,height:900});
  for (const [urls,want] of [[setup,0],[pool,1]]) for (const u of urls) {
    await p.goto(`${BASE}/${u}?layout=${l}&pause=1`); await p.waitForLoadState('networkidle'); await p.waitForSelector('h1',{timeout:15000}).catch(()=>{}); await p.waitForTimeout(500);
    const n=await p.locator('.ds-view-frame__button').count(); const f=await p.locator('.ds-view-frame').count();
    const good = want ? n>=1 : (f>=1 && n===0);
    good?ok++:(fail++,console.log('FAIL',l,w,u,'frames',f,'buttons',n));
    if (!want) { await p.keyboard.press('f'); await p.waitForTimeout(150); const full=await p.locator('.ds-view-frame[data-full]').count(); full?(fail++,console.log('FAIL key f',l,w,u)):ok++; }
  }
}
console.log(`${ok} OK / ${fail} FAIL`); await b.close();
