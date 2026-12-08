// UX-72 (OPS46), CRSP639, CRSP712: the Remove button (was Delete) of a failed runner sits in the table's row action column and never wraps, and a
// status word and the reason after it in one cell are separated by a space, at 1300, 393 px and between.
import { expect, test } from '@playwright/test';
import { failure, runner, signedIn } from './fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';

const REASON = 'no usable container engine';

async function open(page: import('@playwright/test').Page, width: number) {
  const mock = jobsAndDoctor(signedIn());
  mock.on('GET', '/api/v1/runners', {
    items: [
      runner(),
      runner({
        id: 'r2',
        name: 'crsp-persistent-pool-3',
        state: 'failed',
        failed_reason: REASON,
        reason: REASON,
      }),
    ],
  });
  mock.on('GET', '/api/v1/runners/:id', failure(404, 'not_found', 'No such runner.'));
  await mock.install(page);
  await page.setViewportSize({ width, height: 900 });
  // CRSP767: the failed runner and its Remove are on the Issues tab (prototype `ProblemsPane`); the list has no row buttons.
  await page.goto('/pool/runners/issues');
  await expect(page.getByRole('heading', { level: 1, name: 'Runners' })).toBeVisible();
}

for (const width of [1300, 1000, 393]) {
  test(`runners at ${width} px: Remove does not wrap and the state has a space`, async ({
    page,
  }) => {
    await open(page, width);
    // CRSP712: the failed-runner row button is named Remove; the action bar holds a disabled Remove too, so look in the table.
    const remove = page
      .getByRole('table', { name: 'Runner setup issues' })
      .getByRole('button', { name: 'Remove', exact: true });
    await expect(remove).toHaveCount(1);
    const box = await remove.boundingBox();
    const control = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.cssText =
        'position:absolute;visibility:hidden;inline-size:var(--ds-control-height)';
      document.body.append(probe);
      const n = probe.getBoundingClientRect().width;
      probe.remove();
      return n;
    });
    expect(box?.height ?? 999).toBeLessThanOrEqual(control + 1);
    // The word is whole on one line: Remove is not cut into pieces.
    expect(await remove.evaluate((b) => b.textContent)).toBe('Remove');
    // CRSP767: the Issues row is one sentence (the status mark, the runner, its machine and the word), so the state
    // is not a cell with a reason beside it; the full error opens under the row. The state word has its space there.
    await expect(
      page
        .getByRole('table', { name: 'Runner setup issues' })
        .getByText(/on build-1, failed/),
    ).toBeVisible();
  });
}

// CRSP767: the stat tiles of the pool (CRSP298, UX-86) are gone; the prototype Runners page has title facts, no tiles.
