// LOOK62, CRSP521, LOOK165, CRSP695: the finished jobs at 360, 393 and 1300 px. The old Pool > Jobs list of runs is gone by
// design (port plan P13, Q-X2; its old address is gone, LOOK350); its list of finished work is Pool > History (`/pool/history?show=jobs`):
// one row per job, the State filter, a link to the job's own page, no sideways scroll. The DOM layout of each state is
// judged by the design kit.
import { expect, test, type Page } from '@playwright/test';
import { expectDomLayout } from '../../../scripts/design/dom-layout';
import { signedIn } from './fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';

function api() {
  return jobsAndDoctor(signedIn()).on('GET', '/api/v1/machines', { items: [] });
}

const noSideScroll = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

/** LOOK221: under 700 px the filter bar is one folded line; its Filters button opens the controls in place. */
async function openFilters(page: Page, width: number) {
  if (width < 700) await page.getByRole('button', { name: /^Filters/ }).click();
}

for (const width of [360, 393, 1300]) {
  test.describe(`Pool > History at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('opens on the list of jobs, one row per job, with its filters in one toolbar', async ({
      page,
    }) => {
      await api().install(page);
      await page.goto('/pool/history?show=jobs');
      const table = page.getByRole('table', { name: 'Finished jobs' });
      await expect(table).toBeVisible();
      await openFilters(page, width);
      // CRSP770: the title is the page's name; History is the selected tab.
      await expect(page.getByRole('heading', { level: 1, name: 'Jobs' })).toBeVisible();
      await expect(
        page
          .getByRole('tablist', { name: 'Pool sections' })
          .getByRole('tab', { name: 'History', selected: true }),
      ).toBeVisible();
      // One row per job: the mocked API lists three jobs, and every row links to its own job page.
      await expect(table.getByRole('row')).toHaveCount(4); // the head and three jobs
      await expect(table.getByRole('link', { name: /^test-\d$/ })).toHaveCount(3);
      // The filters sit in one toolbar above the list: the State group, Repository, Machine and Runner, all in the row
      // (CRSP770: no More filters); How far back is in More.
      await expect(page.getByRole('group', { name: 'State' })).toBeVisible();
      for (const name of ['Repository', 'Machine', 'Runner'])
        await expect(page.getByLabel(name, { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'More filters' })).toHaveCount(0);
      await page.locator('summary').getByText('More', { exact: true }).click();
      await expect(page.getByLabel('How far back')).toBeVisible();
      expect(await noSideScroll(page)).toBe(true);
      await page.waitForLoadState('networkidle');
      await expectDomLayout(page, 'pool history list', { spaceVar: '--ds-space-' });
    });

    test('Failed in the State group asks for the failed jobs', async ({ page }) => {
      const mock = api();
      await mock.install(page);
      await page.goto('/pool/history?show=jobs');
      await expect(page.getByRole('table', { name: 'Finished jobs' })).toBeVisible();
      await openFilters(page, width);
      await page
        .getByRole('group', { name: 'State' })
        .getByRole('button', { name: 'Failed' })
        .click();
      // LOOK281: the State buttons narrow the list in the page; the list is read once, without a result.
      await expect
        .poll(() =>
          mock.calls
            .filter((c) => c.path === '/api/v1/jobs')
            .every((c) => !c.query.get('result')),
        )
        .toBe(true);
      await expect(
        page
          .getByRole('group', { name: 'State' })
          .getByRole('button', { name: 'Failed' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(await noSideScroll(page)).toBe(true);
    });

    test('a job opens its page, and History comes back from it', async ({ page }) => {
      await api().install(page);
      await page.goto('/pool/history?show=jobs');
      const table = page.getByRole('table', { name: 'Finished jobs' });
      await table
        .getByRole('link', { name: /^test-\d$/ })
        .first()
        .click();
      await expect(page).toHaveURL(/\/runs\/\d+\/jobs\/\d+/);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // A build that is not the one the service reports reloads the page once, on the first move (CRSP723): the
      // measure is tried again when the reload takes its page away.
      await expect.poll(() => noSideScroll(page).catch(() => null)).toBe(true);
    });
  });
}

test('at 393 px a job row is short and the page has no sideways scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 900 });
  await api().install(page);
  await page.goto('/pool/history?show=jobs');
  const row = page.getByRole('table', { name: 'Finished jobs' }).getByRole('row').nth(1);
  await expect(row).toBeVisible();
  const box = await row.boundingBox();
  // A History job is a card of its eight labelled values (result, job, repository, branch, machine, waited, took, when):
  // about 245 px with the padding between them. A card past 300 px would be a column that wraps word by word.
  expect(box?.height ?? 0).toBeLessThan(300);
  expect(await noSideScroll(page)).toBe(true);
});
