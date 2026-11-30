// The docs menu and the Download page with script on (website R5.19, R5.7): one left menu, no search box, and the
// visitor's system picked from the browser.
import { expect, test } from '@playwright/test';

test('/docs opens the quickstart and the left menu lists the groups', async ({
  page,
}) => {
  await page.goto('/docs');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveCount(0);
  await expect(page.locator('a[href="/docs/guides/install"]').first()).toBeVisible();
});

test('the Download page offers the system of the visitor', async ({ browser }) => {
  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36',
  });
  const page = await context.newPage();
  await page.goto('/download');
  await expect(page.locator('a[href$="Crsp-1.2.3-linux-x64.deb"]').first()).toBeVisible();
  await context.close();
});

test('no page links to a Security page', async ({ page }) => {
  for (const path of ['/', '/download', '/docs', '/docs/guides/install']) {
    await page.goto(path);
    const hrefs = await page
      .locator('a[href]')
      .evaluateAll((a) => a.map((x) => x.getAttribute('href') ?? ''));
    expect(
      hrefs.filter((h) =>
        /^(\/security|https:\/\/[^/]*ci-runners[^ ]*\/security)(\/|#|$)/.test(h),
      ),
    ).toEqual([]);
  }
  const res = await page.goto('/security');
  expect(res?.status()).toBe(404);
});
