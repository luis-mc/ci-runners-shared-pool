// The machine flows of the console against the mocked API: add a machine, Agent recovery, delete runners, runner
// isolation, and Images and caches (split from flows.spec.ts, LOOK129; the assertions are unchanged).
import { expect, test } from '@playwright/test';
import {
  cache,
  failure,
  needingRecovery,
  openFolds,
  runner,
  signedIn,
  type Call,
} from './fixtures';

const join = (state: string, extra: object = {}) => ({
  id: 'j1',
  state,
  created_at: '2026-11-14T10:00:00Z',
  expires_at: '2099-11-14T10:15:00Z',
  ...extra,
});

test('Add a machine: Review, Joining with a one-time code, then Done with the machine', async ({
  page,
}) => {
  let joined = false;
  const mock = signedIn()
    .on('GET', '/api/v1/install-command', {
      controller_address: 'https://controller:8460',
      agent_port: 8461,
      cert_sha256: 'ab',
      items: [
        { os: 'linux', command: 'curl -fsSL https://controller:8460/install | sh' },
      ],
    })
    .on('POST', '/api/v1/join-codes', {
      code: 'ABCD-1234',
      join_code: join('waiting'),
      commands: {
        controller_address: 'x',
        agent_port: 1,
        cert_sha256: 'x',
        items: [{ os: 'linux', command: 'curl ... --code ABCD-1234' }],
      },
    })
    .on('GET', '/api/v1/join-codes/:id', () =>
      joined ? join('joined', { machine_id: 'm1' }) : join('waiting'),
    );
  await mock.install(page);
  await page.goto('/pool/machines/add');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Add a machine' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Nothing has changed yet.')).toBeVisible();
  // RES3, LOOK186: Review says what comes next; the command with the join code shows only after Get the command (the code is made on press).
  await expect(page.getByText('Next you get one command')).toBeVisible();
  await page.getByRole('button', { name: 'Get the command' }).click();
  await expect(page.getByLabel('Join command')).toContainText('--code ABCD-1234');
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  // The primary is busy and says so; the code is never in the address (R6.4).
  await expect(page.locator('[data-primary][aria-busy="true"]')).toBeDisabled();
  expect(page.url()).not.toContain('ABCD-1234');
  joined = true;
  await expect(page.getByText('The machine joined the pool.')).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByText('build-1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open Machines' })).toBeVisible();
});

test('Add a machine: Stop withdraws the code and the wizard still ends at Done', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/install-command', {
      controller_address: 'x',
      agent_port: 1,
      cert_sha256: 'x',
      items: [{ os: 'linux', command: 'curl x' }],
    })
    .on('POST', '/api/v1/join-codes', {
      code: 'ABCD-1234',
      join_code: join('waiting'),
      commands: {
        controller_address: 'x',
        agent_port: 1,
        cert_sha256: 'x',
        items: [{ os: 'linux', command: 'curl x --code ABCD-1234' }],
      },
    })
    .on('GET', '/api/v1/join-codes/:id', join('waiting'))
    .on('DELETE', '/api/v1/join-codes/:id', undefined);
  await mock.install(page);
  await page.goto('/pool/machines/add');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Get the command' }).click();
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByText(/The join code is withdrawn/)).toBeVisible();
  expect(mock.count('DELETE', '/api/v1/join-codes/j1')).toBe(1);
  await expect(page.getByRole('button', { name: 'Start again' })).toBeVisible();
});

test('Agent recovery: the state is shown, Recover is locked while it runs, then the result is shown', async ({
  page,
}) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((r) => (release = r));
  const mock = signedIn()
    .on('GET', '/api/v1/machines', { items: [needingRecovery()] })
    .on('GET', '/api/v1/machines/:id', needingRecovery())
    .on('POST', '/api/v1/machines/:id/recovery', async () => {
      await held;
      return undefined;
    });
  await mock.install(page);
  await page.goto('/pool/machines');
  await expect(page.getByRole('row', { name: /build-1/ })).toContainText(
    /needs recovery/i,
  );
  await page.getByRole('link', { name: 'build-1' }).click();
  const section = page.getByRole('region', { name: 'Recovery' });
  await expect(section).toContainText('0.1.0');
  await expect(section).toContainText('0.3.0');
  await section.getByRole('button', { name: 'Recover' }).click();
  await expect(section.getByRole('button', { name: 'Recovering' })).toBeDisabled();
  expect(mock.count('POST', '/api/v1/machines/m1/recovery')).toBe(1);
  release();
  await expect(section).toContainText('Recovery is ready');
  await expect(section.getByRole('button', { name: 'Recover' })).toBeDisabled();
});

test('Remove runners names each runner and its job, then removes with the yes', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/runners', {
      items: [
        runner({
          state: 'busy',
          current_job: {
            id: 9,
            repository: 'octo/app',
            run_id: 1,
            run_attempt: 1,
            github_job_id: 1,
            job_name: 'e2e',
            labels: [],
            state: 'running',
          },
        }),
      ],
    })
    .on('DELETE', '/api/v1/runners/:id', runner());
  await mock.install(page);
  await page.goto('/pool/runners');
  await page.getByRole('checkbox', { name: 'Select crsp-linux-1' }).check();
  await page.getByRole('button', { name: 'Remove 1 runner' }).click();
  const dialog = page.getByRole('dialog', { name: 'Remove these runners?' });
  await expect(dialog).toContainText('Runner crsp-linux-1');
  await expect(dialog).toContainText('octo/app e2e');
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect.poll(() => mock.count('DELETE', '/api/v1/runners/r1')).toBe(1);
});

test('Runners show their isolation in words', async ({ page }) => {
  await signedIn().install(page);
  await page.goto('/pool/runners');
  await expect(
    page.getByRole('cell', { name: 'persistent', exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.locator('[title*="persistent, state kept between jobs"]').first(),
  ).toBeAttached();
});

test('Images and caches opens from the menu and says that there are no images yet', async ({
  page,
}) => {
  const mock = signedIn().on('GET', '/api/v1/settings', {});
  await mock.install(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Setup', exact: true }).click();
  // LOOK187: Images and caches is a page under the Shared services tab (prototype ImagesScreen), with Caches as a pane.
  await page.getByRole('tab', { name: 'Shared services', exact: true }).click();
  await page.getByRole('link', { name: 'Images', exact: true }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Images and caches' }),
  ).toBeVisible();
  await expect(page.getByText(/Each machine keeps an image/)).toBeVisible();
  await openFolds(page);
  // A cache is one status row (prototype ImagesScreen): its name and size, the machine it is on, and Clear.
  const row = page.getByText('Tool cache of crsp-linux-1: 3.2 GB');
  await expect(row).toBeVisible();
  await expect(page.getByText('On build-1.')).toBeVisible();
});

test('Wipe a cache asks first, names the cache, its size and the job, and wipes on yes', async ({
  page,
}) => {
  let wiping = false;
  const mock = signedIn()
    .on('GET', '/api/v1/caches', () => ({
      items: [cache(wiping ? { state: 'wiping', waiting_for: ['octo/app e2e'] } : {})],
    }))
    .on('POST', '/api/v1/caches/:id/wipe', (call: Call) => {
      if (!call.query.get('confirm'))
        return failure(409, 'needs_confirmation', 'Needs a yes.', [
          { kind: 'cache', id: 'c1', text: 'Tool cache of crsp-linux-1, 3.2 GB' },
          { kind: 'job', id: '9', text: 'octo/app e2e' },
        ]);
      wiping = true;
      return cache({ state: 'wiping', waiting_for: ['octo/app e2e'] });
    });
  await mock.install(page);
  await page.goto('/pool/shared/images');
  await openFolds(page);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Clear Tool cache of crsp-linux-1?' });
  await expect(dialog).toContainText('Tool cache of crsp-linux-1, 3.2 GB');
  await expect(dialog).toContainText('octo/app e2e');
  expect(mock.calls.filter((c) => c.query.get('confirm')).length).toBe(0);
  await dialog.getByRole('button', { name: 'Clear' }).click();
  await expect
    .poll(() => mock.calls.filter((c) => c.query.get('confirm') === 'true').length)
    .toBe(1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clearing' })).toBeDisabled();
  await expect(page.getByRole('region', { name: 'Running work' })).toContainText(
    'Wiping Tool cache of crsp-linux-1, waiting for octo/app e2e',
  );
});
