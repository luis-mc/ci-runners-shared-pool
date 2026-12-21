// The machine flows of the console against the mocked API: add a machine, Agent recovery, delete runners, runner
// isolation, and Images and caches (split from flows.spec.ts, LOOK129; the assertions are unchanged).
import { expect, test } from '@playwright/test';
import { cache, failure, needingRecovery, runner, signedIn, type Call } from './fixtures';

const found = {
  id: 'f1',
  name: 'win-vm',
  address: '192.168.1.20',
  os: 'windows',
  arch: 'x64',
  join: 'none',
};

const scan = {
  id: 's1',
  state: 'done',
  network: '192.168.1.0/24',
  scanned: 254,
  total: 254,
  found: [found],
  skipped: 0,
  source: { kind: 'controller' },
};

const link = (state: string, extra: object = {}) => ({
  id: 'l1',
  code: 'ABC-2MD',
  url: 'https://controller:8460/add/ABC-2MD',
  name: 'win-vm',
  os: 'windows',
  expires_at: '2099-11-14T10:15:00Z',
  fingerprint: 'ab',
  state,
  progress: state === 'joined' ? 'ready' : 'waiting',
  ...extra,
});

// LOOK461 (D821): what crsp suggests for the machine that joined (Runners step).
const proposal = (state: string) => ({
  machine_id: 'm1',
  machine_name: 'win-vm',
  state,
  share_pct: 50,
  budget: { cpus: 8, memory_gb: 16 },
  lines: [
    {
      id: 'linux-container',
      system: 'linux',
      kind: 'ephemeral',
      how: 'Container per job (Docker)',
      available: true,
      why: 'Docker answers. Each Linux job gets its own container.',
      max: 24,
      up_to: true,
      suggested: { count: 1, size: 'medium', cap: '' },
      made: { count: state === 'approved' ? 1 : 0, size: 'medium', cap: '' },
    },
  ],
  learned: {
    classes: [{ id: 'normal', cpus: 2, gb: 4 }],
    typical: { linux: { cpus: 2, gb: 4 }, windows: { cpus: 4, gb: 8 } },
  },
});

// LOOK439 (D794, D806, D807): Add a machine finds the machine first (a scan), Pick goes on to the link, and the join folds into the table.
const addMachineMock = (linkNow: () => object) =>
  signedIn()
    .on('GET', '/api/v1/machines', { items: [] })
    .on('GET', '/api/v1/settings/network-scan', { enabled: true })
    .on('POST', '/api/v1/network-scan', scan)
    .on('GET', '/api/v1/network-scan/:id', scan)
    .on('GET', '/api/v1/network-scan/ignored', { items: [] })
    .on('GET', '/api/v1/join-plan', {
      installer: { system: 'windows', arch: 'x64', version: '1.0.0', file: 'crsp-agent' },
      actions: ['Install the agent'],
      runner_types: ['windows'],
      controller: { name: 'ctl', address: 'controller:8461', fingerprint: 'ab' },
    })
    .on('POST', '/api/v1/machine-setups', {
      id: 'su1',
      machine_id: 'm1',
      machine_name: 'win-vm',
      phase: 'ready',
      items: [],
    })
    .on('POST', '/api/v1/machine-checks', {
      id: 'ck1',
      machine_id: 'm1',
      state: 'running',
      rows: [],
      job: { repo: 'octo/app', workflow: 'check', to: 'win-vm' },
    })
    .on('GET', '/api/v1/machine-checks/:id', {
      id: 'ck1',
      machine_id: 'm1',
      state: 'passed',
      rows: [],
      job: { repo: 'octo/app', workflow: 'check', to: 'win-vm' },
    })
    .on('GET', '/api/v1/machines/:id/runner-proposal', proposal('pending'))
    .on('POST', '/api/v1/machines/:id/runner-proposal/make', proposal('approved'))
    .on('POST', '/api/v1/join-links', () => linkNow())
    .on('GET', '/api/v1/join-links/:id', () => linkNow());

test('Add a machine: Find, Pick, Joining with a link, then Done with the machine', async ({
  page,
}) => {
  let joined = false;
  const mock = addMachineMock(() =>
    joined ? link('joined', { machine_id: 'm1' }) : link('waiting'),
  );
  await mock.install(page);
  await page.goto('/pool/machines/add');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Add a machine' }),
  ).toBeVisible();
  // The first step is the scan itself: it lists what it found with one Pick on each row (D807).
  const row = page.getByRole('row', { name: /win-vm/ });
  await row.getByRole('button', { name: 'Pick' }).click();
  await page.getByRole('button', { name: 'Make the link' }).click();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  // The primary is busy and says so; the code is never in the address (R6.4).
  await expect(page.locator('[data-primary][aria-busy="true"]')).toBeDisabled();
  expect(page.url()).not.toContain('ABC-2MD');
  joined = true;
  // LOOK461 (D821): after Verify the Runners step shows crsp's suggestion; nothing is made until the person presses the primary.
  await page
    .getByRole('button', { name: 'Make these runners' })
    .click({ timeout: 10_000 });
  await expect(
    page.getByText('win-vm joined the pool and passed its check.'),
  ).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByText('build-1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open the machine' })).toBeVisible();
});

test('Add a machine: Stop ends the wait for the link and the wizard still ends at Done', async ({
  page,
}) => {
  const mock = addMachineMock(() => link('waiting'));
  await mock.install(page);
  await page.goto('/pool/machines/add');
  await page
    .getByRole('row', { name: /win-vm/ })
    .getByRole('button', { name: 'Pick' })
    .click();
  await page.getByRole('button', { name: 'Make the link' }).click();
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(
    page.getByText('The link is withdrawn and no machine joined.'),
  ).toBeVisible();
  // A link has no join code to delete: Stop only ends the wait (D794).
  expect(mock.count('DELETE', '/api/v1/join-codes/j1')).toBe(0);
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

// CRSP767: the list has no row ticks or bulk Remove (prototype `RunnersScreen`); a failed runner is removed from its row on the
// Issues tab, and the question names the runner.
test('Remove a failed runner names it, then removes with the yes', async ({ page }) => {
  const mock = signedIn()
    .on('GET', '/api/v1/runners', {
      items: [
        runner({
          state: 'failed',
          failed_reason: 'The runner service stopped.',
          reason: 'The runner service stopped.',
        }),
      ],
    })
    .on('DELETE', '/api/v1/runners/:id', runner());
  await mock.install(page);
  await page.goto('/pool/runners/issues');
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Remove these runners?' });
  await expect(dialog).toContainText('Runner crsp-linux-1');
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect.poll(() => mock.count('DELETE', '/api/v1/runners/r1')).toBe(1);
});

test('Runners show their isolation in words', async ({ page }) => {
  await signedIn().install(page);
  await page.goto('/pool/runners');
  await expect(
    page.getByRole('cell', { name: 'Persistent (keeps caches)', exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.locator('[title*="persistent, keeps state between jobs"]').first(),
  ).toBeAttached();
});

test('Images opens from the menu and its Caches tab lists the caches of each machine', async ({
  page,
}) => {
  const mock = signedIn().on('GET', '/api/v1/settings', {});
  await mock.install(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Setup', exact: true }).click();
  // CRSP768 (D346): Images is a tab of Pool configuration (LOOK428: one page, no tabs of its own); the caches body is at ?tab=caches.
  await page
    .getByRole('tablist', { name: 'Setup sections' })
    .getByRole('tab', { name: 'Pool' })
    .click();
  await page.getByRole('tab', { name: 'Images', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Pool' })).toBeVisible();
  // LOOK428 (D784): the Images page has no sub-tab row; the caches body opens from its address.
  await page.goto('/pool/configuration/images?tab=caches');
  await expect(page).toHaveURL(/tab=caches/);
  // A cache is one table row: its name, its size, the machine it is on, and Clear.
  const table = page.getByRole('table', { name: 'Caches of each machine' });
  await expect(table.getByText('Tool cache of crsp-linux-1')).toBeVisible();
  await expect(table.getByText('3.2 GB')).toBeVisible();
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
  await page.goto('/pool/configuration/images?tab=caches');
  await page
    .getByRole('button', { name: /^Clear/ })
    .first()
    .click();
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
