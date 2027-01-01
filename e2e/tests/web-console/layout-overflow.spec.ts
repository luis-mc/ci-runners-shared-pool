// CRSP915 (UX-107): no layout scrolls the page sideways. Every layout, in dark and light, at 360, 393 and 1300 px, on
// the pages below: the page is no wider than the window and the header, menu and page stay inside it. The DOM layout
// rules (gaps, 44 px targets) are judged for Terminal by ux-routes.spec.ts; the other layouts are judged here for the
// rule that a person feels first: nothing makes the page wider than the screen.
import { expect, test, type Browser, type Page } from '@playwright/test';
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
const WIDTHS = [360, 393, 1300] as const;
const MODES = ['dark', 'light'] as const;
const PAGES = ['/', '/doctor', '/pool'] as const;

async function open(
  page: Page,
  layout: string,
  mode: string,
  width: number,
  path: string,
) {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript((l) => {
    localStorage.setItem('crsp.look', JSON.stringify({ v: 2, layout: l }));
  }, layout);
  await insightsApi(signedIn())
    .on('GET', '/api/v1/me/preferences', {
      layout,
      theme: layout === 'current' ? 'default' : `${layout}-default`,
      mode,
      textSize: 100,
      graphs: 'blocks',
    })
    .on('GET', '/api/v1/jobs/stats', { days: [], hours: [], forecast_points: [] })
    .on('GET', '/api/v1/jobs/groups', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .install(page);
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('data-layout', layout);
  await expect(page.locator('main .ds-h1').first()).toBeVisible();
  await expect(page.locator('[data-state="loading"]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
}

async function inOwnPage(browser: Browser, check: (page: Page) => Promise<void>) {
  const context = await browser.newContext();
  try {
    await check(await context.newPage());
  } finally {
    await context.close();
  }
}

const CASES = LAYOUTS.flatMap((layout) =>
  MODES.flatMap((mode) =>
    WIDTHS.flatMap((width) => PAGES.map((path) => ({ layout, mode, width, path }))),
  ),
);

test.describe(() => {
  test.describe.configure({ timeout: CASES.length * 30_000 });

  test('every layout, in dark and light, at 360, 393 and 1300 px: the page never scrolls sideways (UX-107)', async ({
    browser,
  }) => {
    for (const { layout, mode, width, path } of CASES)
      await test.step(`${layout} ${mode} ${path} at ${width} px`, () =>
        inOwnPage(browser, async (page) => {
          await open(page, layout, mode, width, path);
          const m = await page.evaluate(() => ({
            inner: window.innerWidth,
            page: document.documentElement.scrollWidth,
            body: document.body.scrollWidth,
          }));
          expect(m.page, 'page wider than the window').toBeLessThanOrEqual(m.inner);
          expect(m.body, 'body wider than the window').toBeLessThanOrEqual(m.inner);
        }));
  });
});
