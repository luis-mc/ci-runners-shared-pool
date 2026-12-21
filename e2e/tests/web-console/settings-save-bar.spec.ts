import { test, expect } from '@playwright/test';
import { signedIn } from './fixtures';
test('the old Memory jobs may use address opens Machines > Default settings (CRSP767)', async ({
  page,
}) => {
  await signedIn().install(page);
  await page.goto('/settings/memory');
  await expect.poll(() => new URL(page.url()).pathname).toBe('/pool/machines/defaults');
});

test('settings save bar stays in view and is stable after save', async ({ page }) => {
  // CRSP636, prototype detail (LOOK130): the page of one setting is short, so the window is lower than the page, as the
  // old long tab was; the bar then sticks to the foot of the window before and after Save.
  await page.setViewportSize({ width: 1300, height: 500 });
  // The controller keeps what was saved, so the mock does too: after Save the form reads the saved copy.
  // CRSP767: Memory jobs may use moved to Machines > Default settings; Stay signed in is a setting page with the bar.
  let signIn: object = { stay_hours: 12, idle_minutes: 720, max_age_minutes: 720 };
  await signedIn()
    .on('GET', '/api/v1/settings/sign-in', () => signIn)
    .on('PUT', '/api/v1/settings/sign-in', (c: { body?: { stay_hours?: number } }) => {
      const h = c.body?.stay_hours ?? 12;
      signIn = { stay_hours: h, idle_minutes: h * 60, max_age_minutes: h * 60 };
      return signIn;
    })
    .install(page);
  await page.goto('/settings/sign-in');
  const bar = page.getByRole('region', { name: 'Actions' });
  // long page: bar is in the window without scrolling to the end
  await expect(bar).toBeInViewport();
  // CRSP636, prototype detail (SETTING_BAR_WORDS): the bar says "Unsaved change", not a count; the value is edited in place.
  await page.getByRole('radio', { name: '24 hours' }).check();
  // Measure from the top, as a person sees it.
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

test('AWS page keeps its bar in view (LOOK190, LOOK-compare112, prototype detail: one Save, disabled with a reason)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 600 });
  await signedIn()
    .on('GET', '/api/v1/settings', () => ({}))
    .install(page);
  await page.goto('/pool/configuration/aws');
  const bar = page.getByRole('region', { name: 'AWS settings' });
  await expect(bar).toBeInViewport();
  await expect(bar.getByRole('button', { name: 'Save' })).toBeDisabled();
});
