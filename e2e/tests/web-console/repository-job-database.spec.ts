// CRSP671 (runners R5.205, CORE-1, CORE-3): the rule "A database for each job" on the repository page. The shared
// CheckRow saves and the pane says Saved.; a failed save says so, keeps the choice unsaved, and Cancel puts the
// row back to what is saved.
import { expect, test } from '@playwright/test';
import { failure, repository, signedIn } from './fixtures';

const RULE = { name: /^A database for each job/ };
const POLICY = '/api/v1/repositories/:id/policy';

test('The rule A database for each job saves and the page says Saved.', async ({
  page,
}) => {
  const saved = { ...repository().policy, job_database: true };
  const mock = signedIn()
    .on('GET', '/api/v1/repositories/:id', repository())
    .on('PATCH', POLICY, saved);
  await mock.install(page);
  await page.goto('/pool/repositories/octo/app');
  // CRSP734: the policy rules are in the page's one More section; open it first.
  await page.getByText('More', { exact: true }).click();
  const rule = page.getByRole('checkbox', RULE);
  await expect(rule).not.toBeChecked();
  await rule.check();
  await expect(page.getByText('Unsaved changes (1)')).toBeVisible();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  expect(mock.count('PATCH', '/api/v1/repositories/7/policy')).toBe(1);
  const sent = mock.calls.find((c) => c.method === 'PATCH')?.body as Record<
    string,
    unknown
  >;
  expect(sent['job_database']).toBe(true);
});

test('A failed save says so, and Cancel puts the rule back', async ({ page }) => {
  const mock = signedIn()
    .on('GET', '/api/v1/repositories/:id', repository())
    .on('PATCH', POLICY, failure(500, 'internal', 'The controller could not save.'));
  await mock.install(page);
  await page.goto('/pool/repositories/octo/app');
  // CRSP734: the policy rules are in the page's one More section; open it first.
  await page.getByText('More', { exact: true }).click();
  const rule = page.getByRole('checkbox', RULE);
  await rule.check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(/^Could not save\./)).toBeVisible();
  await expect(page.getByText('Saved.', { exact: true })).toHaveCount(0);
  await expect(rule).toBeChecked();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(rule).not.toBeChecked();
  expect(mock.count('PATCH', '/api/v1/repositories/7/policy')).toBe(1);
});
