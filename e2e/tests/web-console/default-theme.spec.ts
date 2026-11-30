// CRSP430: a browser with nothing saved opens in Terminal Dracula, dark; a saved choice keeps winning. CRSP494: on
// Settings, Look the Terminal layout's own theme (Terminal Dracula) is listed first as "Terminal (Default)" (UX-109).
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';
import { headingShown } from './ux-guards';

test.describe('default theme', () => {
  test('nothing saved: Terminal Dracula, dark, and the Theme choice says so', async ({
    page,
  }) => {
    await signedIn().on('GET', '/api/v1/me/preferences', { theme: 'dark' }).install(page);
    await page.goto('/settings/appearance');
    await headingShown(page);
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-theme-name', 'terminal');
    await expect(root).toHaveAttribute('data-pal', 'dracula');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(
      page.getByRole('radio', { name: /^Terminal \(Default\)/ }),
    ).toBeChecked();
  });

  test('a saved colour theme keeps winning', async ({ page }) => {
    await signedIn().on('GET', '/api/v1/me/preferences', { theme: 'dark' }).install(page);
    await page.addInitScript(() =>
      window.localStorage.setItem('crsp.theme-name', 'nord'),
    );
    await page.goto('/settings/appearance');
    await headingShown(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme-name', 'nord');
    await expect(page.locator('html')).not.toHaveAttribute('data-pal', /.*/);
    await expect(page.getByRole('radio', { name: /^Nord/ })).toBeChecked();
  });

  test('a saved Terminal Green keeps winning', async ({ page }) => {
    await signedIn().on('GET', '/api/v1/me/preferences', { theme: 'dark' }).install(page);
    await page.addInitScript(() => {
      window.localStorage.setItem('crsp.theme-name', 'terminal');
      window.localStorage.setItem('crsp.theme-palette', 'green');
    });
    await page.goto('/settings/appearance');
    await headingShown(page);
    await expect(page.locator('html')).not.toHaveAttribute('data-pal', /.*/);
    await expect(page.getByRole('radio', { name: /^Terminal Green/ })).toBeChecked();
  });
});
