// LOOK355 (owner D564, D565, LOOK327, D599), LOOK455, LOOK456 (D694, D816): the runner page is tabs: Overview (the facts once, CRSP935), Settings and
// Issues last, no Activity. Save is the one primary of the Settings tab. No Now pane, no last jobs, no checks and no events.
import { expect, test } from '@playwright/test';
import { runner, signedIn, viewer } from './fixtures';

const base = () => signedIn().on('GET', '/api/v1/runners/r1', runner());

test('runner page: the tabs hold the actions, the facts once, Dependencies, no live data', async ({
  page,
}) => {
  await base().install(page);
  await page.goto('/pool/runners/r1');
  await expect(
    page.getByRole('heading', { level: 1, name: 'crsp-linux-1' }),
  ).toBeVisible();
  for (const name of ['Overview', 'Settings', 'Issues 0'])
    await expect(page.getByRole('tab', { name, exact: true })).toBeVisible();
  for (const tab of ['Activity', 'Health', 'Events'])
    await expect(page.getByRole('tab', { name: tab })).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Now/ })).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Last 10 jobs/ })).toHaveCount(0);
  const actions = page.getByRole('region', { name: /^Runner actions/ });
  await expect(actions.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Drain' })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Remove' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'About', exact: true })).toHaveCount(0);
  await expect(page.getByText('Labels (runs-on)', { exact: true })).toBeVisible();
  await expect(page.getByText('Runs as', { exact: true })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('region', { name: /^Dependencies/ })).toBeVisible();
  const bar = page.getByRole('region', { name: 'Runner', exact: true });
  await expect(bar.getByRole('button', { name: 'Save' })).toBeDisabled();
});

// CRSP935: the address of the old About tab opens the merged screen.
test('runner page: ?tab=about opens the Overview with the Setup facts', async ({ page }) => {
  await base().install(page);
  await page.goto('/pool/runners/r1?tab=about');
  await expect(page.getByRole('tab', { name: 'Overview', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByText('Labels (runs-on)', { exact: true })).toBeVisible();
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
