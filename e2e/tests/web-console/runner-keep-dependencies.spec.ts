// LOOK335 (owner D564): the runner page keeps "Keep downloaded dependencies" as a draft; the Save bar saves it, once.
// It says nothing until the setting changed. A failed save keeps the draft and says so.
import { expect, test } from '@playwright/test';
import { runner, signedIn, type Call } from './fixtures';

const PATCH = '/api/v1/runners/r1/settings';

test('runner page: Keep downloaded dependencies is saved by the Save bar, not at once', async ({
  page,
}) => {
  let keep = true;
  const mock = signedIn()
    .on('GET', '/api/v1/runners/r1', () => runner({ keep_dependencies: keep }))
    .on('PATCH', PATCH, (call: Call) => {
      keep = (call.body as { keep_dependencies: boolean }).keep_dependencies;
      return {};
    });
  await mock.install(page);
  await page.goto('/pool/runners/r1?tab=settings');
  const box = page.getByRole('checkbox', { name: /Keep downloaded dependencies/ });
  const save = page.getByRole('button', { name: 'Save' });
  await expect(box).toBeChecked();
  await expect(save).toBeDisabled();
  await box.click();
  await expect(box).not.toBeChecked();
  await expect(save).toBeEnabled();
  expect(mock.calls.filter((c) => c.method === 'PATCH' && c.path === PATCH)).toEqual([]);
  await save.click();
  await expect(save).toBeDisabled();
  expect(
    mock.calls.filter((c) => c.method === 'PATCH' && c.path === PATCH).map((c) => c.body),
  ).toEqual([{ keep_dependencies: false }]);
});

test('runner page: a failed save keeps the draft and says why', async ({ page }) => {
  const mock = signedIn()
    .on('GET', '/api/v1/runners/r1', runner({ keep_dependencies: true }))
    .on('PATCH', PATCH, {
      status: 500,
      error: { code: 'internal', message: 'The store is busy.' },
    });
  await mock.install(page);
  await page.goto('/pool/runners/r1?tab=settings');
  const box = page.getByRole('checkbox', { name: /Keep downloaded dependencies/ });
  await box.click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/Could not save\./)).toBeVisible();
  await expect(box).not.toBeChecked();
});
