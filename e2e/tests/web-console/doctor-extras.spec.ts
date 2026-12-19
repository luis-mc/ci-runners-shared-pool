// CRSP763 (owner decisions D409, D410; prototype LOOK145-review-1207 `doctor214.tsx`, `ready6.tsx`, `setup6.tsx`): the
// Doctor row expand shows what crsp saw and the repositories a problem blocks; "Get this machine ready" opens inside
// Doctor with the machine in the address; the machine page has the prototype's tabs, each at its own address.
import { expect, test } from '@playwright/test';
import { machine, signedIn } from './fixtures';
import { finding } from './jobs-doctor-fixtures';

const lastRun = new Date(Date.now() - 60_000).toISOString();

const dockerDown = finding({
  check: 'machine.engine',
  subject: { kind: 'machine', id: 'm1', name: 'GameRoomPC' },
  title: 'Docker is not running on GameRoomPC',
  detail: 'Linux jobs run in containers.',
  saw: 'Docker did not answer for 3 min, last at 10:02',
  affects: [{ kind: 'repository', id: '7', name: 'octo/app' }],
  fix: { text: 'Start Docker.' },
  action: { id: 'start_engine', label: 'Start Docker' },
});

const doctor = () =>
  signedIn()
    .on('GET', '/api/v1/doctor/findings', { items: [dockerDown], last_run_at: lastRun })
    .on('POST', '/api/v1/doctor/runs', {
      id: 'run1',
      trigger: 'web',
      state: 'done',
      started_at: lastRun,
      counts: {},
      findings: [],
    })
    .on('POST', '/api/v1/machines/m1/dependencies/check', {
      machine_id: 'm1',
      ready: false,
      os: 'linux',
      admin: true,
      disk_free_bytes: 50_000_000_000,
      virtualization_off: false,
      items: [
        {
          id: 'docker',
          name: 'Docker',
          state: 'missing',
          why: 'Jobs run in containers.',
        },
      ],
      choices: [],
    })
    .on('GET', '/api/v1/machines/m1/dependencies/jobs', []);

test('Doctor: the row expand shows crsp saw and Blocks with a link to the repository', async ({
  page,
}) => {
  await doctor().install(page);
  await page.goto('/doctor');
  const toFix = page.getByRole('region', { name: /To fix/ });
  await toFix.getByText(/Docker is not running/).click();
  await expect(toFix.getByText('crsp saw')).toBeVisible();
  await expect(
    toFix.getByText('Docker did not answer for 3 min, last at 10:02'),
  ).toBeVisible();
  await expect(toFix.getByRole('link', { name: 'octo/app' })).toHaveAttribute(
    'href',
    '/pool/repositories/octo/app',
  );
});

test('Doctor: Get this machine ready opens inside Doctor, with the machine in the address', async ({
  page,
}) => {
  await doctor().install(page);
  await page.goto('/doctor');
  const toFix = page.getByRole('region', { name: /To fix/ });
  await toFix.getByText(/Docker is not running/).click();
  await toFix.getByRole('button', { name: 'Get this machine ready' }).click();
  await expect(
    page.getByRole('region', { name: 'Get this machine ready', exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/doctor\?ready=m1/);
  await expect(page.getByRole('region', { name: 'To fix', exact: true })).toBeVisible();
});

test('Machine page: tabs, Needs a look on Overview, the facts on About', async ({
  page,
}) => {
  await signedIn()
    .on('GET', '/api/v1/machines', { items: [machine()] })
    .on('GET', '/api/v1/machines/:id', machine())
    .on('GET', '/api/v1/runners', { items: [] })
    .install(page);
  await page.goto('/pool/machines/m1');
  // LOOK430 (D816): the page has tabs; Overview is the default and has no `?tab=` in the address.
  await expect(page.getByRole('tablist', { name: 'Machine sections' })).toBeVisible();
  await expect(page.getByRole('region', { name: /Needs a look/ })).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
  await page.getByRole('tab', { name: 'About', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Machine facts', exact: true }),
  ).toBeVisible();
  expect(new URL(page.url()).search).toBe('?tab=about');
  // The Machine actions pane is gone: the actions are the Actions menu of the title row (D771).
  await expect(page.getByRole('region', { name: 'Machine actions' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Actions/ })).toBeVisible();
});
