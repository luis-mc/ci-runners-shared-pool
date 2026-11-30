// The site's one small script (website R6.1, R6.2): with it on, the controls the build wrote work.
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1300, height: 900 } });

test('the theme switch, mode button and Copy work', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/download');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.locator('[data-mode-button]').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('[data-mode-button]')).toHaveAttribute('aria-label', /Dark/);
  await page.locator('[data-theme-select]').selectOption('nord');
  await expect(html).toHaveAttribute('data-theme-name', 'nord');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('[data-theme-select]')).toHaveValue('nord');
  const copy = page.locator('[data-copy]').first();
  await copy.click();
  await expect(copy).toHaveAttribute('data-done', '');
  await expect(copy.locator('span')).toHaveText('Copied');
});

test('the system picker changes every command and the Download list', async ({
  page,
}) => {
  await page.goto('/download');
  await page.locator('.kit-syspick [data-os="linux"]').click();
  await expect(page.locator('.kit-syspick [data-os="linux"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.kit-syspick [data-os="windows"]')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.locator('ul.c06-pick[data-os-only="linux"]')).toBeVisible();
  await expect(page.locator('ul.c06-pick[data-os-only="windows"]')).toBeHidden();
  await expect(page.locator('tr[data-os="linux"]').first()).toHaveAttribute(
    'data-mine',
    '',
  );
  await expect(page.locator('tr[data-os="windows"]').first()).not.toHaveAttribute(
    'data-mine',
    '',
  );
  await page.reload();
  await expect(page.locator('.kit-syspick [data-os="linux"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('the install wizard and the explorer tabs follow their buttons and arrow keys', async ({
  page,
}) => {
  await page.goto('/');
  const wiz = page.locator('[data-wizard]');
  await expect(wiz.locator('.c06-wiz__panel:not([data-off])')).toHaveCount(1);
  await wiz.getByRole('tab').nth(1).click();
  await expect(wiz.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(wiz.getByRole('tab').nth(0)).toHaveAttribute('data-done', '');
  await wiz.getByRole('tab').nth(1).press('ArrowRight');
  await expect(wiz.getByRole('tab').nth(2)).toBeFocused();
  await wiz.locator('.c06-ways [data-way="terminal"]').click();
  await expect(wiz.locator('.c06-wiz__panel:not([data-off])')).toHaveAttribute(
    'data-way',
    'terminal',
  );
  await expect(wiz.locator('[data-only-way="terminal"]')).toBeVisible();
  const tabs = page.locator('[data-tabs]');
  await tabs.getByRole('tab').nth(2).click();
  await expect(tabs.getByRole('tab').nth(2)).toHaveAttribute('aria-selected', 'true');
  await tabs.getByRole('tab').nth(2).press('Home');
  await expect(tabs.getByRole('tab').nth(0)).toBeFocused();
});

test('the docs list opens on a phone and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 800 });
  await page.goto('/docs/guides/install');
  const side = page.locator('[data-side-toggle]');
  const list = page.locator('.c06-side__nav');
  await expect(list).toBeHidden();
  await side.click();
  await expect(side).toHaveAttribute('aria-expanded', 'true');
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(side).toHaveAttribute('aria-expanded', 'false');
  await expect(list).toBeHidden();
});
