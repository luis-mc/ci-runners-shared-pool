// CRSP654 (owner D227): the runner page saves "Keep downloaded dependencies" when it is clicked and says Saved; the
// page has no Cancel/Save bar, because that is its only setting. A failed save puts the box back.
import { expect, test } from '@playwright/test';
import { runner, signedIn, type Call } from './fixtures';

const PATCH = '/api/v1/runners/r1/settings';

test('runner page: Keep downloaded dependencies saves on click and says Saved, with no Cancel/Save bar', async ({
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
  await page.goto('/pool/runners/r1?tab=setup');
  const box = page.getByRole('checkbox', { name: /Keep downloaded dependencies/ });
  await expect(box).toBeChecked();
  await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  await box.click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(box).not.toBeChecked();
  expect(
    mock.calls.filter((c) => c.method === 'PATCH' && c.path === PATCH).map((c) => c.body),
  ).toEqual([{ keep_dependencies: false }]);
});

test('runner page: a failed save puts Keep downloaded dependencies back', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/runners/r1', runner({ keep_dependencies: true }))
    .on('PATCH', PATCH, {
      status: 500,
      error: { code: 'internal', message: 'The store is busy.' },
    });
  await mock.install(page);
  await page.goto('/pool/runners/r1?tab=setup');
  const box = page.getByRole('checkbox', { name: /Keep downloaded dependencies/ });
  await expect(box).toBeChecked();
  await box.click();
  await expect(box).toBeChecked();
  await expect(page.getByText('Saved', { exact: true })).toHaveCount(0);
});
