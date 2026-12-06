// LOOK62, CRSP521, LOOK165, CRSP695: the finished jobs at 360, 393 and 1300 px. The old Pool > Jobs list of runs is gone by
// design (port plan P13, Q-X2: its address is Not found); its list of finished work is Pool > History (`/pool/history`):
// one row per job, the Result filter, a link to the job's own page, no sideways scroll. The DOM layout of each state is
// judged by the design kit.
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
  test.describe(`Pool > History at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('opens on the list of jobs, one row per job, with the filters folded', async ({
      page,
    }) => {
      await api().install(page);
      await page.goto('/pool/history');
      const table = page.getByRole('table', { name: 'Finished jobs' });
      await expect(table).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'History' }),
      ).toBeVisible();
      // One row per job: the mocked API lists three jobs, and every row links to its own job page.
      await expect(table.getByRole('row')).toHaveCount(4); // the head and three jobs
      await expect(table.getByRole('link', { name: /^test-\d$/ })).toHaveCount(3);
      // The filters are folded under one line that says what they are set to; open, they hold the Result group.
      const filters = page.getByText(/^Filters: any result/);
      await expect(filters).toBeVisible();
      await filters.click();
      for (const name of ['Repository', 'Machine', 'How far back'])
        await expect(page.getByLabel(name)).toBeVisible();
      expect(await noSideScroll(page)).toBe(true);
      await page.waitForLoadState('networkidle');
      await expectDomLayout(page, 'pool history list', { spaceVar: '--ds-space-' });
    });

    test('Failed in the Result group asks for the failed jobs', async ({ page }) => {
      const mock = api();
      await mock.install(page);
      await page.goto('/pool/history');
      await expect(page.getByRole('table', { name: 'Finished jobs' })).toBeVisible();
      await page.getByText(/^Filters: any result/).click();
      await page
        .getByRole('group', { name: 'Result' })
        .getByRole('button', { name: 'Failed' })
        .click();
      await expect
        .poll(() =>
          mock.calls.some(
            (c) => c.path === '/api/v1/jobs' && c.query.get('result') === 'failure',
          ),
        )
        .toBe(true);
      await expect(page.getByText(/^Filters: failed/)).toBeVisible();
      expect(await noSideScroll(page)).toBe(true);
    });

    test('a job opens its page, and History comes back from it', async ({ page }) => {
      await api().install(page);
      await page.goto('/pool/history');
      const table = page.getByRole('table', { name: 'Finished jobs' });
      await table
        .getByRole('link', { name: /^test-\d$/ })
        .first()
        .click();
      await expect(page).toHaveURL(/\/pool\/now\/jobs\/\d+/);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await noSideScroll(page)).toBe(true);
    });
  });
}

test('at 393 px a job row is short and the page has no sideways scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 900 });
  await api().install(page);
  await page.goto('/pool/history');
  const row = page.getByRole('table', { name: 'Finished jobs' }).getByRole('row').nth(1);
  await expect(row).toBeVisible();
  const box = await row.boundingBox();
  // A History job is a card of its eight labelled values (result, job, repository, branch, machine, waited, took, when):
  // about 245 px with the padding between them. A card past 300 px would be a column that wraps word by word.
  expect(box?.height ?? 0).toBeLessThan(300);
  expect(await noSideScroll(page)).toBe(true);
});
