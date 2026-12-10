// CRSP413 (UX-97, UX-98, UX-99): no browser horizontal scroll bar anywhere in the console; the HScroll text track stands
// under every sideways scrolling area; a timeline opens in Auto, pauses on a manual scroll and follows again.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

for (const width of [360, 393, 1300]) {
  test.describe(`terminal scroller at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    // CRSP695: Pool > Live is gone by design (port plan P16); the machine page holds the chart (Show slots draws the rows).
    for (const path of ['/pool/machines/m1']) {
      test(`${path}: no element shows a native horizontal scroll bar`, async ({
        page,
      }) => {
        await signedIn().install(page);
        await page.goto(`${path}?tab=jobs`);
        await page.getByRole('button', { name: 'Show slots' }).click();
        await expect(page.getByText('slot 1').first()).toBeVisible();
        const bad = await page.evaluate(() =>
          Array.from(document.querySelectorAll('body *'))
            .filter((e) => {
              const s = getComputedStyle(e);
              return (
                (s.overflowX === 'auto' || s.overflowX === 'scroll') &&
                s.scrollbarWidth !== 'none'
              );
            })
            .map((e) => e.tagName + '.' + e.className),
        );
        expect(bad).toEqual([]);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBe(true);
      });

      test(`${path}: an HScroll track stands under the chart and rows say slot 1`, async ({
        page,
      }) => {
        await signedIn().install(page);
        await page.goto(`${path}?tab=jobs`);
        await page.getByRole('button', { name: 'Show slots' }).click();
        const chart = page.getByRole('region', {
          name: /Jobs of (the pool|this machine)/,
        });
        await expect(chart).toBeVisible();
        const wider = await chart.evaluate((e) => e.scrollWidth > e.clientWidth);
        expect(wider).toBe(true);
        const track = page.getByRole('scrollbar').first();
        await expect(track).toBeVisible();
        await expect(track).toHaveText(/^·*\[=+\]·*$/);
        await expect(track).toHaveAttribute(
          'aria-controls',
          (await chart.getAttribute('id')) ?? '',
        );
        await expect(
          page.locator('.ds-timeline__label').filter({ hasText: 'build-1' }),
        ).toHaveCount(0);
        await expect(page.getByText('slot 1').first()).toBeVisible();
      });
    }

    test('Auto: opens in Auto, a manual scroll pauses it, Auto follows now again', async ({
      page,
    }) => {
      await signedIn().install(page);
      await page.goto('/pool/machines/m1?tab=jobs');
      await page.getByRole('button', { name: 'Show slots' }).click();
      const chart = page.getByRole('region', { name: /Jobs of (the pool|this machine)/ });
      const auto = page.getByRole('button', { name: '● Auto' });
      await expect(auto).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => chart.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
      const pinned = await chart.evaluate((e) => e.scrollLeft);
      await chart.focus();
      await page.keyboard.press('ArrowLeft');
      const paused = page.getByRole('button', { name: /^○ Auto — paused at \d\d:\d\d$/ });
      await expect(paused).toHaveAttribute('aria-pressed', 'false');
      const held = await chart.evaluate((e) => e.scrollLeft);
      expect(held).toBeLessThan(pinned);
      await paused.click();
      await expect(auto).toBeVisible();
      await expect.poll(() => chart.evaluate((e) => e.scrollLeft)).toBeGreaterThan(held);
      await chart.focus();
      await page.keyboard.press('PageUp');
      await expect(paused).toBeVisible();
      await page.keyboard.press('Home');
      await expect(auto).toBeVisible();
    });
  });
}
