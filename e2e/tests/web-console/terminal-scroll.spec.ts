// CRSP413 (UX-97, UX-98, UX-99): no browser horizontal scroll bar anywhere in the console; the HScroll text track stands
// under every sideways scrolling area; a timeline opens in Auto, pauses on a manual scroll and follows again.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

for (const width of [360, 393, 1300]) {
  test.describe(`terminal scroller at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const path of ['/pool/live', '/pool/machines/m1']) {
      test(`${path}: no element shows a native horizontal scroll bar`, async ({ page }) => {
        await signedIn().install(page);
        await page.goto(path);
        await expect(page.getByText('slot 1').first()).toBeVisible();
        const bad = await page.evaluate(() =>
          Array.from(document.querySelectorAll('body *'))
            .filter((e) => {
              const s = getComputedStyle(e);
              return (s.overflowX === 'auto' || s.overflowX === 'scroll') && s.scrollbarWidth !== 'none';
            })
            .map((e) => e.tagName + '.' + e.className),
        );
        expect(bad).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      });

      test(`${path}: an HScroll track stands under the chart and rows say slot 1`, async ({ page }) => {
        await signedIn().install(page);
        await page.goto(path);
        const chart = page.getByRole('region', { name: /Jobs of the pool/ });
        await expect(chart).toBeVisible();
        const wider = await chart.evaluate((e) => e.scrollWidth > e.clientWidth);
        expect(wider).toBe(true);
        const track = page.getByRole('scrollbar').first();
        await expect(track).toBeVisible();
        await expect(track).toHaveText(/^·*\[=+\]·*$/);
        await expect(track).toHaveAttribute('aria-controls', (await chart.getAttribute('id')) ?? '');
        await expect(page.getByText('build-1 slot 1')).toHaveCount(0);
        await expect(page.getByText('slot 1').first()).toBeVisible();
      });
    }

    test('Auto: opens in Auto, a manual scroll pauses it, Auto follows now again', async ({ page }) => {
      await page.clock.install({ time: new Date('2026-11-28T17:00:00') });
      await signedIn().install(page);
      await page.goto('/pool/live');
      const chart = page.getByRole('region', { name: /Jobs of the pool/ });
      const auto = page.getByRole('button', { name: '● Auto' });
      await expect(auto).toHaveAttribute('aria-pressed', 'true');
      const before = await chart.evaluate((e) => e.scrollLeft);
      await page.clock.fastForward('30:00');
      await expect.poll(() => chart.evaluate((e) => e.scrollLeft)).toBeGreaterThan(before);
      await chart.focus();
      await page.keyboard.press('ArrowLeft');
      const paused = page.getByRole('button', { name: /^○ Auto — paused at \d\d:\d\d$/ });
      await expect(paused).toHaveAttribute('aria-pressed', 'false');
      const held = await chart.evaluate((e) => e.scrollLeft);
      await page.clock.fastForward('30:00');
      expect(await chart.evaluate((e) => e.scrollLeft)).toBe(held);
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
