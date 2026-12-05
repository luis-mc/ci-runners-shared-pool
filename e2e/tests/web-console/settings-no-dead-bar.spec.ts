// CRSP427 (UX-71), CRSP636 (UX-114): a setting's own page has one action bar with Cancel and Save, and Save stays disabled
// with its reason read out until the value changes. Prototype detail: Look, which saved at once as a tab, is a setting
// of its own page too, so it has the same bar; no page has a bar that cannot be used or two bars.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

for (const path of ['/settings/themes', '/settings/repositories']) {
  test(`${path} has one action bar at 1300 px`, async ({ page }) => {
    await page.setViewportSize({ width: 1300, height: 900 });
    await signedIn().install(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const region = page.getByRole('region', { name: 'Actions' });
    await expect(region).toHaveCount(1);
    await expect(
      region
        .getByText(/^Nothing changed yet/)
        .and(page.locator(':not(.ds-visually-hidden)')),
    ).toHaveCount(1);
    await expect(region.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
}
