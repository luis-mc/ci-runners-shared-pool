// LOOK355 (owner D564, D565, LOOK327, D599), LOOK455, LOOK456 (D694, D816): the runner page is tabs: Overview, Settings, About and
// Issues last, no Activity. Save is the one primary of the Settings tab. No Now pane, no last jobs, no checks and no events.
import { expect, test } from '@playwright/test';
import { runner, signedIn, viewer } from './fixtures';

const base = () => signedIn().on('GET', '/api/v1/runners/r1', runner());

test('runner page: the tabs hold the actions, Dependencies and Setup, no live data', async ({
  page,
}) => {
  await base().install(page);
  await page.goto('/pool/runners/r1');
  await expect(
    page.getByRole('heading', { level: 1, name: 'crsp-linux-1' }),
  ).toBeVisible();
  for (const name of ['Overview', 'Settings', 'About', 'Issues 0'])
    await expect(page.getByRole('tab', { name, exact: true })).toBeVisible();
  for (const tab of ['Activity', 'Health', 'Events'])
    await expect(page.getByRole('tab', { name: tab })).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Now/ })).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Last 10 jobs/ })).toHaveCount(0);
  const actions = page.getByRole('region', { name: /^Runner actions/ });
  await expect(actions.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Drain' })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Remove' })).toBeVisible();
  await page.getByRole('tab', { name: 'About', exact: true }).click();
  await expect(page.getByRole('region', { name: /^Setup/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('region', { name: /^Dependencies/ })).toBeVisible();
  const bar = page.getByRole('region', { name: 'Runner', exact: true });
  await expect(bar.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('runner page: an unknown tab address opens the Overview', async ({ page }) => {
  await base().install(page);
  await page.goto('/pool/runners/r1?tab=health');
  await expect(page.getByRole('region', { name: /^Runner actions/ })).toBeVisible();
});

test('runner page: a viewer sees the actions and Save locked', async ({ page }) => {
  await signedIn(viewer).on('GET', '/api/v1/runners/r1', runner()).install(page);
  await page.goto('/pool/runners/r1');
  const actions = page.getByRole('region', { name: /^Runner actions/ });
  await expect(actions.getByRole('button', { name: 'Pause' })).toBeDisabled();
  await expect(actions.getByRole('button', { name: 'Remove' })).toBeDisabled();
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  const bar = page.getByRole('region', { name: 'Runner', exact: true });
  await expect(bar.getByRole('button', { name: 'Save' })).toBeDisabled();
});
