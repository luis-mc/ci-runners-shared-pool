// With script off every page reads in full: all install steps of both ways, all explorer tabs, every system's
// commands, the full checksum, and no control that needs script (website R5.9, R6.2, change row 1).
import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

test('Download lists every installer with its checksum', async ({ page }) => {
  await page.goto('/download');
  const text = await page.evaluate(() => document.body.innerText);
  for (const f of ['win-x64.msi', 'macos-arm64.pkg', 'linux-x64.deb', 'linux-arm64.rpm'])
    expect(text).toContain('Crsp-1.2.3-' + f);
  await expect(page.getByText(/[0-9a-f]{64}/).first()).toBeVisible();
});

test('Home shows all three steps of both ways and every explorer tab', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const text = await page.evaluate(() => document.body.innerText);
  for (const s of [
    'One pool, every repository',
    'Caches and images stay on your network',
    'crsp repo enable OWNER/NAME',
    'Installer and web app',
    'Terminal commands',
  ])
    expect(text).toContain(s);
  await expect(page.getByRole('button', { name: 'Copy' })).toHaveCount(0);
});

test('a doc page reads and links on', async ({ page }) => {
  await page.goto('/docs/guides/install');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Install');
  await page.getByRole('link', { name: 'Download' }).first().click();
  await expect(page).toHaveURL(/\/download$/);
});
