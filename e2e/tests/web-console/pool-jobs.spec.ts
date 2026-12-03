// LOOK62, CRSP521: Pool > Jobs as approved, at 360, 393 and 1300 px: one list of runs, one row each, with the Result
// filter, a Details button that opens the run's own page, and the line that tells a run from a job. The DOM layout of
// each state is judged by the design kit and the page never scrolls sideways.
import { expect, test } from '@playwright/test';
import { expectDomLayout } from '../../../scripts/design/dom-layout';
import { signedIn } from './fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';

function api() {
  return jobsAndDoctor(signedIn()).on('GET', '/api/v1/machines', { items: [] });
}

const noSideScroll = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const width of [360, 393, 1300]) {
  test.describe(`Pool > Jobs at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('opens on the list of runs, one row per run, with the filters pane open', async ({
      page,
    }) => {
      await api().install(page);
      await page.goto('/pool/jobs');
      const table = page.getByRole('table', { name: 'All runs' });
      await expect(table).toBeVisible();
      await expect(
        page.getByText(
          'A run is one workflow on a commit. A job is one piece of it that a runner takes.',
        ),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Why' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Runs', exact: true })).toHaveCount(
        0,
      );
      await expect(page.getByRole('complementary', { name: /^Details: / })).toHaveCount(
        0,
      );
      // One row per run: the mocked API lists five runs, and every row has its own Details.
      await expect(table.getByRole('row')).toHaveCount(6); // the head and five runs
      await expect(table.getByRole('button', { name: /^Details: / })).toHaveCount(5);
      const pane = page.getByRole('region', { name: 'Filters' });
      for (const name of ['Repository', 'Machine', 'Runner type', 'Branch'])
        await expect(pane.getByLabel(name)).toBeVisible();
      expect(await noSideScroll(page)).toBe(true);
      await page.waitForLoadState('networkidle');
      await expectDomLayout(page, 'pool jobs list', { spaceVar: '--ds-space-' });
    });

    test('Failed in the Result group asks for the failed runs', async ({ page }) => {
      await api().install(page);
      await page.goto('/pool/jobs');
      await expect(page.getByRole('table', { name: 'All runs' })).toBeVisible();
      await page
        .getByRole('group', { name: 'Result' })
        .getByRole('button', { name: 'Failed' })
        .click();
      await expect(page.getByRole('table', { name: 'Failed runs' })).toBeVisible();
      expect(await noSideScroll(page)).toBe(true);
    });

    test('Details opens the run page, and the Jobs link comes back to the same filters', async ({
      page,
    }) => {
      await api().install(page);
      await page.goto('/pool/jobs?state=done&days=30');
      const table = page.getByRole('table', { name: 'Done runs' });
      await table
        .getByRole('button', { name: /^Details: / })
        .first()
        .click();
      await expect(page).toHaveURL(/\/pool\/runs\/\d+/);
      // The mocked run page numbers its run from the id it is asked for, so the name is matched by its shape.
      const jobs = page.getByRole('table', { name: /^Jobs of run \d+$/ });
      await expect(jobs).toBeVisible();
      // A phone shows each job as a card without a head row; the columns are named where there is a head.
      if (width >= 1000) {
        const heads = await jobs.getByRole('columnheader').allTextContents();
        expect(heads).toEqual(expect.arrayContaining(['Result', 'Runner and machine']));
      }
      expect(await noSideScroll(page)).toBe(true);
      await page.getByRole('link', { name: 'Jobs', exact: true }).first().click();
      await expect(page).toHaveURL(/\/pool\/jobs\?state=done&days=30/);
      await expect(page.getByRole('table', { name: 'Done runs' })).toBeVisible();
    });
  });
}

test('at 393 px a run row is two lines with no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 900 });
  await api().install(page);
  await page.goto('/pool/jobs');
  const row = page.getByRole('table', { name: 'All runs' }).getByRole('row').nth(1);
  await expect(row).toBeVisible();
  const box = await row.boundingBox();
  // A card is two lines of text, the Details button and the padding between them; three lines would not fit in this.
  expect(box?.height ?? 0).toBeLessThan(200);
  expect(await noSideScroll(page)).toBe(true);
});
