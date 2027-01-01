// LOOK511 and LOOK512 (CRSP859): the machine's Runners pane at 360, 393 and 1300 px. The Linux container line is the switch "Containers"
// (no "How many" box on it), the primary is always "Apply changes", disabled with its reason in the footer only (D832), and nothing runs over the edge.
import { expect, test } from '@playwright/test';
import { machine, signedIn } from './fixtures';

const learned = {
  classes: [{ id: 'normal', cpus: 2, gb: 4 }],
  typical: { linux: { cpus: 2, gb: 4 }, windows: { cpus: 4, gb: 8 } },
};

const linux = (over: Record<string, unknown> = {}) => ({
  id: 'linux-container',
  system: 'linux',
  kind: 'ephemeral',
  how: 'Container per job (Docker)',
  available: true,
  why: 'Docker answers. Each Linux job gets its own container.',
  max: 24,
  up_to: true,
  at_once: 4,
  suggested: { count: 4, size: 'medium', cap: '', enabled: true },
  made: { count: 4, size: 'medium', cap: '', enabled: true },
  ...over,
});

const proposal = (lines: object[]) => ({
  machine_id: 'm1',
  machine_name: 'build-1',
  state: 'approved',
  share_pct: 50,
  budget: { cpus: 8, memory_gb: 16 },
  lines,
  learned,
});

const world = (lines: object[], m = machine()) =>
  signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/machines', { items: [m] })
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [] })
    .on('GET', '/api/v1/machines/m1/runner-proposal', proposal(lines));

for (const width of [360, 393, 1300]) {
  test.describe(`Runners pane at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    const noOverflow = async (page: import('@playwright/test').Page) =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);

    test('On with Automatic: the switch Containers, the computed line, Advanced, and Apply changes disabled with No changes', async ({
      page,
    }) => {
      await world([linux()]).install(page);
      await page.goto('/pool/machines/m1?tab=runners');
      await expect(page.getByRole('switch', { name: 'Containers' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
      await expect(
        page.getByText(
          'Up to 4 jobs at once (8 CPUs, 16 GB share; a typical Linux job needs 2 CPUs and 4 GB)',
        ),
      ).toBeVisible();
      await expect(page.getByText('Advanced')).toBeVisible();
      await expect(page.getByRole('combobox', { name: /How many, Linux/ })).toHaveCount(
        0,
      );
      const apply = page.getByRole('button', { name: /^Apply changes/ });
      await expect(apply).toBeDisabled();
      // D832: the reason is read out and drawn once, in the footer.
      await expect(
        page.getByText(
          /Nothing has changed since the runners were made\.|Choose at least one runner\./,
        ),
      ).toBeVisible();
      await noOverflow(page);
    });

    test('Off, and a share too small to turn it on', async ({ page }) => {
      await world([
        linux({
          at_once: 0,
          made: { count: 0, size: 'medium', cap: '', enabled: false },
          suggested: { count: 0, size: 'medium', cap: '', enabled: false },
        }),
      ]).install(page);
      await page.goto('/pool/machines/m1?tab=runners');
      await expect(page.getByRole('switch', { name: 'Containers' })).toBeDisabled();
      await expect(page.getByText('The share is too small')).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'Raise the share in Settings' }),
      ).toBeVisible();
      await noOverflow(page);
    });

    test('a changed switch enables Apply changes and the footer says what it will do', async ({
      page,
    }) => {
      await world([linux()]).install(page);
      await page.goto('/pool/machines/m1?tab=runners');
      await page.getByRole('switch', { name: 'Containers' }).click();
      await expect(page.getByText(/Will turn off Linux containers\./)).toBeVisible();
      await expect(page.getByRole('button', { name: /^Apply changes/ })).toBeEnabled();
      await noOverflow(page);
    });

    test('a removal is one locked job: one headline, one bar, the steps, Stop (LOOK510)', async ({
      page,
    }) => {
      const step = (kind: string, state: string) => ({
        id: kind,
        kind,
        target: 'win-1',
        state,
      });
      await world([linux()])
        .on('GET', '/api/v1/runners/r1/removal', {
          runner_id: 'r1',
          runner_name: 'win-1',
          state: 'running',
          steps: [
            step('wait', 'done'),
            step('unregister', 'running'),
            step('stop', 'waiting'),
            step('files', 'waiting'),
            step('record', 'waiting'),
          ],
          current: 2,
          total: 5,
          can_stop: true,
          can_retry: false,
          record_gone: false,
          attempt: 1,
        })
        .install(page);
      await page.addInitScript(() =>
        sessionStorage.setItem('crsp-removal-job-m1', JSON.stringify(['r1'])),
      );
      await page.goto('/pool/machines/m1?tab=runners');
      await expect(
        page.getByText(/Removing 1 runner: win-1, step 2 of 5: Take win-1 off GitHub/),
      ).toBeVisible();
      await expect(
        page.getByRole('progressbar', { name: '1 of 5 steps done' }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
      await expect(
        page.getByRole('button', { name: /Removing 1 runner/ }),
      ).toBeDisabled();
      await expect(page.getByRole('switch', { name: 'Containers' })).toBeDisabled();
      await noOverflow(page);
    });

    test('an offline machine: the banner and Apply changes waiting', async ({ page }) => {
      await world([linux()], machine({ online: false })).install(page);
      await page.goto('/pool/machines/m1?tab=runners');
      await expect(
        page.getByText(/Waiting for .* to come back; nothing to change here\./),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: /^Apply changes/ })).toBeDisabled();
      await noOverflow(page);
    });
  });
}
