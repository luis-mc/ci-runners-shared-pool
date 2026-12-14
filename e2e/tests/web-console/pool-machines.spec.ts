// LOOK58c, LOOK168: Pool > Machines as one table, and the machine page (/pool/machines/:machineId), at 360,
// 393 and 1300 px: no sideways scroll, the list has no live numbers, the title opens the one page (no tabs, LOOK334),
// and the short facts show only what the machine reports (no star, no footnote).
import { expect, test } from '@playwright/test';
import { machine, machineHealth, signedIn } from './fixtures';

const unknownWindows = machineHealth({
  boot: { unknown_reason: 'the boot time is not readable' },
  swap: { unknown_reason: 'no page file counter' },
  thermal: { unknown_reason: 'no sensor' },
  load: { load_unknown_reason: 'Windows has no load average' },
});

for (const width of [360, 393, 1300]) {
  test.describe(`machine health at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('one table of every machine, problems first, with a needs a look line (machines8 MachinesScreen)', async ({
      page,
    }) => {
      const sick = machine({
        id: 'm2',
        name: 'GameRoomPC',
        agent_version: '1.4.2',
        worst_disk_used_pct: 93,
        problem: { kind: 'disk', reason: 'The Docker disk is 93% full.' },
      });
      await signedIn()
        .on('GET', '/api/v1/machines', { items: [machine(), sick] })
        .install(page);
      await page.goto('/pool/machines');
      // LOOK331: one sortable Table inside the pane "All machines"; the columns are Status, Machine, System, Version,
      // Last seen and Runners (no live line, no Slots busy, CPU, Memory or Disk used column).
      const table = page.getByRole('table', {
        name: 'Every machine of the pool, problems first',
      });
      await expect(table).toBeVisible();
      await expect(page.getByRole('region', { name: 'All machines' })).toBeVisible();
      // prototype: problem machines first, then the rest
      await expect(table.getByRole('columnheader')).toHaveText([
        /^Status/,
        /^Machine/,
        /^System/,
        /^Version$/,
        /^Last seen/,
        /^Runners$/,
      ]);
      const first = table.getByRole('row').nth(1);
      await expect(first).toContainText('GameRoomPC');
      await expect(first).toContainText('Needs a look');
      // CRSP767: the prototype list has no reason line; the reason is on the Issues tab (machines8 MachinesScreen).
      await expect(page.getByText('The Docker disk is 93% full.')).toHaveCount(0);
      await page.getByRole('tab', { name: /^Issues/ }).click();
      await expect(page.getByText('The Docker disk is 93% full.')).toBeVisible();
      await page.getByRole('tab', { name: 'List' }).click();
      // prototype: the old card and its runner table are gone
      await expect(page.getByRole('region', { name: 'build-1' })).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    });

    test('the title opens the one machine page, no tabs', async ({ page }) => {
      await signedIn().install(page);
      await page.goto('/pool/machines');
      await page.getByRole('link', { name: 'build-1' }).click();
      expect(new URL(page.url()).pathname).toBe('/pool/machines/m1');
      await expect(
        page.getByRole('heading', { level: 1, name: 'build-1' }),
      ).toBeVisible();
      // LOOK334 (D598): one page, every section in view (no tabs, no folded pane), each by its name.
      await expect(page.getByRole('tablist', { name: 'build-1 sections' })).toHaveCount(
        0,
      );
      expect(new URL(page.url()).search).toBe('');
      for (const name of [
        /^Needs a look\d*$/,
        'Machine facts',
        'Runners',
        'Uptime',
        /^Disks\d*$/,
        'When it works',
        'Budget and slots',
        'Machine actions',
      ])
        await expect(
          page.getByRole(
            'region',
            typeof name === 'string' ? { name, exact: true } : { name },
          ),
        ).toBeVisible();
      // LOOK327 (D599): no load, no jobs running here, no job stats, no busy slots.
      for (const gone of ['Job stats', 'Running here', 'Jobs over time', 'Limits'])
        await expect(page.getByRole('region', { name: gone, exact: true })).toHaveCount(
          0,
        );
      await expect(page.locator('h1')).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    });

    test('the machine page shows only the facts the machine reports, never a star', async ({
      page,
    }) => {
      const mock = signedIn()
        .on('GET', '/api/v1/machines/:id', machine({ os: 'windows' }))
        .on('GET', '/api/v1/machines/:id/health', unknownWindows);
      await mock.install(page);
      await page.goto('/pool/machines/m1');
      // LOOK334: the short Machine facts hold only what is known (no `*`, no footnote, no fold).
      const facts = page.getByRole('region', { name: 'Machine facts' });
      await expect(facts).toBeVisible();
      await expect(facts.getByText('System')).toBeVisible();
      await expect(facts.getByText('*')).toHaveCount(0);
      await expect(page.getByText(/Unknown on /)).toHaveCount(0);
    });
  });
}
