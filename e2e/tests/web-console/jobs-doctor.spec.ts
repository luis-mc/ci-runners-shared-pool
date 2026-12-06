// CRSP35: the jobs and doctor screens against the mocked API: the queue and its wait reason, the history and its
// filters, Export of the filter, the detail with its GitHub link, and a doctor run from busy to done.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';
import { doneJob, finding, jobsAndDoctor } from './jobs-doctor-fixtures';

test('Jobs: the waiting runs say why a run waits, Passed lists finished runs', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/pool/jobs?state=queued');
  await expect(page.getByRole('heading', { level: 1, name: 'Pool' })).toBeVisible();
  const queue = page.getByRole('table', { name: 'Waiting runs' });
  // CRSP521: one row per run; the short reason is on the row's own line, no Why button.
  await expect(queue.getByText('waits for a slot', { exact: true })).toBeVisible();
  await expect(queue.getByRole('button', { name: 'Why' })).toHaveCount(0);
  await page
    .getByRole('group', { name: 'Result' })
    .getByRole('button', { name: 'Passed' })
    .click();
  const done = page.getByRole('table', { name: 'Passed runs' });
  await expect(done.getByRole('button', { name: /^Details: / })).toHaveCount(3);
});

test('Jobs: the Done range asks for a from date, and Export asks for the same list', async ({
  page,
}) => {
  const mock = jobsAndDoctor(signedIn()).on('GET', '/api/v1/machines', { items: [] });
  await mock.install(page);
  await page.goto('/pool/jobs?state=done');
  await expect(page.getByRole('table', { name: 'Done runs' })).toBeVisible();
  await page.getByLabel('Range').selectOption('7');
  await expect
    .poll(() =>
      mock.calls.some(
        (c) =>
          c.path === '/api/v1/runs' &&
          c.query.get('state') === 'done' &&
          Date.now() - Date.parse(c.query.get('from') ?? '') < 7.1 * 86_400_000,
      ),
    )
    .toBe(true);
  // CRSP521: the file is made in the console from the same list the screen shows; the press asks for it again.
  const before = mock.calls.filter((c) => c.path === '/api/v1/runs').length;
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  expect(mock.calls.filter((c) => c.path === '/api/v1/runs').length).toBeGreaterThan(
    before,
  );
});

test('Jobs: Details goes straight to the Run page', async ({ page }) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/pool/jobs');
  await page
    .getByRole('button', { name: /^Details: / })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ci.yml on');
  await expect(page.getByRole('region', { name: 'Job graph' })).toBeVisible();
});

test('Jobs: an empty pool says so', async ({ page }) => {
  await jobsAndDoctor(signedIn(), [])
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on('GET', '/api/v1/jobs/groups', { items: [] })
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/pool/jobs?group=repository');
  await expect(
    page.getByText('No jobs yet. Jobs show here when a workflow runs on the pool.'),
  ).toBeVisible();
});

// CRSP665: the Doctor starts a run by itself when its last run is old (the fixture's is from 2026-11-14), so the
// page opens busy; Run checks again starts a second run and is busy again until that run ends.
test('Doctor: opens with a run of its own (CRSP665), then Run checks again is busy until the run ends', async ({
  page,
}) => {
  let state = 'running';
  const mock = jobsAndDoctor(signedIn())
    .on('POST', '/api/v1/doctor/runs', {
      id: 'run1',
      trigger: 'web',
      state: 'running',
      started_at: '2026-11-14T10:05:00Z',
      counts: {},
      findings: [],
    })
    .on('GET', '/api/v1/doctor/runs/:id', () => ({
      id: 'run1',
      trigger: 'web',
      state,
      started_at: '2026-11-14T10:05:00Z',
      counts: { fail: 1 },
      findings: [finding()],
    }));
  await mock.install(page);
  await page.goto('/doctor');
  // LOOK171: one Needs you list holds every problem (the fix first), the Checks pane folds the checks by area.
  const needs = page.getByRole('region', { name: 'Needs you' });
  await expect(needs).toContainText('build-2 is offline');
  await expect(needs).toContainText('No online runner carries');
  await expect(needs).toContainText('failed');
  await expect(
    page
      .getByRole('region', { name: 'Checks' })
      .getByText('Machines: 0 pass, 1 with a problem above'),
  ).toBeVisible();
  // The run the page started on open: busy, with its progress bar.
  await expect(page.getByRole('button', { name: /Checking/ })).toBeDisabled();
  await expect(
    page.getByRole('progressbar', { name: 'Running the doctor' }),
  ).toBeVisible();
  expect(mock.count('POST', '/api/v1/doctor/runs')).toBe(1);
  state = 'done';
  await expect(page.getByRole('button', { name: 'Run checks again' })).toBeEnabled({
    timeout: 10_000,
  });
  // A run the user asks for: busy again until it ends.
  state = 'running';
  await page.getByRole('button', { name: 'Run checks again' }).click();
  await expect(page.getByRole('button', { name: /Checking/ })).toBeDisabled();
  await expect(
    page.getByRole('progressbar', { name: 'Running the doctor' }),
  ).toBeVisible();
  state = 'done';
  await expect(page.getByRole('button', { name: 'Run checks again' })).toBeEnabled({
    timeout: 10_000,
  });
  expect(mock.count('POST', '/api/v1/doctor/runs')).toBe(2);
});

test('Doctor: could not load says what and offers Try again', async ({ page }) => {
  await signedIn()
    .on('GET', '/api/v1/doctor/findings', {
      status: 500,
      error: { code: 'internal', message: 'the findings could not be read', details: [] },
    })
    .install(page);
  await page.goto('/doctor');
  await expect(page.getByText('Could not load the doctor findings.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('Jobs and Doctor are in the menu and no longer say they arrive later', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn(), [doneJob(1)])
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/doctor');
  await expect(page.getByText(/arrives in milestone/)).toHaveCount(0);
});

// LOOK41 (owner decision 20 Nov 2026, option 11 of CRSP211): one list with a result filter, a search box with focus,
// Up, Down, j and k through every control and row (CRSP521: the details panel is gone; Details opens the run page).
test('Jobs: the list starts with focus in the search box and the search narrows it', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/pool/jobs');
  const box = page.getByRole('textbox', { name: /Search/ });
  await expect(box).toBeFocused();
  const rows = page.locator('table.ds-table tbody tr[data-list-row]');
  await expect(rows.first()).toBeVisible();
  const all = await rows.count();
  expect(all).toBeGreaterThan(1);
  await page.keyboard.type('state:wait');
  await expect(rows).not.toHaveCount(all);
  await expect(rows.first()).toContainText('waiting');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('nothing-like-this-at-all');
  await expect(page.getByText(/Nothing matches/)).toBeVisible();
});

test('Jobs: Down, Up, j and k move from the search box through the filters to the rows', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/pool/jobs');
  await expect(page.getByRole('textbox', { name: /Search/ })).toBeFocused();
  const rows = page.locator('table.ds-table tbody tr[data-list-row]');
  await expect(rows.first()).toBeVisible();
  // After the search box come the Result choices (Down walks them), then the filter drop-downs, which keep
  // Up and Down for their own options (the keys of a select): Tab passes them. Then the rows, which Down, Up, `j` and
  // `k` walk.
  const walk = async (key: string, until: () => Promise<boolean>) => {
    for (let i = 0; i < 40 && !(await until()); i++) await page.keyboard.press(key);
    expect(await until()).toBe(true);
  };
  const rowIndex = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('tbody tr[data-list-row]')).findIndex(
        (r) => r === document.activeElement,
      ),
    );
  await walk('Tab', async () => (await rowIndex()) === 0);
  await walk('j', async () => (await rowIndex()) === 1);
  await walk('k', async () => (await rowIndex()) === 0);
  await walk('ArrowUp', async () => (await rowIndex()) === -1);
});

test('Pool and Analytics: the tabs are in one order', async ({ page }) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/pool');
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(await page.getByRole('tab').allTextContents()).toEqual([
    'Overview',
    'Live',
    'Queue Analysis',
    'Jobs',
    'Machines',
  ]);
  // LOOK173: Analytics has no tab row; its pages are reached from the landing's rows.
  await page.goto('/analytics');
  await expect(page.getByRole('heading', { level: 1, name: 'Analytics' })).toBeVisible();
  await expect(
    page.getByRole('group', { name: 'Range for all of Analytics' }),
  ).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);
});
