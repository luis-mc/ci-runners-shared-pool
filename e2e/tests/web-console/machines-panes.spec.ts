// CRSP161: the machines screens are panes, the detail has one Actions menu and no Save bar (LOOK430),
// and a machine that cannot load keeps its h1 (UX-4, UX-10, UX-17, UX-24, UX-37). At 360, 393 and 1300 px.
import { expect, test } from '@playwright/test';
import { failure, signedIn } from './fixtures';

for (const width of [360, 393, 1300]) {
  test.describe(`machines at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('the list is one pane titled All machines, with one primary', async ({
      page,
    }) => {
      await signedIn().install(page);
      await page.goto('/pool/machines');
      // LOOK331: the All machines frame holds the table; the filter row has the System chips, Size and Type, no search,
      // and no Full screen button.
      const pane = page.getByRole('region', { name: /^All machines/ });
      await expect(pane.getByRole('table')).toBeVisible();
      await expect(page.getByRole('button', { name: /Full screen/ })).toHaveCount(0);
      // A phone folds the filters behind one Filters button (shared Filter bar, LOOK221).
      if (width >= 700)
        await expect(page.getByRole('group', { name: 'System' })).toBeVisible();
      else await expect(page.getByRole('button', { name: /^Filters/ })).toBeVisible();
      await expect(
        page.locator('button[data-primary], a[data-kind="primary"]'),
      ).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    });

    // LOOK430 (D770, D771): the machine's actions are one Actions menu on the title row (Restart the agent, Remove from pool); the
    // page has no Save bar, no Cancel and no Machine actions pane. A tab is in the address.
    test('the detail has one Actions menu with Remove, and no Save bar', async ({
      page,
    }) => {
      await signedIn().install(page);
      await page.goto('/pool/machines/m1');
      await expect(
        page.getByRole('heading', { level: 1, name: 'build-1' }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(
        0,
      );
      await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
      await expect(page.getByRole('region', { name: 'Machine actions' })).toHaveCount(0);
      await expect(page.locator('button[data-primary]')).toHaveCount(0);
      await expect(page.getByRole('tab', { name: 'Overview' })).toBeVisible();
      const actions = page.getByRole('button', { name: /^Actions/ });
      await expect(actions).toHaveCount(1);
      await actions.click();
      await expect(page.getByRole('button', { name: 'Remove from pool' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Restart the agent' })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    });

    test('a machine that cannot load keeps its h1', async ({ page }) => {
      const mock = signedIn().on(
        'GET',
        '/api/v1/machines/:id',
        failure(500, 'internal', 'The controller could not answer.'),
      );
      await mock.install(page);
      await page.goto('/pool/machines/m1');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByText(/Could not load the machine/)).toBeVisible();
    });

    test('add a machine is inside a pane', async ({ page }) => {
      await signedIn().install(page);
      await page.goto('/pool/machines/add');
      await expect(page.getByRole('region', { name: 'New machine' })).toBeVisible();
    });
  });
}
