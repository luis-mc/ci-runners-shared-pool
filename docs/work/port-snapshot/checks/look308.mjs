import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const ok = (n, c, d = '') => console.log('ASSERT', n, c ? 'OK' : 'FAIL', d);
const b = await chromium.launch(); const p = await b.newPage();
const st = () => p.evaluate(() => { const s = document.querySelector('.ds-sideframe__side'); const c = getComputedStyle(s); return { pos: c.position, oy: c.overflowY, sh: s.scrollHeight, ch: s.clientHeight, long: s.hasAttribute('data-long'), top: Math.round(s.getBoundingClientRect().top) }; });
for (const l of ['radar', 'current', 'terminal', 'mission']) for (const h of [900, 520, 380]) {
  await p.setViewportSize({ width: 1300, height: h });
  await p.goto(`http://127.0.0.1:5291/runs/8000001/jobs/9000030?layout=${l}&t=300&pause=1`); await p.waitForSelector('.ds-sideframe__side .ds-jobslist__row'); await p.waitForTimeout(300);
  const s = await st();
  ok(`${l} h${h} no inner scroll`, s.sh <= s.ch + 1 && s.oy !== 'auto' && s.oy !== 'scroll', JSON.stringify(s));
  ok(`${l} h${h} sticky iff fits`, s.long === (s.sh > h - 32) && (s.long ? s.pos === 'static' : s.pos === 'sticky'), JSON.stringify(s));
  if (!s.long) { await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(200); const t = (await st()).top; ok(`${l} h${h} sticks when scrolled`, t >= 0 && t <= 24, String(t)); }
}
await b.close();
