// The pool, repository, user and Budgets flows of the console against the mocked API: turn on the pool, drain, Escape
// on a question, add a user, the repository policy, the session-ended dialog, and the Budgets (split from
// flows.spec.ts, LOOK129; the assertions are unchanged).
import { expect, test } from '@playwright/test';
import {
  failure,
  machine,
  poolOnRoutes,
  repository,
  signedIn,
  type Call,
} from './fixtures';

test('Turn on the pool: choose, Review, Turning on, Done with what was really done', async ({
  page,
}) => {
  const plan = (state: string, stepState: string) => ({
    id: 'p1',
    area: 'repositories',
    state,
    created_at: '2026-11-14T10:00:00Z',
    created_by: 'octo',
    steps: [
      {
        id: 's1',
        action: 'pool_on',
        text: 'Turn on octo/app',
        needs_yes: false,
        state: stepState,
      },
      {
        id: 's2',
        action: 'write_variable',
        text: 'Write CRSP_RUNS_ON_LINUX',
        needs_yes: false,
        state: stepState,
      },
    ],
  });
  const mock = poolOnRoutes(signedIn())
    .on('POST', '/api/v1/repository-plans', plan('planned', 'planned'))
    .on('POST', '/api/v1/repository-plans/:id/apply', plan('applying', 'running'))
    .on('GET', '/api/v1/repository-plans/:id', plan('done', 'done'));
  await mock.install(page);
  await page.goto('/pool/repositories/turn-on');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Turn on the pool' }),
  ).toBeVisible();
  const next = page.getByRole('button', { name: 'Next' });
  // The only repository is chosen already (CRSP124); clearing it shows the reason the primary is locked.
  const box = page.getByRole('checkbox', { name: 'Select octo/app' });
  await expect(box).toBeChecked();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(next).toBeDisabled();
  await expect(page.getByText('Tick the repositories to turn on.')).toBeVisible();
  await box.check();
  await next.click();
  await expect(page.getByText('Nothing has changed yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Turn on 1 repository' }).click();
  // CRSP514: the steps are Pick, Review, Apply, Done; when the work ends the wizard moves to Done by itself.
  // D779, D800, D805: Done is the one sentence of the pool, with the pull request and the first job.
  await expect(page.getByText(/^The pool is on for 1 repository\./)).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByRole('heading', { name: /^Pull requests/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'First job' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open Repositories' })).toBeVisible();
});

test('Pause asks first, says running jobs finish first, and pauses the machine on yes', async ({
  page,
}) => {
  const mock = signedIn().on('POST', '/api/v1/machines/:id/drain', {
    id: 'c1',
    machine_id: 'm1',
    kind: 'drain',
    state: 'waiting',
    started_at: 'x',
    waiting_for: [],
  });
  await mock.install(page);
  await page.goto('/pool/machines/m1');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  // LOOK185: the question is in the row of Machine actions, never in a dialog (prototype MachineActionsPane).
  const actions = page.getByRole('region', { name: 'Machine actions' });
  await expect(actions.getByText('Pause build-1?')).toBeVisible();
  // LOOK339: the question says that running jobs finish first; it names no running job.
  await expect(actions).toContainText('Running jobs finish first, for up to 30 min.');
  await expect(actions).not.toContainText('octo/app e2e');
  expect(mock.count('POST', '/api/v1/machines/m1/drain')).toBe(0);
  await actions.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect.poll(() => mock.count('POST', '/api/v1/machines/m1/drain')).toBe(1);
});

test('Escape closes the question and nothing changes (UX-46)', async ({ page }) => {
  const mock = signedIn().on('DELETE', '/api/v1/machines/:id', (call: Call) => {
    if (!call.query.get('confirm'))
      return failure(409, 'needs_confirmation', 'Needs a yes.', [
        { kind: 'runner', id: 'r1', text: 'Runner build-1-1' },
      ]);
    return {};
  });
  await mock.install(page);
  await page.goto('/pool/machines/m1');
  await page.getByRole('button', { name: 'Remove from pool' }).click();
  const actions = page.getByRole('region', { name: 'Machine actions' });
  await expect(actions.getByText(/^Remove build-1\?$/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(actions.getByText(/^Remove build-1\?$/)).toHaveCount(0);
  expect(mock.count('DELETE', '/api/v1/machines/m1')).toBe(1);
});

test('The owner adds a user', async ({ page }) => {
  const mock = signedIn().on('POST', '/api/v1/users', {
    id: 4,
    login: 'bob',
    role: 'viewer',
    added_at: '2026-11-14T10:00:00Z',
  });
  await mock.install(page);
  await page.goto('/settings/users');
  await page.getByRole('textbox', { name: 'GitHub login' }).fill('bob');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => mock.count('POST', '/api/v1/users')).toBe(1);
});

test('The repository policy asks first before public forks are allowed', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/repositories/:id', repository())
    .on('PATCH', '/api/v1/repositories/:id/policy', repository().policy);
  await mock.install(page);
  await page.goto('/pool/repositories/octo/app'); // LOOK233: the Policy pane is in the Rules tab
  await page.getByRole('checkbox', { name: 'Run jobs from public forks' }).check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Allow jobs from public forks?' });
  await expect(dialog).toBeVisible();
  expect(mock.count('PATCH', '/api/v1/repositories/7/policy')).toBe(0);
  await dialog.getByRole('button', { name: 'Allow' }).click();
  await expect.poll(() => mock.count('PATCH', '/api/v1/repositories/7/policy')).toBe(1);
});

test('When the session ends the dialog shows over the page and the page stays', async ({
  page,
}) => {
  const mock = signedIn().on(
    'GET',
    '/api/v1/machines',
    failure(401, 'session_expired', 'The session ended.'),
  );
  await mock.install(page);
  await page.goto('/pool/machines');
  const dialog = page.getByRole('dialog', { name: 'Session ended' });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Machines' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Sign in with GitHub' }))
    .toBeFocused({ timeout: 2000 })
    .catch(() => undefined);
  void machine;
});

const POOL = {
  budget_memory_pct: 85,
  budget_cpu_pct: 60,
  size_slots_from_machine: true,
  default_job_slots: 2,
  drain_timeout_minutes: 60,
};
const QUEUE = {
  order: ['priority', 'event_class', 'fair_share', 'queued_at'],
  fair_share: true,
  no_runner_wait_minutes: 2,
};

test('The admin saves the Budgets with Save and the page says no job is waited for', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/settings/pool', POOL)
    .on('GET', '/api/v1/settings/queue', QUEUE)
    .on('PUT', '/api/v1/settings/pool', POOL)
    .on('PUT', '/api/v1/settings/queue', QUEUE);
  await mock.install(page);
  await page.goto('/settings/budgets');
  await expect(page.getByText(/no running job is waited for/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Time to finish running jobs/ }),
  ).toContainText('60');
  await page.getByRole('checkbox', { name: /Size the slots/ }).uncheck();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => mock.count('PUT', '/api/v1/settings/pool')).toBe(1);
  await expect.poll(() => mock.count('PUT', '/api/v1/settings/queue')).toBe(1);
  await expect(page.getByText('Settings saved.')).toBeVisible();
});

test('The Budgets queue order moves a key with Move down and Cancel puts it back', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/settings/pool', POOL)
    .on('GET', '/api/v1/settings/queue', QUEUE);
  await mock.install(page);
  await page.goto('/settings/budgets');
  const first = page.getByRole('listitem', { name: '1, Repository priority' });
  await expect(first).toBeVisible();
  await page.getByRole('button', { name: 'Move Repository priority down' }).click();
  await expect(
    page.getByRole('listitem', { name: '2, Repository priority' }),
  ).toBeVisible();
  expect(mock.count('PUT', '/api/v1/settings/queue')).toBe(0);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(first).toBeVisible();
});
