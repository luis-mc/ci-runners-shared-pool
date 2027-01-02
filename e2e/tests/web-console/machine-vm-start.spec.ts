// CRSP928 (owner D292 to D296; CORE-1 to CORE-7, ux-rules): the Start time pane is on the Overview of a machine that starts Windows VM jobs,
// built of shared parts (no button, no stylesheet of its own), and it never scrolls sideways at 360, 393 and 1300 px. A runner that is a
// VM reads "Ephemeral VM".
import { expect, test } from '@playwright/test';
import { machineHealth, runner, signedIn } from './fixtures';

const stages = [
  { name: 'disk', ms: 6000 },
  { name: 'create', ms: 4000 },
  { name: 'fence', ms: 2000 },
  { name: 'boot', ms: 38000 },
  { name: 'guest', ms: 22000 },
];
const start = (job: string, repository: string, at: string) => ({
  job,
  repository,
  at,
  total_ms: 72000,
  stages,
});
const vmStart = {
  known: true,
  count: 50,
  median_ms: 72000,
  target_ms: 90000,
  slowest: 'boot',
  stages,
  recent: [
    start('gameroompc-vm-9', 'luis-mc/padevia', '2026-12-30T07:28:00Z'),
    start('gameroompc-vm-9', 'luis-mc/lan-link', '2026-12-30T06:53:00Z'),
    start('gameroompc-vm-9', 'luis-mc/comics-organizer', '2026-12-30T06:18:00Z'),
  ],
};

for (const width of [360, 393, 1300]) {
  test.describe(`start time at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('the pane is on the machine Overview, with a bar per stage and the latest starts, and no overflow', async ({
      page,
    }) => {
      await signedIn()
        .on('GET', '/api/v1/machines/:id/health', machineHealth({ vm_start: vmStart }))
        .install(page);
      await page.goto('/pool/machines/m1');
      const pane = page.getByRole('region', { name: /^Start time/ });
      await expect(pane).toBeVisible();
      await expect(pane.getByText('1 min 12 s, within the aim')).toBeVisible();
      await expect(
        pane.getByText('Waiting for the runner service in the VM'),
      ).toBeVisible();
      await expect(page.getByRole('table', { name: 'Latest starts' })).toBeVisible();
      await expect(pane.getByRole('button')).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    });

    test('a machine with no VM backend shows no pane; one that never started shows words, no numbers', async ({
      page,
    }) => {
      await signedIn().install(page);
      await page.goto('/pool/machines/m1');
      await expect(page.getByRole('region', { name: /^Now/ })).toBeVisible();
      await expect(page.getByRole('region', { name: /^Start time/ })).toHaveCount(0);
      await signedIn()
        .on(
          'GET',
          '/api/v1/machines/:id/health',
          machineHealth({
            vm_start: {
              known: false,
              count: 0,
              median_ms: 0,
              target_ms: 90000,
              stages: [],
              recent: [],
            },
          }),
        )
        .install(page);
      await page.goto('/pool/machines/m1');
      await expect(
        page.getByText(/No Windows job has started a virtual machine/),
      ).toBeVisible();
    });
  });
}

test('a Hyper-V runner reads Ephemeral VM', async ({ page }) => {
  await signedIn()
    .on(
      'GET',
      '/api/v1/runners/r1',
      runner({ kind: 'ephemeral', backend: 'hyperv', isolation: 'vm', os: 'windows' }),
    )
    .install(page);
  await page.goto('/pool/runners/r1');
  await expect(page.getByText('Ephemeral VM').first()).toBeVisible();
});
