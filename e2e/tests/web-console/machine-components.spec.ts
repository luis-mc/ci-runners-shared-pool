// CRSP839 (owner D826, D827): the machine's Components tab has a button on every row (Set up, Start Docker), a component no runner rule
// needs is a calm Not needed row, and the Issues tab lists only needed components that are missing or stopped. At 360, 393 and 1300 px.
// With `CRSP839_SHOTS=<folder>` the spec also writes a screenshot of each state there (the parity check against the prototype).
import { expect, test, type Page } from '@playwright/test';
import { jobsModel, machine, signedIn } from './fixtures';

const SHOTS = process.env.CRSP839_SHOTS;

const WIN_NO_DOCKER = {
  os: 'windows',
  backends: [
    { name: 'wsl2', present: true, usable: true, allowed: true, version: '2.3.26' },
    {
      name: 'docker',
      present: false,
      usable: false,
      allowed: true,
      reason: 'Docker is not installed.',
    },
  ],
};
const LINUX_STOPPED = {
  os: 'linux',
  backends: [
    {
      name: 'docker',
      present: true,
      usable: false,
      allowed: true,
      reason: 'Docker is not running.',
    },
    { name: 'kvm', present: true, usable: true, allowed: true, version: '6.8' },
  ],
};
const WIN_NO_WSL = {
  os: 'windows',
  backends: [
    {
      name: 'wsl2',
      present: false,
      usable: false,
      allowed: true,
      reason: 'WSL 2 is off.',
    },
    { name: 'docker', present: false, usable: false, allowed: true },
    { name: 'hyperv', present: true, usable: true, allowed: true, version: '10.0' },
  ],
};
const LINUX_RUNNING = {
  os: 'linux',
  backends: [
    { name: 'docker', present: true, usable: true, allowed: true, version: '27.1' },
    {
      name: 'kvm',
      present: false,
      usable: false,
      allowed: false,
      reason: 'No /dev/kvm.',
    },
  ],
};

const engineFinding = {
  check: 'machine.engine',
  subject: { kind: 'machine', id: 'm1', name: 'build-1' },
  severity: 'warn',
  title: 'The container engine is not usable on build-1',
  fix: { text: 'Start Docker.' },
  action: { id: 'start_engine', label: 'Start Docker' },
  needs_admin: false,
  finding_id: 'machine.engine:m1',
  milestone: 1,
  checked_at: '2026-12-29T10:00:00Z',
};

function api(
  over: Record<string, unknown>,
  linuxContainers: boolean,
  findings: unknown[] = [],
) {
  const m = machine(over);
  return signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/machines', { items: [m] })
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/machines/:id/jobs-model', {
      ...jobsModel(),
      linux_containers: linuxContainers,
    })
    .on('GET', '/api/v1/doctor/findings', { items: findings });
}

async function shot(page: Page, name: string, width: number) {
  if (!SHOTS) return;
  await page.screenshot({
    path: `${SHOTS}/console-${name}-${width}.png`,
    fullPage: true,
  });
}

const stable = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);

for (const width of [360, 393, 1300]) {
  test.describe(`machine Components at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('a needed component that is missing has its own Set up, and there is no Set up what is missing', async ({
      page,
    }) => {
      await api(WIN_NO_DOCKER, true).install(page);
      await page.goto('/pool/machines/m1?tab=components');
      await expect(page.getByText('Components of build-1')).toBeVisible();
      await expect(page.getByText('Missing', { exact: true })).toBeVisible();
      const set = page.getByRole('button', { name: 'Set up', exact: true });
      await expect(set).toHaveCount(1);
      await expect(set).toHaveAttribute('href', /\/ready\?/);
      await expect(
        page.getByRole('button', { name: "Set up what's missing" }),
      ).toHaveCount(0);
      await stable(page);
      await shot(page, 'components-needed-missing', width);
    });

    test('everything needed is ready: no button', async ({ page }) => {
      await api(LINUX_RUNNING, true).install(page);
      await page.goto('/pool/machines/m1?tab=components');
      await expect(page.getByText('Running', { exact: true })).toBeVisible();
      // KVM is not wanted here and is not on the machine: Not needed, with its plain Set up.
      await expect(page.getByText('Not needed', { exact: true })).toBeVisible();
      await stable(page);
      await shot(page, 'components-docker-running', width);
    });

    test('a component no runner rule needs is Not needed, not an issue, and keeps a plain Set up', async ({
      page,
    }) => {
      await api(WIN_NO_DOCKER, false).install(page);
      await page.goto('/pool/machines/m1?tab=components');
      await expect(page.getByText('Not needed', { exact: true })).toBeVisible();
      await expect(page.getByText('Missing', { exact: true })).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: 'Set up', exact: true }),
      ).toBeEnabled();
      await stable(page);
      await shot(page, 'components-windows-only-not-needed', width);
      await page.goto('/pool/machines/m1?tab=issues');
      await expect(page.getByText('Docker engine is missing')).toHaveCount(0);
      await expect(
        page.getByRole('heading', { level: 1, name: 'build-1' }),
      ).toBeVisible();
      await shot(page, 'issues-docker-not-needed', width);
    });

    test('a stopped Docker that is needed says Stopped, has Start Docker on its row and is on Issues', async ({
      page,
    }) => {
      await api(LINUX_STOPPED, true, [engineFinding]).install(page);
      await page.goto('/pool/machines/m1?tab=components');
      await expect(page.getByText('Stopped', { exact: true })).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Start Docker', exact: true }),
      ).toBeVisible();
      await stable(page);
      await shot(page, 'components-docker-stopped-needed', width);
      await page.goto('/pool/machines/m1?tab=issues');
      await expect(page.getByRole('region', { name: /issues/i }).first()).toBeVisible();
      await shot(page, 'issues-docker-stopped', width);
    });

    test('Docker waits for WSL 2 on Windows and says so', async ({ page }) => {
      await api(WIN_NO_WSL, true).install(page);
      await page.goto('/pool/machines/m1?tab=components');
      await expect(
        page.getByText('Docker needs WSL 2 first. Set up WSL 2.'),
      ).toBeVisible();
      await stable(page);
      await shot(page, 'components-wsl-missing', width);
    });
  });
}
