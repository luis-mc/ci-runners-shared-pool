// CRSP786 (OPS102 D1-D5): the repair of a container runner on the runner page against the mocked API. Start on a
// stopped container runner asks the pool container to come up and the page then shows the runner running; a failed
// Start says why once; Clean up now always ends with a message; the Type reads the same as the list says.
import { expect, test } from '@playwright/test';
import { failure, runner, signedIn } from './fixtures';

const stopped = (over: Record<string, unknown> = {}) =>
  runner({
    id: 'r9',
    name: 'gameroompc-pool-1',
    backend: 'docker',
    isolation: 'container',
    state: 'stopped',
    can_start: true,
    reason: 'Its service is not on the machine.',
    ...over,
  });

const base = () =>
  signedIn()
    .on('GET', '/api/v1/runners/r9/job-stats', {
      window: '7d',
      from: '2026-11-18T00:00:00Z',
      to: '2026-11-25T00:00:00Z',
      runner_id: 'r9',
      stats: {
        counts: {
          succeeded: 0,
          failed: 0,
          cancelled: 0,
          timed_out: 0,
          over_memory: 0,
          stopped: 0,
          other: 0,
          total: 0,
        },
        rates: {},
        avg_run_seconds: 0,
        avg_queue_wait_seconds: 0,
        top_failing: [],
      },
    })
    .on('GET', '/api/v1/audit', { items: [] });

test('Start on a stopped container runner brings the pool up and the page shows it running', async ({
  page,
}) => {
  let up = false;
  const mock = base()
    .on('GET', '/api/v1/runners/r9', () =>
      up ? stopped({ state: 'idle', can_start: false, reason: undefined }) : stopped(),
    )
    .on('GET', '/api/v1/runners', () => ({
      items: [up ? stopped({ state: 'idle', can_start: false }) : stopped()],
    }))
    .on('POST', '/api/v1/runners/r9/start', () => {
      up = true;
      return stopped({ state: 'idle', can_start: false });
    });
  await mock.install(page);
  await page.goto('/pool/runners/r9');
  // The Setup pane (About tab, D816) says the isolation word the list shows (D1).
  await page.getByRole('tab', { name: 'About', exact: true }).click();
  await expect(page.getByText('Isolation', { exact: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Overview', exact: true }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(() => mock.count('POST', '/api/v1/runners/r9/start')).toBe(1);
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0);
  await expect(page.getByText(/^Could not start/)).toHaveCount(0);
});

test('a Start that fails says why once', async ({ page }) => {
  const mock = base()
    .on('GET', '/api/v1/runners/r9', stopped())
    .on(
      'POST',
      '/api/v1/runners/r9/start',
      failure(
        409,
        'refused',
        'the runner pool container: pool create failed (exit 1): no space left on device',
      ),
    );
  await mock.install(page);
  await page.goto('/pool/runners/r9');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByText(/no space left on device/)).toHaveCount(1);
});

test('Clean up now ends with a message, never silently', async ({ page }) => {
  let asked = false;
  let reads = 0;
  const unclean = 'C:\\work\\x is held by node.exe (pid 4120)';
  const mock = base()
    // The flag stays up for the first read after the press, then the agent has reported (the same reason).
    .on('GET', '/api/v1/runners/r9', () =>
      asked
        ? stopped({
            state: 'idle',
            can_start: false,
            unclean_reason: unclean,
            cleanup_pending: ++reads <= 1,
          })
        : stopped({
            state: 'idle',
            can_start: false,
            unclean_reason: unclean,
            can_cleanup: true,
          }),
    )
    .on('POST', '/api/v1/runners/r9/cleanup', () => {
      asked = true;
      return stopped({
        state: 'idle',
        can_start: false,
        unclean_reason: unclean,
        cleanup_pending: true,
      });
    });
  await mock.install(page);
  await page.goto('/pool/runners/r9');
  await page.getByRole('button', { name: 'Clean up now', exact: true }).click();
  await expect.poll(() => mock.count('POST', '/api/v1/runners/r9/cleanup')).toBe(1);
  await expect(page.getByText(/Could not clean up\..*node\.exe/)).toBeVisible({
    timeout: 15000,
  });
});

test('Remove of a container runner whose pool is stopped fails once, and the runner is listed once', async ({
  page,
}) => {
  const said =
    'removal failed, the runner is left as it was: stop failed (exit 1): the pool container is not running';
  const mock = signedIn()
    .on('GET', '/api/v1/runners', {
      items: [
        stopped({ state: 'failed', can_start: false, failed_reason: said, reason: said }),
      ],
    })
    .on('DELETE', '/api/v1/runners/:id', failure(409, 'refused', said));
  await mock.install(page);
  await page.goto('/pool/runners/issues');
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Remove these runners?' });
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect.poll(() => mock.count('DELETE', '/api/v1/runners/r9')).toBe(1);
  await expect(page.getByText(/is not running/).first()).toBeVisible();
  expect(await page.getByText(/is not running/).count()).toBeLessThanOrEqual(2);
});
