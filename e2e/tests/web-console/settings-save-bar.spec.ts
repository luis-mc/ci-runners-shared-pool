import { test, expect } from '@playwright/test';
test('settings save bar stays in view and is stable after save', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 700 });
  await page.goto('/settings/repositories');
  const bar = page.getByRole('region', { name: 'Actions' });
  // long page: bar is in the window without scrolling to the end
  await expect(bar).toBeInViewport();
  const field = page.getByRole('textbox').first();
  await field.fill((await field.inputValue()) + 'x');
  await expect(bar.getByText(/Unsaved changes \(1\)/)).toBeVisible();
  await expect(bar).toBeInViewport();
  const save = bar.getByRole('button', { name: 'Save' });
  const before = await save.boundingBox();
  await save.click();
  await expect(bar.getByRole('status')).toHaveText('Saved');
  await expect(save).toBeDisabled();
  await expect(bar.getByText('Nothing has changed yet.')).toBeHidden();
  const after = await save.boundingBox();
  expect(after?.x).toBeCloseTo(before!.x, 0);
  expect(after?.y).toBeCloseTo(before!.y, 0);
});
