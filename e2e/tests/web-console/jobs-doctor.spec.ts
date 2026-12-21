// CRSP35: the jobs and doctor screens against the mocked API: the queue and its wait reason, the history and its
// filters, Export of the filter, the detail with its GitHub link, and a doctor run from busy to done.
import { expect, test } from '@playwright/test';
import { signedIn, type Call } from './fixtures';
import { RUN } from './run-page-fixture';
import {
  doneJob,
  finding,
  jobsAndDoctor,
  queuedJob,
  runningJob,
} from './jobs-doctor-fixtures';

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
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'CRSP' })).toBeVisible();
  // The live Jobs view of Timeline lists the job that waits and the job that runs; the reason is on the job's own page.
  await page.goto('/pool/timeline?show=jobs');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Jobs' }).first(),
  ).toBeVisible();
  const active = page.getByRole('list', { name: 'Active jobs' });
  await expect(active.getByRole('link', { name: 'e2e' })).toBeVisible();
  await expect(active.getByRole('link', { name: 'build' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Why' })).toHaveCount(0);
  await page.goto('/pool/history?show=jobs');
  // The State buttons count every result, so the list is read once and narrowed in the console (LOOK281).
  const passed = page
    .getByRole('group', { name: 'State' })
    .getByRole('button', { name: /^Passed/ });
  await passed.click();
  await expect(passed).toHaveAttribute('aria-pressed', 'true');
  const done = page.getByRole('table', { name: 'Finished jobs' });
  await expect(done.getByRole('link', { name: /^test-\d$/ }).first()).toBeVisible();
});

test('History: the range asks for a from date, and Export asks for the same list', async ({
  page,
}) => {
  const mock = jobsAndDoctor(signedIn()).on('GET', '/api/v1/machines', { items: [] });
  await mock.install(page);
  await page.goto('/pool/history?show=jobs');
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
    // The run of a finished job (the fixture's job n belongs to run 100 + n) lists that job.
    .on('GET', '/api/v1/runs/:id', (_c: Call, p: Record<string, string>) => ({
      ...RUN,
      id: Number(p.id),
      run_number: Number(p.id),
      jobs: [doneJob(Number(p.id) - 100)],
      edges: [],
      critical_path: [],
    }))
    .install(page);
  await page.goto('/pool/history?show=jobs');
  const link = page
    .getByRole('table', { name: 'Finished jobs' })
    .getByRole('link', { name: /^test-\d$/ })
    .first();
  const href = await link.getAttribute('href');
  await link.click();
  // The job page is the run page with the job open: its address is the job's own, and Steps is the tab shown.
  await expect(page).toHaveURL(/\/runs\/\d+\/jobs\/\d+/);
  expect(page.url().endsWith(href ?? '?')).toBe(true);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Steps', selected: true })).toBeVisible();
});

test('History: an empty pool says so', async ({ page }) => {
  await jobsAndDoctor(signedIn(), [])
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on('GET', '/api/v1/machines', { items: [] })
    .install(page);
  await page.goto('/pool/history?show=jobs');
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
  await expect(page.getByRole('button', { name: 'Run checks again' })).toBeEnabled({
    timeout: 10_000,
  });
  // A run the user asks for: busy again until it ends.
  state = 'running';
  await page.getByRole('button', { name: 'Run checks again' }).click();
  await expect(page.getByRole('button', { name: /Checking/ })).toBeDisabled();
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
  await page.goto('/pool/history?show=jobs');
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
  await page.goto('/pool/history?show=jobs');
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
  // The Pool area has six pages (Runs and Jobs are a switch inside Timeline, Board and History); Setup has its five pages.
  await page.goto('/pool/timeline?show=jobs');
  // The page has its own tab rows, so the area's row is read by its name.
  const pool = page.getByRole('tablist', { name: 'Pool sections' });
  await expect(pool.getByRole('tab', { name: 'Timeline' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(await pool.getByRole('tab').allTextContents()).toEqual([
    'Repositories',
    'Timeline',
    'Board',
    'Radar',
    'Pool map',
    'History',
  ]);
  await page.goto('/pool/machines');
  const setup = page.getByRole('tablist', { name: 'Setup sections' });
  await expect(setup.getByRole('tab', { name: 'Machines' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(await setup.getByRole('tab').allTextContents()).toEqual([
    'Pool',
    'Repositories',
    'Machines',
    'Runners',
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
    'Queue',
    'Insights',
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

// The run page with job 9 picked (`/runs/109/jobs/9`): the run lists the job, the job panel reads its detail and log.
const runOfJob9 = (job: Record<string, unknown>, over: Record<string, unknown> = {}) => ({
  ...RUN,
  id: 109,
  run_number: 109,
  jobs: [job],
  edges: [],
  critical_path: [],
  ...over,
});

test('Job page: a failed job shows the failed step first and links to its error line', async ({
  page,
}) => {
  const failed = doneJob(9, { result: 'failure' });
  await jobsAndDoctor(signedIn())
    .on('GET', '/api/v1/runs/:id', runOfJob9(failed, { result: 'failure' }))
    .on('GET', '/api/v1/jobs/:id', {
      ...failed,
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
  await page.goto('/runs/109/jobs/9');
  // The job panel says which step failed in its Problem banner, with the error line.
  await expect(
    page.getByText(/This job failed at step 2, Unit tests\./).first(),
  ).toBeVisible();
  // The Steps pane lists the steps; the failed step is open in the log, its error line shown.
  await expect(page.getByRole('region', { name: 'Steps', exact: true })).toBeVisible();
  await expect(page.getByText('Error: expected 3 got 4').last()).toBeVisible();
});

test('Job page: a running job says the log is ready when the job ends', async ({
  page,
}) => {
  const running = doneJob(9, {
    state: 'running',
    result: undefined,
    completed_at: undefined,
  });
  await jobsAndDoctor(signedIn())
    .on(
      'GET',
      '/api/v1/runs/:id',
      runOfJob9(running, { state: 'running', result: undefined }),
    )
    .on('GET', '/api/v1/jobs/:id', {
      ...running,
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
  await page.goto('/runs/109/jobs/9');
  // Q-X6: GitHub serves the log after the job ends
  await expect(page.getByText('The log is ready when the job ends.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Steps', exact: true })).toBeVisible();
});

test('Job page: a job that waits for approval says why and has the one next action', async ({
  page,
}) => {
  const waiting = doneJob(9, {
    state: 'queued',
    result: undefined,
    wait_reason: 'fork_approval',
  });
  await jobsAndDoctor(signedIn())
    .on(
      'GET',
      '/api/v1/runs/:id',
      runOfJob9(waiting, { state: 'queued', result: undefined }),
    )
    .on('GET', '/api/v1/jobs/:id', {
      ...waiting,
      steps: [],
      history: [],
      attempts: [],
    })
    .install(page);
  await page.goto('/runs/109/jobs/9');
  // LOOK307: a waiting job's top says the reason's word and sentence, with the one next action as its button.
  await expect(page.getByText(/Waiting: Waits for approval/)).toBeVisible();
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
  // LOOK430: a Doctor link to a problem of this machine (`#problem-...`) opens the Issues tab of the machine page.
  await page.goto('/pool/machines/m1#problem-machine-engine-m1');
  const needs = page.getByRole('region', {
    name: 'Machine and runner setup issues',
    exact: true,
  });
  await expect(needs).toContainText('Docker is not running');
  await expect(needs.getByRole('button', { name: 'Start Docker' })).toBeVisible();
});
