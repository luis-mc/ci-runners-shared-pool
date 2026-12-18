import { chromium } from './node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs';
const b = await chromium.launch();
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
for (const w of [1300, 393]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://127.0.0.1:5291/pool/repositories/luis-mc/build-server?tab=jobs&preset=running', { waitUntil: 'networkidle' });
  await p.getByRole('link', { name: 'Open the cost table' }).click();
  await p.waitForLoadState('networkidle'); await p.waitForTimeout(600);
  const check = async (label) => {
    const t = await p.evaluate(() => document.body.innerText);
    const tabs = p.getByRole('tablist', { name: 'Pool sections' });
    ok(await tabs.getByRole('tab', { name: 'Job sizes' }).getAttribute('aria-selected') === 'true', `${w} ${label}: Job sizes tab selected`);
    ok(/Cost table/.test(t) && /Size classes/.test(t), `${w} ${label}: Size classes and Cost table`);
    ok(await p.locator('details').count() === 0, `${w} ${label}: no details`);
    ok(!/Backends|Sizes and backends/.test(t) && /Demand/.test(t), `${w} ${label}: no Backends, Demand shown (D820)`);
    ok(await p.locator('#cost-table').count() >= 1 && (await p.locator('#cost-table table, #cost-table [role=table], #cost-table [role=grid]').count()) >= 1, `${w} ${label}: cost table rows visible`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `${w} ${label}: no sideways scroll`);
  };
  await check('from repo link');
  await p.screenshot({ path: `look460-jobsizes-${w}.png`, fullPage: true });
  await p.goto('http://127.0.0.1:5291/pool/configuration', { waitUntil: 'networkidle' });
  await p.getByRole('tablist', { name: 'Pool sections' }).getByRole('tab', { name: 'Job sizes' }).click();
  await p.waitForLoadState('networkidle'); await p.waitForTimeout(500);
  ok(p.url().endsWith('/pool/configuration/sizes'), `${w} tab click url ${p.url()}`);
  await check('tab click');
  await p.goto('http://127.0.0.1:5291/pool/configuration/sizes#cost-table', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  await check('old address');
  ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`);
  await p.close();
}
await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL OK');
