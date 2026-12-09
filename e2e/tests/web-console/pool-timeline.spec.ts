// LOOK58, CRSP695: the slot timeline on the machine page (Pool > Live is gone by design, port plan P16: the pool-wide chart
// is the layout's visual page, the machine's own is Jobs over time) at 360, 393, 1300 and 1920 px: the page never scrolls
// sideways (only the chart does), the slots and legend show, and the keys and Auto work (CRSP413: the rows say slot 1, Back to now is Auto, UX-97 to UX-99).
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

for (const width of [360, 393, 1300, 1920]) {
  test.describe(`slot timeline at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const path of ['/pool/machines/m1']) {
      test(`${path} has the slots and no page-level sideways scroll`, async ({
        page,
      }) => {
        await signedIn().install(page);
        await page.goto(`${path}?tab=jobs`);
        // Prototype JobsOverTimePane: the machine page shows one busy-slots strip until Show slots is pressed.
        await page.getByRole('button', { name: 'Show slots' }).click();
        await expect(page.getByText('slot 1').first()).toBeVisible();
        await expect(page.getByText('slot 2').first()).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBe(true);
      });
    }

    test('Home follows now (Auto) and the chart scrolls with the arrow keys', async ({
      page,
    }) => {
      await signedIn().install(page);
      await page.goto('/pool/machines/m1?tab=jobs');
      await page.getByRole('button', { name: 'Show slots' }).click();
      const chart = page.getByRole('region', { name: /Jobs of this machine/ });
      await chart.focus();
      await page.keyboard.press('ArrowLeft');
      await expect(
        page.getByRole('button', { name: /^○ Auto — paused at/ }),
      ).toBeVisible();
      await page.keyboard.press('Home');
      await expect(page.getByRole('button', { name: '● Auto' })).toBeVisible();
      await expect(chart).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    });
  });
}
