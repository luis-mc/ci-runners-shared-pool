// LOOK355 (owner D564, D565, LOOK327, D599): the runner page is ONE page, no tabs: the head, Setup, Dependencies, the
// actions, and Save as the one primary of the bottom bar. No Now pane, no last jobs, no checks and no events.
import { expect, test } from '@playwright/test';
import { runner, signedIn, viewer } from './fixtures';

const base = () => signedIn().on('GET', '/api/v1/runners/r1', runner());

test('runner page: one page with the head, Setup and Dependencies, no tabs and no live data', async ({
  page,
}) => {
  await base().install(page);
  await page.goto('/pool/runners/r1');
  await expect(
    page.getByRole('heading', { level: 1, name: 'crsp-linux-1' }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: /^Setup/ })).toBeVisible();
  await expect(page.getByRole('region', { name: /^Dependencies/ })).toBeVisible();
  for (const tab of ['Overview', 'Health', 'Events'])
    await expect(page.getByRole('tab', { name: tab })).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Now/ })).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Last 10 jobs/ })).toHaveCount(0);
  const actions = page.getByRole('region', { name: /^Runner actions/ });
  await expect(actions.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Drain' })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Remove' })).toBeVisible();
  const bar = page.getByRole('region', { name: 'Runner', exact: true });
  await expect(bar.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('runner page: an old tab address shows the same one page', async ({ page }) => {
  await base().install(page);
  await page.goto('/pool/runners/r1?tab=health');
  await expect(page.getByRole('region', { name: /^Setup/ })).toBeVisible();
});

test('runner page: a viewer sees the actions and Save locked', async ({ page }) => {
  await signedIn(viewer).on('GET', '/api/v1/runners/r1', runner()).install(page);
  await page.goto('/pool/runners/r1');
  const actions = page.getByRole('region', { name: /^Runner actions/ });
  await expect(actions.getByRole('button', { name: 'Pause' })).toBeDisabled();
  await expect(actions.getByRole('button', { name: 'Remove' })).toBeDisabled();
  const bar = page.getByRole('region', { name: 'Runner', exact: true });
  await expect(bar.getByRole('button', { name: 'Save' })).toBeDisabled();
});
