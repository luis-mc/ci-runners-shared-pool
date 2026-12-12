import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const BASE = 'http://127.0.0.1:5291';
let fails = 0, oks = 0;
const log = (n, c, d = '') => { c ? oks++ : fails++; console.log('ASSERT', n, c ? 'OK' : 'FAIL', c ? '' : d); };
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const L = ['current', 'radar', 'pixel', 'neon', 'phosphor', 'prompt', 'bulletin', 'gates', 'mission', 'sheet'];
const open = async (url, l, w) => { await p.setViewportSize({ width: w, height: 900 }); await p.goto(`${BASE}${url}${url.includes('?') ? '&' : '?'}layout=${l}&pause=1`); await p.waitForLoadState('networkidle'); await p.waitForSelector('h1', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(900); };
await open('/pool/runners', 'current', 1300);
const rh = await p.evaluate(() => [...document.querySelectorAll('table a[href^="/pool/runners/"]')].map((a) => a.getAttribute('href')).find((h) => h.split('/').length === 4 && !/add|issues/.test(h)));
for (const w of [1300, 393]) for (const l of L) {
  const tag = `${l}@${w}`;
  await open(rh, l, w);
  const d = await p.evaluate(() => {
    const main = document.querySelector('main') || document.body;
    const heads = [...main.querySelectorAll('h1,h2,h3')].map((e) => e.textContent.trim());
    const fold = [...main.querySelectorAll('details, summary, [aria-expanded]')].filter((e) => !/^Sort/.test(e.textContent.trim()) && !e.closest('header, .ds-page-header') && !/live|usermenu/.test(e.className + e.getAttribute('aria-controls'))).length;
    const t = main.innerText;
    const dep = [...main.querySelectorAll('.ds-pane, section')].find((e) => /^Dependencies/.test(e.querySelector('h2,h3')?.textContent.trim() ?? ''));
    const clear = [...main.querySelectorAll('button')].find((x) => /^Clear now/.test(x.textContent.trim()));
    const bar = main.querySelector('.ds-action-bar') || document.querySelector('.ds-action-bar');
    const save = bar && [...bar.querySelectorAll('button')].find((x) => /^Save/.test(x.textContent.trim()));
    return { heads, fold, t, hasDep: !!dep, clearInDep: !!(dep && clear && dep.contains(clear)), clearInBar: !!(bar && clear && bar.contains(clear)), clearPrimary: clear?.getAttribute('data-kind') === 'primary', barText: bar ? bar.textContent.replace(/\s+/g, ' ').trim() : null, saveDisabled: save?.disabled, saveText: save?.textContent.trim(), saveCount: main.querySelectorAll('.ds-action-bar').length };
  });
  log(`${tag} no More, no folds`, !d.heads.includes('More') && d.fold === 0, d.heads.join('|') + d.fold);
  const idx = ['Setup', 'Dependencies', 'Runner actions'].map((h) => d.heads.findIndex((x) => x.startsWith(h)));
  log(`${tag} section order Setup, Dependencies, Actions`, idx.every((i) => i >= 0) && idx[0] < idx[1] && idx[1] < idx[2], JSON.stringify(idx) + d.heads.join('|'));
  log(`${tag} no duplicate Runner pane`, !d.heads.includes('Runner'), d.heads.join('|'));
  log(`${tag} Type has no Keeps dependencies`, !/Keeps dependencies/.test(d.t));
  log(`${tag} no Same as default, no Not measured yet`, !/Same as default|Not measured yet/.test(d.t));
  log(`${tag} Clear now in Dependencies, not in the bar, not primary`, d.clearInDep && !d.clearInBar && !d.clearPrimary, JSON.stringify([d.clearInDep, d.clearInBar, d.clearPrimary]));
  log(`${tag} idle: Save disabled, no status text`, d.saveText === 'Save' && d.saveDisabled === true && d.barText === 'Save', d.barText);
  const cb = p.getByRole('checkbox', { name: /Keep downloaded dependencies/ });
  if (await cb.count()) {
    await cb.evaluate((e) => e.click()); await p.waitForTimeout(400);
    const bar = await p.evaluate(() => { const b = document.querySelector('.ds-action-bar'); const s = [...b.querySelectorAll('button')].find((x) => /^Save/.test(x.textContent.trim())); return { t: b.textContent.replace(/\s+/g, ' ').trim(), en: !s.disabled }; });
    log(`${tag} toggling enables Save with a status`, bar.en && /Keep downloaded dependencies: (Yes|No)/.test(bar.t), JSON.stringify(bar));
  } else log(`${tag} keep checkbox found`, false);
}
console.log('runner', rh, 'oks', oks, 'fails', fails);
await b.close();
