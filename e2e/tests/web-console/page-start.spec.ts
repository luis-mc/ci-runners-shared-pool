// LOOK261 (D442, D458, D468): the start of every page is the same in all 10 layouts, at 393 and 1300 px.
// - one title mark in front of the title (`.ds-h1::before`), as tall as the title box (within 1 px);
// - no lead sentence and no command line under the title, except on a Help article (D468);
// - the live mark sits in the top bar, before the version link, not in the page.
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
  await ready(page, layout);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('header.ds-header')).toHaveCount(1);
  await expect(page.locator('main .ds-h1').first()).toBeVisible();
}

/** OPS107: the page is at rest when the saved look is on the page root (the preferences record has loaded), the
 * title is drawn and no part of the page still shows its loading state. */
async function ready(page: Page, layout: Slug) {
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-layout', layout);
  // The record's `default` scheme is Terminal's Dracula palette (look-picker.spec.ts).
  await expect(root).toHaveAttribute(
    'data-theme-id',
    layout === 'current' ? 'terminal-dracula' : `${layout}-default`,
  );
  await expect(page.locator('main .ds-h1').first()).toBeVisible();
  await expect(page.locator('[data-state="loading"]')).toHaveCount(0);
}

/** Each case runs in a page of its own, as it did when it was a test of its own. */
async function inOwnPage(browser: Browser, check: (page: Page) => Promise<void>) {
  const context = await browser.newContext();
  try {
    await check(await context.newPage());
  } finally {
    await context.close();
  }
}

// OPS107 (TC-1): every layout, width and page is one step of one test, so a failure names its case.
const CASES = LAYOUTS.flatMap((layout) =>
  WIDTHS.flatMap((width) => PAGES.map((path) => ({ layout, width, path }))),
);

test.describe(() => {
  // The same 30 s per case each case had as a test of its own.
  test.describe.configure({ timeout: CASES.length * 30_000 });

  test('every layout, at 393 and 1300 px, on every page: one title mark, no lead, no command line, live mark in the top bar', async ({
    browser,
  }) => {
    for (const { layout, width, path } of CASES)
      await test.step(`${layout} ${path} at ${width} px`, () =>
        inOwnPage(browser, async (page) => {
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
          expect(m.h1s).toBe(1);
          expect(m.content).not.toBe('none');
          expect(m.width).toBeGreaterThan(0);
          // The mark lies inside the title box: its top and bottom edges stay within 1 px of the box.
          expect(Math.round(m.top)).toBeGreaterThanOrEqual(-1);
          expect(Math.round(m.top + m.height)).toBeLessThanOrEqual(
            Math.round(m.h1Height) + 1,
          );
          expect(m.lead).toBe(0);
          expect(m.cmdline).toBe(0);
          if (m.chipLeft !== null && m.verLeft !== null)
            expect(m.chipLeft).toBeLessThan(m.verLeft);
          expect(m.liveInPage).toBe(0);
        }));
  });
});

test('a Help article keeps its lead under the title (D468)', async ({ page }) => {
  await open(page, 'current', 1300, '/help/what');
  await expect(page.locator('main .ds-page-header__lead')).toHaveCount(1);
});
