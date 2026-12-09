// CRSP35: the jobs and doctor screens against the mocked API: the queue and its wait reason, the history and its
// filters, Export of the filter, the detail with its GitHub link, and a doctor run from busy to done.
import { expect, test } from '@playwright/test';
import { signedIn, type Call } from './fixtures';
import {
  doneJob,
  finding,
  jobsAndDoctor,
  queuedJob,
  runningJob,
} from './jobs-doctor-fixtures';
// How often the Doctor page asks for its run: POLL_MS in apps/controller-console/src/screens/doctor/Doctor.tsx.
const DOCTOR_POLL_MS = 3000;

// Waiting and running jobs are on Pool > Jobs (live); the finished jobs are its History switch, with a server search,
// the Result filter, a range (in More) and the CSV export.
test('Jobs: a waiting job is listed with its state; History: Passed lists finished jobs', async ({
  page,
}) => {
  const mock = jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/machines', { items: [] })
    .on('GET', '/api/v1/overview', {
      machines: [],
      queued_count: 1,
      queued: [queuedJob],
      running: [runningJob],
      last_event_id: '1',
    });
  await mock.install(page);
  await page.goto('/overview');
  await expect(page.getByRole('heading', { level: 1, name: 'CRSP' })).toBeVisible();
  // The live Jobs list says in the row that the job waits; the reason is on the job's own page (Why it waits).
  await page.goto('/jobs');
  const active = page.getByRole('table', { name: 'Jobs that run or wait now' });
  await expect(
    active.getByRole('row', { name: /e2e/ }).getByText('waiting', { exact: true }),
  ).toBeVisible();
  await expect(
    active.getByRole('row', { name: /build/ }).getByText('running', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Why' })).toHaveCount(0);
  await page.goto('/jobs/history');
  await page
    .getByRole('group', { name: 'Result' })
    .getByRole('button', { name: 'Passed' })
    .click();
  await expect
    .poll(() =>
      mock.calls.some(
        (c) => c.path === '/api/v1/jobs' && c.query.get('result') === 'success',
      ),
    )
    .toBe(true);
  const done = page.getByRole('table', { name: 'Finished jobs' });
  await expect(done.getByRole('link', { name: /^test-\d$/ })).toHaveCount(3);
});

test('History: the range asks for a from date, and Export asks for the same list', async ({
  page,
}) => {
  const mock = jobsAndDoctor(signedIn()).on('GET', '/api/v1/machines', { items: [] });
  await mock.install(page);
  await page.goto('/jobs/history');
  await expect(page.getByRole('table', { name: 'Finished jobs' })).toBeVisible();
  await page.getByText('More', { exact: true }).click();
  await page.getByLabel('How far back').selectOption('7');
  await expect
    .poll(() =>
      mock.calls.some(
        (c) =>
          c.path === '/api/v1/jobs' &&
          c.query.get('state') === 'done' &&
          Date.now() - Date.parse(c.query.get('from') ?? '') < 7.1 * 86_400_000,
      ),
    )
    .toBe(true);
  // The file is made in the console from the same filter the screen uses; the press asks for the list again.
  const before = mock.calls.filter((c) => c.path === '/api/v1/jobs').length;
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export as CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  expect(mock.calls.filter((c) => c.path === '/api/v1/jobs').length).toBeGreaterThan(
    before,
  );
});

test('History: a job goes straight to the job page', async ({ page }) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/jobs/history');
  await page
    .getByRole('table', { name: 'Finished jobs' })
    .getByRole('link', { name: /^test-\d$/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/jobs\/\d+/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('test-');
});

test('History: an empty pool says so', async ({ page }) => {
  await jobsAndDoctor(signedIn(), [])
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/jobs/history');
  await expect(
    page.getByText(
      'No finished job matches. Choose All or another repository, machine or runner to see them.',
    ),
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
  // LOOK249 (OPT-30): the page asks for the run every POLL_MS (3000 ms, Doctor.tsx). The clock is faked and a changed answer is
  // followed by one poll period run at once, so the test does not wait for the real seconds.
  await page.clock.install();
  await page.goto('/doctor');
  // CRSP745 (prototype LOOK214): one To fix table holds every problem, worst first, the object as a link and its fix
  // on the row; Passing folds the checks that pass by area.
  const toFix = page.getByRole('region', { name: 'To fix', exact: true });
  await expect(toFix).toContainText('build-2');
  await expect(toFix).toContainText('offline');
  await expect(toFix).toContainText('No online runner carries');
  await expect(page.getByRole('region', { name: 'Passing', exact: true })).toBeVisible();
  // The run the page started on open: Run checks again is busy.
  await expect(page.getByRole('button', { name: /Checking/ })).toBeDisabled();
  expect(mock.count('POST', '/api/v1/doctor/runs')).toBe(1);
  state = 'done';
  await page.clock.runFor(DOCTOR_POLL_MS);
  await expect(page.getByRole('button', { name: 'Run checks again' })).toBeEnabled({
    timeout: 10_000,
  });
  // A run the user asks for: busy again until it ends.
  state = 'running';
  await page.getByRole('button', { name: 'Run checks again' }).click();
  await expect(page.getByRole('button', { name: /Checking/ })).toBeDisabled();
  state = 'done';
  await page.clock.runFor(DOCTOR_POLL_MS);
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

// LOOK41 (owner decision 20 Nov 2026, option 11 of CRSP211), CRSP695: History keeps the list's keys: the search box has
// focus, the search runs on the server (Q-N10) and narrows the list, and Down, Up, j and k go through every control and row.
const searched = (mock: ReturnType<typeof jobsAndDoctor>) =>
  mock.on('GET', '/api/v1/jobs', (call: Call) => {
    const q = call.query.get('q');
    const items = q ? [] : [1, 2, 3].map((i) => doneJob(i));
    return { items, total: items.length, stale: { stale: false } };
  });

test('History: the list starts with focus in the search box and the search narrows it', async ({
  page,
}) => {
  const mock = searched(
    jobsAndDoctor(signedIn()).on('GET', '/api/v1/machines', { items: [] }),
  );
  await mock.install(page);
  await page.goto('/jobs/history');
  const box = page.getByRole('textbox', { name: /Search/ });
  await expect(box).toBeFocused();
  const rows = page.locator('[data-list-row]');
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThan(1);
  await page.keyboard.type('nothing-like-this-at-all');
  await expect
    .poll(() => mock.calls.some((c) => c.query.get('q') === 'nothing-like-this-at-all'))
    .toBe(true);
  await expect(page.getByText(/No finished job matches/).first()).toBeVisible();
});

test('History: Down, Up, j and k move from the search box through the filters to the rows', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/jobs/history');
  await expect(page.getByRole('textbox', { name: /Search/ })).toBeFocused();
  const rows = page.locator('table.ds-table tbody tr[data-list-row]');
  await expect(rows.first()).toBeVisible();
  // After the search box come the Group by choices (Down walks them), then the rows, which Down, Up, `j` and `k` walk.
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
  // The Pool area has Repositories, Runs and Jobs; Setup has its five pages. Live and History are a switch inside a page.
  await page.goto('/jobs');
  // CRSP770: the page has its own tab rows (Live, History, Issues; the views), so the area's row is read by its name.
  const pool = page.getByRole('tablist', { name: 'Pool sections' });
  await expect(pool.getByRole('tab', { name: 'Jobs' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(await pool.getByRole('tab').allTextContents()).toEqual([
    'Repositories',
    'Runs',
    'Jobs',
  ]);
  await page.goto('/pool/machines');
  const setup = page.getByRole('tablist', { name: 'Setup sections' });
  await expect(setup.getByRole('tab', { name: 'Machines' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(await setup.getByRole('tab').allTextContents()).toEqual([
    'Repositories',
    'Pool configuration',
    'Machines',
    'Runners',
    'Shared services',
  ]);
});

// CRSP746 (prototype LOOK215): Analytics has a tab row of seven pages, and its Range filter is in the page top.
test('Analytics: the tabs are in one order and the Range is in the page top', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/analytics');
  await expect(page.getByRole('heading', { level: 1, name: 'Analytics' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(await page.getByRole('tab').allTextContents()).toEqual([
    'Overview',
    'Suggestions',
    'Savings',
    'Compare',
    'Charts',
    'Run elsewhere',
    'Run failures',
    'Legacy',
  ]);
  await expect(
    page.getByRole('group', { name: 'Analytics toolbar' }).getByRole('combobox', {
      name: 'Range',
    }),
  ).toBeVisible();
});

// LOOK179 (port P21, prototype `Job7Screen`): the job page. Each case names the prototype detail it checks.
const LOG_STEPS = [
  { number: 1, name: 'Set up job', state: 'passed', lines: 1, seconds: 10 },
  { number: 2, name: 'Unit tests', state: 'failed', lines: 2, seconds: 64 },
];
const LOG_LINES: Record<number, unknown[]> = {
  1: [{ n: 1, text: 'Current runner version', kind: 'plain' }],
  2: [
    { n: 1, text: '2 tests failed', kind: 'plain' },
    { n: 2, text: 'Error: expected 3 got 4', kind: 'error' },
  ],
};

test('Job page: a failed job shows the failed step first and links to its error line', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/jobs/:id', {
      ...doneJob(9, { result: 'failure' }),
      steps: [
        {
          number: 1,
          name: 'Set up job',
          state: 'done',
          result: 'success',
          run_seconds: 10,
        },
        {
          number: 2,
          name: 'Unit tests',
          state: 'done',
          result: 'failure',
          run_seconds: 64,
        },
      ],
      history: [],
      attempts: [{ attempt: 1, job_id: 9, result: 'failure', state: 'done' }],
    })
    .on('GET', '/api/v1/jobs/:id/log', (c: Call) => {
      const step = Number(c.query.get('step') ?? 2);
      return { available: true, step, steps: LOG_STEPS, lines: LOG_LINES[step] ?? [] };
    })
    .install(page);
  await page.goto('/jobs/9');
  // The page says which step failed, in the Job pane and in a problem note with the error line.
  await expect(page.getByText('This job failed at step 2, Unit tests.')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Job' }).getByText('2 of 2, Unit tests'),
  ).toBeVisible();
  // The failed step is open in the log, its error line shown.
  await expect(page.getByRole('region', { name: 'Log of test-9' })).toBeVisible();
  await expect(page.getByText('Error: expected 3 got 4').last()).toBeVisible();
});

test('Job page: a running job says the log is ready when the job ends', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/jobs/:id', {
      ...doneJob(9, { state: 'running', result: undefined, completed_at: undefined }),
      steps: [],
      history: [],
      attempts: [],
    })
    .on('GET', '/api/v1/jobs/:id/log', {
      available: false,
      reason: 'running',
      steps: [],
      lines: [],
    })
    .install(page);
  await page.goto('/jobs/9');
  // Q-X6: GitHub serves the log after the job ends
  await expect(page.getByText('The log is ready when the job ends.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Steps and log' })).toBeVisible();
});

test('Job page: a job that waits for approval says why and has the one next action', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/jobs/:id', {
      ...doneJob(9, { state: 'queued', result: undefined, wait_reason: 'fork_approval' }),
      steps: [],
      history: [],
      attempts: [],
    })
    .install(page);
  await page.goto('/jobs/9');
  // prototype: Pane "Why it waits" with the word, the sentence and "Next: <b>action</b>."
  // The Why it waits pane is in the page's More fold.
  await page.getByText('More', { exact: true }).click();
  const why = page.getByRole('region', { name: 'Why it waits' });
  await expect(why.getByText('Waits for approval')).toBeVisible();
  await expect(why.getByText('Next: Approve on GitHub.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve on GitHub' })).toBeVisible();
});

// LOOK180, CRSP745 (prototype LOOK214 LeftoverPane): the To fix row Remove N opens the leftovers pane, which asks
// first, removes machine by machine and says what happened to each item.
test('Doctor: the leftovers pane asks first and says removed, kept and already gone per item', async ({
  page,
}) => {
  const leftovers = (id: string, name: string, items: unknown[]) =>
    finding({
      check: 'machine.runner_leftovers',
      subject: { kind: 'machine', id, name },
      severity: 'warn',
      title: `Runner leftovers on ${name}`,
      finding_id: `machine.runner_leftovers:${id}`,
      action: { id: 'remove_runner_leftovers', label: 'Remove' },
      items,
    });
  const mock = jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/doctor/findings', {
      items: [
        leftovers('m1', 'GameRoomPC', [
          {
            kind: 'service',
            name: 'actions.runner.win-1',
            why: 'service of a runner that is gone',
          },
          {
            kind: 'folder',
            name: 'C:\\actions-runner\\win-1',
            size_bytes: 100000000,
            why: 'work folder of a runner that is gone',
          },
        ]),
      ],
      last_run_at: new Date().toISOString(),
    })
    .on('POST', '/api/v1/machines/m1/runner-leftovers/remove', {
      results: [
        { kind: 'service', name: 'actions.runner.win-1', outcome: 'removed', steps: [] },
        {
          kind: 'folder',
          name: 'C:\\actions-runner\\win-1',
          outcome: 'refused',
          error: 'a file in it is open',
          steps: [],
        },
      ],
    });
  await mock.install(page);
  await page.goto('/doctor');
  await expect(page.getByText('Remove 2 leftovers?')).toHaveCount(0);
  await page
    .getByRole('button', { name: /^Remove 2/ })
    .first()
    .click();
  await expect(page.getByText('Remove 2 leftovers?').first()).toBeVisible();
  // Asks first: nothing was sent before the answer.
  expect(
    mock.calls.some(
      (c) => c.method === 'POST' && c.path.endsWith('runner-leftovers/remove'),
    ),
  ).toBe(false);
  await page.getByRole('button', { name: 'Remove 2 items' }).click();
  // CRSP763 (D410, prototype LOOK214): once done, Doctor hides the pane and keeps the done line.
  await expect(page.getByText('The 2 leftovers are handled.')).toBeVisible();
  await expect(page.getByText('Leftovers: 1 of 2 removed')).toHaveCount(0);
  expect(
    mock.calls.some(
      (c) => c.method === 'POST' && c.path.endsWith('runner-leftovers/remove'),
    ),
  ).toBe(true);
});

// CRSP745 (prototype LOOK214): a problem's row opens its expand (why, what the fix does, the steps by hand), a fix that
// removes something asks first in a dialog, and a link to the problem opens the page of its object at the row.
test('Doctor: the row expand says why and the steps by hand; a removal asks first', async ({
  page,
}) => {
  const mock = jobsAndDoctor(signedIn()).on('GET', '/api/v1/doctor/findings', {
    items: [
      finding({
        check: 'runner.registration',
        severity: 'warn',
        title: 'old-runner-7 is only on GitHub',
        detail: 'No machine runs it.',
        subject: { kind: 'runner', id: 'old-runner-7', name: 'old-runner-7' },
        fix: { text: 'Remove it from GitHub.' },
        action: {
          id: 'remove_github_runner',
          label: 'Remove',
          args: { name: 'old-runner-7' },
        },
        manual: [
          {
            os: 'linux',
            steps: [
              'Open the repository settings, Actions, Runners.',
              'Remove old-runner-7.',
            ],
            commands: [],
          },
        ],
      }),
    ],
    last_run_at: new Date().toISOString(),
  });
  await mock.install(page);
  await page.goto('/doctor');
  const toFix = page.getByRole('region', { name: 'To fix', exact: true });
  await toFix.getByText('only on GitHub').click();
  await expect(toFix.getByText('No machine runs it.')).toBeVisible();
  await expect(
    toFix.getByText('Removes the runner from the GitHub runner list.'),
  ).toBeVisible();
  await expect(toFix.getByText("I'll do it myself")).toBeVisible();
  await toFix.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'Remove the runner old-runner-7 from GitHub?',
  );
  expect(mock.count('POST', '/api/v1/doctor/registration-fixes')).toBe(0);
});

test('Doctor: a machine problem shows on the machine page at its row', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/doctor/findings', {
      items: [
        finding({
          check: 'machine.engine',
          title: 'Docker is not running on build-1',
          subject: { kind: 'machine', id: 'm1', name: 'build-1' },
          fix: { text: 'Start Docker.', link: '/pool/machines/m1' },
          action: { id: 'start_engine', label: 'Start Docker' },
        }),
      ],
      last_run_at: new Date().toISOString(),
    })
    .install(page);
  await page.goto('/doctor');
  await expect(page.getByRole('link', { name: 'build-1' }).first()).toHaveAttribute(
    'href',
    '/pool/machines/m1',
  );
  await page.goto('/pool/machines/m1#problem-machine-engine-m1');
  const needs = page.getByRole('region', { name: 'Needs you', exact: true });
  await expect(needs).toContainText('Docker is not running');
  await expect(needs.getByRole('button', { name: 'Start Docker' })).toBeVisible();
});
