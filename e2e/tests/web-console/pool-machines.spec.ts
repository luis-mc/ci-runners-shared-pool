// LOOK58c, LOOK168: Pool > Machines as one table, and the machine page (/pool/machines/:machineId), at 360,
// 393 and 1300 px: no sideways scroll, the card shows the numbers, the switch changes the window, the title opens the
// page, and a value the machine could not give reads "unknown on <system>".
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
      // prototype: one sortable Table inside the pane "All machines"
      const table = page.getByRole('treegrid', {
        name: 'Every machine of the pool, problems first',
      });
      await expect(table).toBeVisible();
      await expect(page.getByRole('region', { name: 'All machines' })).toBeVisible();
      // prototype: problem machines first, then the rest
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

    test('the title opens the machine page with every section', async ({ page }) => {
      await signedIn().install(page);
      await page.goto('/pool/machines');
      await page.getByRole('link', { name: 'build-1' }).click();
      expect(new URL(page.url()).pathname).toBe('/pool/machines/m1');
      await expect(
        page.getByRole('heading', { level: 1, name: 'build-1' }),
      ).toBeVisible();
      // CRSP763 (D410, prototype setup6 MACHINE_TABS): the sections sit on tabs, each at its address.
      const sections: [string, string[]][] = [
        ['Overview', ['Job stats', 'Machine facts']],
        ['Runners', ['Runners']],
        ['Jobs', ['Running here', 'Jobs over time']],
        ['Health', ['Needs a look', 'Disks']],
      ];
      const tabs = page.getByRole('tablist', { name: 'build-1 sections' });
      for (const [tab, names] of sections) {
        await tabs.getByRole('tab', { name: tab, exact: true }).click();
        await expect(tabs.getByRole('tab', { name: tab, exact: true })).toHaveAttribute(
          'aria-selected',
          'true',
        );
        for (const name of names)
          // exact: a table's sideways box (HScroll, LOOK223) is a region named after its pane, "… scroll sideways"
          await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
      }
      await expect(page.locator('h1')).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    });

    test('the machine page says unknown on Windows, never blank', async ({ page }) => {
      const mock = signedIn()
        .on('GET', '/api/v1/machines/:id', machine({ os: 'windows' }))
        .on('GET', '/api/v1/machines/:id/health', unknownWindows);
      await mock.install(page);
      await page.goto('/pool/machines/m1');
      // Prototype MachineFactsPane: a fact the system does not report is `*`, with one footnote.
      const facts = page.getByRole('region', { name: 'Machine facts' });
      await facts.getByText(/facts: /).click();
      await expect(facts.getByText(/^\* Unknown on Windows/)).toHaveCount(1);
      await expect(page.getByText(/Unknown on Linux/)).toHaveCount(0);
    });
  });
}
