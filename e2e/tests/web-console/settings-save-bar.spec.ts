import { test, expect } from '@playwright/test';
import { signedIn } from './fixtures';
test('settings save bar stays in view and is stable after save', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 700 });
  // The controller keeps what was saved, so the mock does too: after Save the form reads the saved copy.
  let pool: object = {
    budget_memory_pct: 80,
    budget_cpu_pct: 80,
    size_slots_from_machine: true,
    default_job_slots: 2,
    drain_timeout_minutes: 30,
  };
  await signedIn()
    .on('GET', '/api/v1/settings/pool', () => pool)
    .on('PUT', '/api/v1/settings/pool', (c: { body?: object }) => (pool = c.body ?? pool))
    .on('PUT', '/api/v1/settings/queue', (c: { body?: unknown }) => c.body ?? {})
    .install(page);
  await page.goto('/settings/repositories');
  const bar = page.getByRole('region', { name: 'Actions' });
  // long page: bar is in the window without scrolling to the end
  await expect(bar).toBeInViewport();
  await page.getByRole('checkbox').first().click();
  await expect(bar.getByText(/Unsaved changes \(1\)/)).toBeVisible();
  await expect(bar).toBeInViewport();
  const save = bar.getByRole('button', { name: 'Save' });
  const before = await save.boundingBox();
  await save.click();
  await expect(bar.getByRole('status')).toHaveText('Saved');
  await expect(save).toBeDisabled();
  // The steady reason is read out but not drawn (reasonQuiet): it sits in a visually hidden span.
  await expect(bar.getByText('Nothing has changed yet.')).toHaveClass(
    /ds-visually-hidden/,
  );
  const after = await save.boundingBox();
  expect(after?.x).toBeCloseTo(before!.x, 0);
  expect(after?.y).toBeCloseTo(before!.y, 0);
});
