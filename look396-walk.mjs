// LOOK396: Settings > Look in three tabs; each layout card draws that layout's own picture.
import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch(); setTimeout(() => { process.stderr.write('WATCHDOG\n'); process.exit(3); }, 240000);
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
p.on('pageerror', e => console.log('ERR', e.message));
const ok = (c, m) => console.log(c ? 'PASS' : 'FAIL', m);
const U = 'http://127.0.0.1:5291';
const shot = async (n) => { for (const [w, s] of [[1300, ''], [360, '-360']]) { await p.setViewportSize({ width: w, height: 1100 }); await p.waitForTimeout(500); await p.screenshot({ path: `look396-${n}${s}.png`, fullPage: true }); } await p.setViewportSize({ width: 393, height: 900 }); await p.waitForTimeout(300); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) console.log('OVERFLOW 393', n); await p.setViewportSize({ width: 1300, height: 1100 }); };
await p.goto(`${U}/settings/look?layout=radar&scheme=radar-default&crt=off`, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
const tabs = p.getByRole('tablist', { name: 'Look sections' });
ok(await tabs.getByRole('tab').count() === 3, 'three tabs');
ok(/Now/.test(await p.innerText('main')) && /When you choose/.test(await p.innerText('main')), 'Now / When you choose above tabs');
await shot('layout');
const cards = await p.evaluate(() => [...document.querySelectorAll('[data-layout-preview]')].map(e => e.getAttribute('data-layout-preview')));
console.log('cards', cards.join(','));
ok(!/Theme/.test(await p.innerText('main')), 'no "Theme" word on Layout tab');
await tabs.getByRole('tab', { name: 'Colour scheme' }).click(); await p.waitForTimeout(600);
ok(/tab=scheme/.test(p.url()), 'scheme tab has address'); ok(!/\bTheme\b/.test(await p.innerText('main')), 'no "Theme" word on scheme tab'); await shot('scheme');
await tabs.getByRole('tab', { name: 'Display' }).click(); await p.waitForTimeout(600);
ok(/tab=display/.test(p.url()), 'display tab has address'); await shot('display');
await p.goto(`${U}/settings/look?tab=scheme&layout=radar&scheme=radar-default&crt=off`, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
ok(await tabs.getByRole('tab', { name: 'Colour scheme' }).getAttribute('aria-selected') === 'true', 'address opens the tab');
await p.goto(`${U}/settings/look?layout=radar&scheme=radar-default&crt=off#display`, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
ok(await tabs.getByRole('tab', { name: 'Display' }).getAttribute('aria-selected') === 'true', '#display opens Display');
// each layout: card picture next to the real layout
for (const l of ['current', 'neon', 'gates', 'prompt', 'bulletin', 'phosphor', 'mission', 'pixel', 'sheet', 'radar']) {
  await p.goto(`${U}/settings/look?layout=${l}&scheme=${l === 'current' ? 'micro-c64' : l + '-default'}&crt=off`, { waitUntil: 'networkidle' }); await p.waitForTimeout(900);
  await p.setViewportSize({ width: 1300, height: 900 }); await p.screenshot({ path: `look396-real-${l}.png` });
  const el = p.locator(`[data-layout-preview="${l}"]`).first();
  await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: `look396-card-${l}.png` });
}
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(0);
