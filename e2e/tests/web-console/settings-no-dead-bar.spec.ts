// CRSP427 (UX-71): a Settings tab that saves at once has no Cancel/Save bar; a form tab keeps it.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

for (const [path, bar] of [
  ['/settings/themes', false],
  ['/settings/repositories', true],
] as const) {
  test(`${path} ${bar ? 'has' : 'has no'} action bar at 1300 px`, async ({ page }) => {
    await page.setViewportSize({ width: 1300, height: 900 });
    await signedIn().install(page);
    await page.goto(path);
    await expect(page.getByRole('tab', { selected: true })).toBeVisible();
    const region = page.getByRole('region', { name: 'Actions' });
    if (bar) await expect(region.getByText(/^Nothing has changed/)).toHaveCount(1);
    else await expect(region).toHaveCount(0);
  });
}
