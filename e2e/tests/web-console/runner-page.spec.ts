// CRSP772 (owner D425, prototype `runner12.RunnerPageScreen`): the runner page has the head on every tab, then
// Overview, Setup, Health and Events picked by ?tab= (Overview is no query), and one action bar at the end. The
// Events tab lists the audit rows of this runner, newest first, or says there are none.
import { expect, test } from '@playwright/test';
import { runner, signedIn, viewer } from './fixtures';

const audit = (id: number, at: string, sentence: string) => ({
  id,
  at,
  actor: 'luis-mc',
  source: 'web',
  action: 'runner.pause',
  target_type: 'runner',
  target_id: 'r1',
  summary: '',
  result: 'done',
  sentence,
  kind: 'person',
});

const stats = {
  window: '7d',
  from: '2026-11-18T00:00:00Z',
  to: '2026-11-25T00:00:00Z',
  runner_id: 'r1',
  stats: {
    counts: {
      succeeded: 9,
      failed: 1,
      cancelled: 0,
      timed_out: 0,
      over_memory: 0,
      stopped: 0,
      other: 0,
      total: 10,
    },
    rates: { succeeded: 0.9, failed: 0.1 },
    avg_run_seconds: 125,
    avg_queue_wait_seconds: 30,
    top_failing: [],
  },
};

const base = (events: unknown[] = []) =>
  signedIn()
    .on('GET', '/api/v1/runners/r1', runner())
    .on('GET', '/api/v1/runners/r1/job-stats', stats)
    .on('GET', '/api/v1/audit', { items: events });

test('runner page: each tab renders by its address, with the head and the one action bar', async ({
  page,
}) => {
  await base().install(page);
  await page.goto('/pool/runners/r1');
  await expect(
    page.getByRole('heading', { level: 1, name: 'crsp-linux-1' }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Now', exact: true })).toBeVisible();
  await expect(page.getByText('Success rate')).toBeVisible();
  await expect(page.getByText('90%')).toBeVisible();

  for (const [tab, shown] of [
    ['setup', page.getByRole('region', { name: /^Setup/ })],
    ['health', page.getByRole('table', { name: 'Checks for this runner' })],
    ['events', page.getByText('No event is recorded for this runner yet.')],
  ] as const) {
    await page.goto(`/pool/runners/r1?tab=${tab}`);
    await expect(shown).toBeVisible();
    // The head stays on every tab.
    await expect(page.getByText('Current job')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Runner', exact: true })).toHaveCount(
      1,
    );
  }

  const bar = page.getByRole('region', { name: 'Runner', exact: true });
  await expect(bar.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Drain' })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Remove' })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Restart' })).toHaveCount(0);

  // A tab press keeps the address: Overview is no query.
  await page.getByRole('tab', { name: 'Health' }).click();
  await expect(page).toHaveURL(/\?tab=health$/);
  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect.poll(() => new URL(page.url()).search).toBe('');
  expect(new URL(page.url()).pathname).toBe('/pool/runners/r1');
});

test('runner page: Events shows the audit rows of this runner, newest first', async ({
  page,
}) => {
  const mock = base([
    audit(1, '2026-11-25T08:00:00Z', 'luis-mc paused crsp-linux-1'),
    audit(2, '2026-11-25T09:00:00Z', 'luis-mc resumed crsp-linux-1'),
  ]);
  await mock.install(page);
  await page.goto('/pool/runners/r1?tab=events');
  const table = page.getByRole('table', { name: 'Events of this runner, newest first' });
  await expect(table).toBeVisible();
  const rows = table.getByRole('row');
  await expect(rows.filter({ hasText: 'resumed' })).toHaveCount(1);
  const text = await rows.allTextContents();
  expect(text.findIndex((t) => t.includes('resumed'))).toBeLessThan(
    text.findIndex((t) => t.includes('paused')),
  );
  const asked = mock.calls.find((c) => c.path === '/api/v1/audit');
  expect(asked?.query.get('target_type')).toBe('runner');
  expect(asked?.query.get('target_id')).toBe('r1');
  expect(asked?.query.get('kind')).toBe('all');
});

test('runner page: a viewer sees the action bar locked', async ({ page }) => {
  await signedIn(viewer)
    .on('GET', '/api/v1/runners/r1', runner())
    .on('GET', '/api/v1/runners/r1/job-stats', stats)
    .install(page);
  await page.goto('/pool/runners/r1');
  const bar = page.getByRole('region', { name: 'Runner', exact: true });
  await expect(bar.getByRole('button', { name: 'Pause' })).toBeDisabled();
  await expect(bar.getByRole('button', { name: 'Remove' })).toBeDisabled();
});
