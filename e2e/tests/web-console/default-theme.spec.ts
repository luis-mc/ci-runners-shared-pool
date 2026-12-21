// CRSP430, LOOK265 (D461, D469): a new user opens in Terminal with Micro (C64), dark; a saved choice keeps winning. On
// Settings, Look the Colour scheme list checks Micro (C64) (LOOK359, D627) and the Theme line says "Terminal · Micro (C64)".
// D461 replaces the old assertions that a saved look was read from the old browser keys: those keys and a mirror
// without `v: 2` are ignored once, and nothing is sent to the server for them.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';
import { headingShown } from './ux-guards';

const saved = (theme: string) => ({
  layout: 'current',
  theme,
  mode: 'dark',
  textSize: 100,
  graphs: 'blocks',
});

test.describe('default theme', () => {
  test('nothing saved: Terminal, Micro (C64), dark, and the Colour scheme says so', async ({
    page,
  }) => {
    await signedIn().on('GET', '/api/v1/me/preferences', { theme: 'dark' }).install(page);
    // A new user: no mirror at all (the config mirrors Terminal for every page; a new browser has none).
    await page.addInitScript(() => window.localStorage.removeItem('crsp.look'));
    await page.goto('/settings/look?tab=scheme');
    await headingShown(page);
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-layout', 'current');
    await expect(root).toHaveAttribute('data-theme-name', 'terminal');
    await expect(root).toHaveAttribute('data-theme-id', 'micro-c64');
    await expect(root).not.toHaveAttribute('data-pal', /.*/);
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('radio', { name: /^Micro \(C64\)/ })).toBeChecked();
    await expect(page.getByText('Theme: Terminal · Micro (C64)')).toBeVisible();
  });

  test('a saved colour theme keeps winning', async ({ page }) => {
    await signedIn().on('GET', '/api/v1/me/preferences', saved('nord')).install(page);
    await page.goto('/settings/look?tab=scheme');
    await headingShown(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme-name', 'nord');
    await expect(page.locator('html')).not.toHaveAttribute('data-pal', /.*/);
    await expect(page.getByRole('radio', { name: /^Nord/ })).toBeChecked();
  });

  test('a saved Terminal Green keeps winning', async ({ page }) => {
    await signedIn()
      .on('GET', '/api/v1/me/preferences', saved('terminal-green'))
      .install(page);
    await page.goto('/settings/look?tab=scheme');
    await headingShown(page);
    await expect(page.locator('html')).not.toHaveAttribute('data-pal', /.*/);
    await expect(page.getByRole('radio', { name: /^Green/ })).toBeChecked();
  });

  test('the old browser keys are ignored and never sent (D461)', async ({ page }) => {
    const puts: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'PUT' && r.url().includes('/api/v1/me/preferences'))
        puts.push(r.url());
    });
    await signedIn().on('GET', '/api/v1/me/preferences', { theme: 'dark' }).install(page);
    await page.addInitScript(() => {
      window.localStorage.removeItem('crsp.look');
      window.localStorage.setItem('crsp.theme-name', 'nord');
      window.localStorage.setItem('crsp.theme-palette', 'amber');
    });
    await page.goto('/settings/look?tab=scheme');
    await headingShown(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme-name', 'terminal');
    await expect(page.locator('html')).toHaveAttribute('data-theme-id', 'micro-c64');
    await expect(page.locator('html')).not.toHaveAttribute('data-pal', /.*/);
    await expect(page.getByRole('radio', { name: /^Micro \(C64\)/ })).toBeChecked();
    expect(puts).toEqual([]);
  });
});
