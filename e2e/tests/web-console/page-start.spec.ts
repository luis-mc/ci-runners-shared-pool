// LOOK261 (D442, D458, D468): the start of every page is the same in all 10 layouts, at 393 and 1300 px.
// - one title mark in front of the title (`.ds-h1::before`), as tall as the title box (within 1 px);
// - no lead sentence and no command line under the title, except on a Help article (D468);
// - the live mark sits in the top bar, before the version link, not in the page.
import { expect, test, type Page } from '@playwright/test';
import { signedIn } from './fixtures';
import { insightsApi } from './insights-fixtures';

const LAYOUTS = [
  'current',
  'neon',
  'gates',
  'prompt',
  'bulletin',
  'phosphor',
  'mission',
  'pixel',
  'sheet',
  'radar',
] as const;
type Slug = (typeof LAYOUTS)[number];

const WIDTHS = [393, 1300] as const;
const PAGES = [
  '/',
  '/doctor',
  '/analytics/savings',
  '/settings/budgets',
  '/pool',
] as const;

async function open(page: Page, layout: Slug, width: number, path: string) {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript((l) => {
    localStorage.setItem('crsp.look', JSON.stringify({ layout: l }));
  }, layout);
  await insightsApi(signedIn())
    .on('GET', '/api/v1/me/preferences', {
      layout,
      theme: layout === 'current' ? 'default' : `${layout}-default`,
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    })
    .on('GET', '/api/v1/jobs/stats', { days: [], hours: [], forecast_points: [] })
    .on('GET', '/api/v1/jobs/groups', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .install(page);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('header.ds-header')).toHaveCount(1);
  await expect(page.locator('main .ds-h1').first()).toBeVisible();
}

test('every layout, width and page: one title mark, no lead, no command line, live mark in the top bar', async ({
  context,
}) => {
  test.slow();
  for (const layout of LAYOUTS)
    for (const width of WIDTHS)
      for (const path of PAGES) {
        const at = `${layout} ${path} at ${width} px`;
        const page = await context.newPage();
        await open(page, layout, width, path);
        const m = await page.evaluate(() => {
          const h1 = document.querySelector('main .ds-h1') as HTMLElement;
          const r = h1.getBoundingClientRect();
          const mark = getComputedStyle(h1, '::before');
          const box = document.querySelector('main .ds-page-header__lead');
          const ver = document.querySelector(
            'header.ds-header .ds-header__login a[href="/settings/updates"]',
          );
          const chip = document.querySelector(
            'header.ds-header .ds-header__live .ds-header__live-chip',
          );
          return {
            h1s: document.querySelectorAll('main .ds-h1').length,
            content: mark.content,
            width: parseFloat(mark.width) || 0,
            top: parseFloat(mark.top) || 0,
            height: parseFloat(mark.height) || 0,
            h1Height: r.height,
            lead: box ? 1 : 0,
            cmdline: document.querySelectorAll('.ds-cmdline').length,
            chipLeft: chip ? chip.getBoundingClientRect().left : null,
            verLeft: ver ? ver.getBoundingClientRect().left : null,
            liveInPage: document.querySelectorAll('main .ds-page-header__live').length,
          };
        });
        expect(m.h1s, at).toBe(1);
        expect(m.content, at).not.toBe('none');
        expect(m.width, at).toBeGreaterThan(0);
        // The mark lies inside the title box: its top and bottom edges stay within 1 px of the box.
        expect(Math.round(m.top), at).toBeGreaterThanOrEqual(-1);
        expect(Math.round(m.top + m.height), at).toBeLessThanOrEqual(
          Math.round(m.h1Height) + 1,
        );
        expect(m.lead, at).toBe(0);
        expect(m.cmdline, at).toBe(0);
        if (m.chipLeft !== null && m.verLeft !== null)
          expect(m.chipLeft, at).toBeLessThan(m.verLeft);
        expect(m.liveInPage, at).toBe(0);
        await page.close();
      }
});

test('a Help article keeps its lead under the title (D468)', async ({ page }) => {
  await open(page, 'current', 1300, '/help/what');
  await expect(page.locator('main .ds-page-header__lead')).toHaveCount(1);
});
