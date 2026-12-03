import { expect, test } from '@playwright/test';
test('a Pool setup row opens its repository page; an unmet need links to #needs', async ({ page }) => {
  await page.goto('/setup/pool');
  const row = page.getByRole('link', { name: /^octo\/live$/ });
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/setup\/pool\/octo\/live$/);
  await page.goBack();
  await page.getByRole('link', { name: 'needs a fix' }).first().click();
  await expect(page).toHaveURL(/\/setup\/pool\/octo\/live#needs$/);
});
