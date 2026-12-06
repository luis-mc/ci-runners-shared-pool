import { test, expect } from '@playwright/test';
import { signedIn } from './fixtures';
test('settings save bar stays in view and is stable after save', async ({ page }) => {
  // CRSP636, prototype detail (LOOK130): the page of one setting is short, so the window is lower than the page, as the
  // old long tab was; the bar then sticks to the foot of the window before and after Save.
  await page.setViewportSize({ width: 1300, height: 500 });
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
  // CRSP636, prototype detail (LOOK130): the setting Memory jobs may use (a pool setting) has the bar; the old tab held many.
  await page.goto('/settings/memory');
  const bar = page.getByRole('region', { name: 'Actions' });
  // long page: bar is in the window without scrolling to the end
  await expect(bar).toBeInViewport();
  // CRSP636, prototype detail (SETTING_BAR_WORDS): the bar says "Unsaved change", not a count; the value is edited in place.
  await page.getByRole('button', { name: '80%' }).click();
  // The value is typed on the shared keypad and taken with Done.
  const keypad = page.getByRole('dialog');
  for (const k of ['7', '0'])
    await keypad.getByRole('button', { name: k, exact: true }).click();
  await keypad.getByRole('button', { name: 'Done' }).click();
  // The keypad scrolled the page to its end, where the bar rests in the flow; measure from the top, as a person sees it.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(bar.getByText(/Unsaved change/)).toBeVisible();
  await expect(bar).toBeInViewport();
  const save = bar.getByRole('button', { name: 'Save' });
  const before = await save.boundingBox();
  await save.click();
  // Prototype detail (SettingHost): the bar's own line says Saved, and the page says what the list now shows.
  await expect(bar.getByText('Saved', { exact: true })).toBeVisible();
  await expect(page.getByText(/Saved\. The list now says: /)).toBeVisible();
  await expect(save).toBeDisabled();
  // The steady reason is read out but not drawn (reasonQuiet): it sits in a visually hidden span.
  await expect(bar.getByText('Nothing changed yet.')).toHaveClass(/ds-visually-hidden/);
  const after = await save.boundingBox();
  expect(after?.x).toBeCloseTo(before!.x, 0);
  expect(after?.y).toBeCloseTo(before!.y, 0);
});

test('cloud overflow page keeps its bar in view (LOOK190, prototype detail: one Save, disabled with a reason)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 600 });
  await signedIn()
    .on('GET', '/api/v1/settings', () => ({}))
    .install(page);
  await page.goto('/setup/shared/cloud');
  const bar = page.getByRole('region', { name: 'Cloud overflow' });
  await expect(bar).toBeInViewport();
  await expect(bar.getByRole('button', { name: 'Save' })).toBeDisabled();
});
