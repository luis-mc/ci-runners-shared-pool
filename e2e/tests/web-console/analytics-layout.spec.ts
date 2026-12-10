// CRSP746 (prototype LOOK215): every page of the Analytics area at 360, 393 and 1300 px (DOM layout). The page never
// scrolls sideways; each page shows the panes, filters and columns of the prototype; the area tab row (Overview,
// Suggestions, Savings, Compare, Charts, Run elsewhere, Run failures) is on every page and marks the page it is on.
// Insights, Queue analysis and the pages kept by address (Tests, Guardrails) stay reachable and out of the tab row.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { analyticsApi } from './analytics-fixtures';
import { overview } from './fixtures';
import { at } from './insights-fixtures';

const TABS = [
  'Overview',
  'Suggestions',
  'Savings',
  'Compare',
  'Charts',
  'Run elsewhere',
  'Run failures',
  // CRSP754 (owner decision D394): the last tab lists the console pages the prototype has no tab for.
  'Legacy',
];
const RANGES = ['24 h', '7 days', '14 days', '30 days', '90 days'];
// The panes of a page: the regions other than a table's sideways scroll box (CRSP753, LOOK223: every table sits in an
// always-on HScroll box, a region named "<caption>, scroll sideways").
const panes = (page: Page) =>
  // The action bar is a region too, but not a pane (UX-71).
  page
    .getByRole('region')
    .and(page.locator(':not(.ds-hscroll__box):not(.ds-action-bar)'));

for (const width of [360, 393, 1300]) {
  test.describe(`analytics at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });
    const wide = width >= 1000;
    const noSideways = async (page: Page) =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    type Box = { x: number; y: number; width: number; height: number };
    const boxes = async <T extends Locator[]>(
      ...els: T
    ): Promise<{ [K in keyof T]: Box }> =>
      (await Promise.all(
        els.map(async (e) => {
          const b = await e.boundingBox();
          if (!b) throw new Error('a pane has no box');
          return b;
        }),
      )) as { [K in keyof T]: Box };

    /** The filters of a page's toolbar. LOOK221 (CRSP753): under 700 px the filter bar is one folded line; its Filters
     * button opens the controls in place, in the group named Filters. */
    const filters = async (page: Page, name: string): Promise<Locator> => {
      if (width >= 700) return page.getByRole('group', { name: `${name} toolbar` });
      const fold = page.getByRole('button', { name: /^Filters/ });
      if ((await fold.getAttribute('aria-expanded')) !== 'true') await fold.click();
      return page.getByRole('group', { name: 'Filters', exact: true });
    };

    /** The page's frame: its title, the one tab row with this page marked, the Range filter in the control row. */
    const frame = async (
      page: Page,
      title: string,
      tab: string,
      opts: { range?: string | false } = {},
    ) => {
      await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
      const row = page.getByRole('tablist', { name: 'Analytics sections' });
      await expect(row).toBeVisible();
      expect(await row.getByRole('tab').allTextContents()).toEqual(TABS);
      await expect(row.getByRole('tab', { name: tab, exact: true })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(row.getByRole('tab', { selected: true })).toHaveCount(1);
      // The row never cuts a tab: every tab is inside the page's width.
      for (const b of await boxes(...(await row.getByRole('tab').all())))
        expect(b.x + b.width).toBeLessThanOrEqual(width + 1);
      if (opts.range !== false) {
        const bar = await filters(page, opts.range ?? title);
        const range = bar.getByRole('combobox', { name: 'Range' });
        await expect(range).toBeVisible();
        expect(await range.getByRole('option').allTextContents()).toEqual(RANGES);
        await expect(range).toHaveValue('14');
      }
    };

    test('Overview: four tiles, the Suggestions pane, three question panes, the More fold', async ({
      page,
    }) => {
      await analyticsApi().install(page);
      await page.goto('/analytics');
      await frame(page, 'Analytics', 'Overview');
      for (const [label, value] of [
        ['Could save', '65'],
        ['Saved', '$0.120'],
        ['Pass rate', '94'],
        ['Pool busy', '1 of 4'],
      ] as const) {
        const tile = page.getByRole('link', { name: new RegExp(`^${label}`) });
        await expect(tile).toBeVisible();
        await expect(tile).toContainText(value);
      }
      const suggestions = page.getByRole('region', { name: 'Suggestions', exact: true });
      await expect(suggestions).toBeVisible();
      await expect(
        suggestions.getByRole('button', { name: 'All suggestions' }),
      ).toBeVisible();
      const [slower, waiting, runner] = [
        page.getByRole('region', { name: 'Slower', exact: true }),
        page.getByRole('region', { name: 'Waiting why', exact: true }),
        page.getByRole('region', { name: 'Runner or code', exact: true }),
      ];
      for (const p of [slower, waiting, runner]) await expect(p).toBeVisible();
      await expect(runner).toContainText('The code');
      await expect(runner).toContainText('A flaky test');
      await expect(runner).toContainText('The runner or machine');
      await expect(runner).toContainText('Cancelled by a newer push');
      const [a, b, c] = await boxes(slower, waiting, runner);
      if (wide) {
        // Three panes side by side on one row.
        expect(Math.abs(a.y - b.y)).toBeLessThan(2);
        expect(Math.abs(b.y - c.y)).toBeLessThan(2);
        expect(a.x).toBeLessThan(b.x);
        expect(b.x).toBeLessThan(c.x);
      } else {
        // One column: the panes stack, one under the other, on one left edge.
        expect(Math.abs(a.x - b.x)).toBeLessThan(2);
        expect(Math.abs(b.x - c.x)).toBeLessThan(2);
        expect(a.y + a.height).toBeLessThanOrEqual(b.y + 1);
        expect(b.y + b.height).toBeLessThanOrEqual(c.y + 1);
      }
      const more = page.getByRole('region', { name: 'More', exact: true });
      await expect(more).toBeVisible();
      await expect(
        more.getByText(/^Tests, guardrails, waits by \d+ label sets/),
      ).toBeVisible();
      await noSideways(page);
    });

    test('Overview with no finished job says so', async ({ page }) => {
      await analyticsApi()
        .on('GET', '/api/v1/jobs/stats', { days: [], hours: [], forecast_points: [] })
        .install(page);
      await page.goto('/analytics');
      await frame(page, 'Analytics', 'Overview');
      await expect(
        page.getByText('No finished job yet. Analytics fills in as jobs finish.'),
      ).toBeVisible();
      await expect(page.getByRole('region', { name: 'Slower', exact: true })).toHaveCount(
        0,
      );
      await noSideways(page);
    });

    test('Suggestions: one table, Status chips, one action a row', async ({ page }) => {
      await analyticsApi().install(page);
      await page.goto('/analytics/suggestions');
      await frame(page, 'Suggestions', 'Suggestions');
      await filters(page, 'Suggestions');
      const chips = page.getByRole('group', { name: 'Status' });
      await expect(chips).toBeVisible();
      for (const chip of ['All 4', 'open 2', 'applied 1', 'hidden 1'])
        await expect(chips.getByText(chip, { exact: true })).toBeVisible();
      await expect(panes(page)).toHaveCount(1);
      const pane = page.getByRole('region', { name: 'Suggestions', exact: true });
      await expect(pane).toBeVisible();
      await expect(pane.getByRole('table', { name: 'Suggestions' })).toBeVisible();
      if (wide)
        for (const col of ['Suggestions', 'Saves', 'Confidence', 'Action'])
          await expect(pane.getByRole('columnheader', { name: col })).toBeVisible();
      // The open ones first by default: one Apply for the suggestion that has an action, a link for the other.
      await expect(pane.getByText('Split the e2e job into 1 shards')).toBeVisible();
      await expect(pane.getByRole('button', { name: /^Apply/ })).toHaveCount(1);
      await expect(pane.getByText('Add a slot to build-1')).toHaveCount(0);
      await chips.getByText('applied 1', { exact: true }).click();
      await expect(pane.getByText('Add a slot to build-1')).toBeVisible();
      await expect(pane.getByText('Split the e2e job into 1 shards')).toHaveCount(0);
      await chips.getByText('hidden 1', { exact: true }).click();
      await expect(pane.getByRole('button', { name: /^Show again/ })).toBeVisible();
      await chips.getByText('All 4', { exact: true }).click();
      await expect(pane.getByText('Add a slot to build-1')).toBeVisible();
      await expect(pane.getByText('Cache the node_modules folder')).toBeVisible();
      await expect(page.getByRole('group', { name: 'Project' })).toHaveCount(0);
      await noSideways(page);
    });

    test('One suggestion: the panes Measured and Steps, Apply and Hide 7 days', async ({
      page,
    }) => {
      await analyticsApi()
        .on('GET', '/api/v1/insights/findings/1', {
          ...{
            id: 1,
            kind: 'wait.slot',
            scope: 'pool',
            area: 'pool',
            evidence: { slots: 4 },
          },
          title: 'Add a slot to linux-box',
          fix: 'Add 1 job slot to linux-box.',
          minutes_saved_week: 40,
          action_kind: 'machine_slots',
          first_seen: at(-3000),
          last_seen: at(-5),
        })
        .install(page);
      await page.goto('/analytics/suggestions/1');
      await expect(
        page.getByRole('heading', { name: 'Add a slot to linux-box', level: 1 }),
      ).toBeVisible();
      await expect(
        page.getByText(/^Saves about 40 min a week\. Confidence /),
      ).toBeVisible();
      await expect(
        page.getByRole('tablist', { name: 'Analytics sections' }),
      ).toBeVisible();
      const measured = page.getByRole('region', { name: 'Measured', exact: true });
      const steps = page.getByRole('region', { name: 'Steps', exact: true });
      await expect(measured).toBeVisible();
      await expect(steps).toBeVisible();
      await expect(panes(page)).toHaveCount(2);
      // Apply is the page's one primary, so it sits in the shared action bar, not in the pane (UX-4, UX-71).
      const bar = page.locator('.ds-action-bar');
      await expect(bar.getByRole('button', { name: /^Apply/ })).toBeVisible();
      await expect(measured.getByRole('button', { name: /^Apply/ })).toHaveCount(0);
      await expect(measured.getByRole('button', { name: /^Hide 7 days/ })).toBeVisible();
      await expect(measured.getByText('Why', { exact: true })).toBeVisible();
      // The change to make, in numbers (Now and After), from the plan of the finding.
      await expect(measured.getByRole('table')).toBeVisible();
      const [m, s] = await boxes(measured, steps);
      expect(m.y + m.height).toBeLessThanOrEqual(s.y + 1);
      await noSideways(page);
    });

    test('Savings: three tiles and the tabs By repository and By machine', async ({
      page,
    }) => {
      await analyticsApi().install(page);
      await page.goto('/analytics/savings');
      await frame(page, 'Savings', 'Savings');
      await expect(
        page.getByText('Against GitHub-hosted runners, the last 14 days.'),
      ).toBeVisible();
      for (const tile of ['Saved', 'Minutes', 'Jobs'])
        await expect(page.getByText(tile, { exact: true }).first()).toBeVisible();
      const view = page.getByRole('tablist', { name: 'View' });
      expect(await view.getByRole('tab').allTextContents()).toEqual([
        'By repository',
        'By machine',
      ]);
      await expect(view.getByRole('tab', { name: 'By repository' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      const byRepo = page.getByRole('region', { name: 'By repository', exact: true });
      await expect(byRepo).toBeVisible();
      await expect(
        byRepo.getByText(
          /^Rates: Linux \$0\.008, Windows \$0\.016, macOS \$0\.08 a minute\./,
        ),
      ).toBeVisible();
      await view.getByRole('tab', { name: 'By machine' }).click();
      await expect(
        page.getByRole('region', { name: 'By machine', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'By repository', exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole('region', { name: 'By system', exact: true }),
      ).toHaveCount(0);
      await noSideways(page);
    });

    test('The Range filter sets one range for every page and reads the controller with it', async ({
      page,
    }) => {
      const mock = analyticsApi();
      await mock.install(page);
      await page.goto('/analytics/savings');
      await frame(page, 'Savings', 'Savings');
      await (
        await filters(page, 'Savings')
      )
        .getByRole('combobox', { name: 'Range' })
        .selectOption({ label: '7 days' });
      await expect(
        page.getByText('Against GitHub-hosted runners, the last 7 days.'),
      ).toBeVisible();
      await expect(page).toHaveURL(/days=7/);
      // The words and the address change at once; the request follows, and the mock records it when it answers.
      await expect
        .poll(() =>
          mock.calls.some(
            (c) => c.path === '/api/v1/savings' && c.query.get('days') === '7',
          ),
        )
        .toBe(true);
      // The tab row keeps it: the next page speaks of the same range.
      await page.getByRole('tab', { name: 'Run elsewhere' }).click();
      await expect(
        page.getByText(/^2 jobs ran off the pool in the last 7 days, \$5\.60\.$/),
      ).toBeVisible();
      await expect(
        (await filters(page, 'Run elsewhere')).getByRole('combobox', { name: 'Range' }),
      ).toHaveValue('7');
      await noSideways(page);
    });

    test('Compare: the Repository filter, and the comparison loads by itself', async ({
      page,
    }) => {
      const mock = analyticsApi();
      await mock.install(page);
      await page.goto('/analytics/compare');
      await frame(page, 'Compare', 'Compare');
      const bar = await filters(page, 'Compare');
      const repo = bar.getByRole('combobox', { name: 'Repository' });
      await expect(repo).toBeVisible();
      await expect(
        page.getByText('app on crsp and on GitHub-hosted runners, the last 14 days.'),
      ).toBeVisible();
      // No Compare button: nothing is pressed for the numbers to show.
      await expect(
        page.getByRole('button', { name: 'Compare', exact: true }),
      ).toHaveCount(0);
      const jobs = page.getByRole('region', { name: 'Jobs', exact: true });
      await expect(jobs).toBeVisible();
      await expect(jobs.getByText('build', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('Median On crsp')).toBeVisible();
      if (wide)
        for (const col of ['Job', 'On crsp', 'GitHub-hosted', 'Would cost'])
          await expect(jobs.getByRole('columnheader', { name: col })).toBeVisible();
      expect(mock.calls.some((c) => c.path === '/api/v1/compare')).toBe(true);
      await noSideways(page);
    });

    test('Charts: the panes on the shared range and the CSV export', async ({ page }) => {
      await analyticsApi().install(page);
      await page.goto('/analytics/charts');
      await frame(page, 'Charts', 'Charts');
      for (const name of [
        'Jobs per day',
        'Wait per day, slow end',
        'Run time per day',
        'CPU and memory, pool average',
        'Forecast, next 7 days',
        'Busiest hours',
      ])
        await expect(page.getByRole('region', { name })).toBeVisible();
      await expect(
        page.getByRole('region', {
          name: 'Free CPU, with and without a reservation',
          exact: true,
        }),
      ).toHaveCount(0);
      await expect(
        page
          .getByRole('group', { name: 'Charts toolbar' })
          .getByRole('button', { name: 'Export as CSV' }),
      ).toBeVisible();
      const [a, b] = await boxes(
        page.getByRole('region', { name: 'Jobs per day', exact: true }),
        page.getByRole('region', { name: 'Wait per day, slow end', exact: true }),
      );
      // Two columns of panes on a wide page, one on a phone.
      if (wide) expect(Math.abs(a.y - b.y)).toBeLessThan(2);
      else expect(b.y).toBeGreaterThan(a.y + a.height - 1);
      await noSideways(page);
    });

    test('Run elsewhere: Reason chips and the table Job, Ran on, Reason, Cost, Action', async ({
      page,
    }) => {
      await analyticsApi().install(page);
      await page.goto('/analytics/elsewhere');
      await frame(page, 'Run elsewhere', 'Run elsewhere');
      await expect(
        page.getByText('2 jobs ran off the pool in the last 14 days, $5.60.'),
      ).toBeVisible();
      await filters(page, 'Run elsewhere');
      const chips = page.getByRole('group', { name: 'Reason' });
      for (const chip of ['no crsp label 1', 'Cloud overflow 1', 'not on the pool 0'])
        await expect(chips.getByText(chip, { exact: true })).toBeVisible();
      const pane = page.getByRole('region', { name: 'Run elsewhere', exact: true });
      await expect(pane.getByRole('table', { name: 'Run elsewhere' })).toBeVisible();
      if (wide)
        for (const col of ['Job', 'Ran on', 'Reason', 'Cost', 'Action'])
          await expect(pane.getByRole('columnheader', { name: col })).toBeVisible();
      await expect(pane.getByText('$4.20')).toBeVisible();
      // Move to the pool cannot be pressed yet, and says why; Cloud overflow's row keeps it on the pool.
      await expect(
        pane.getByRole('button', { name: /^Move to the pool/ }),
      ).toBeDisabled();
      await expect(pane.getByRole('button', { name: /^Keep on the pool/ })).toBeVisible();
      await chips.getByText('Cloud overflow 1', { exact: true }).click();
      await expect(pane.getByText('deploy of docs')).toBeVisible();
      await expect(pane.getByText('build of app')).toHaveCount(0);
      await noSideways(page);
    });

    test('Run failures: ranked workflows and the flake rate', async ({ page }) => {
      await analyticsApi().install(page);
      await page.goto('/analytics/failures');
      await frame(page, 'Run failures', 'Run failures', { range: false });
      await expect(
        page.getByRole('region', { name: 'Failure rate by workflow', exact: true }),
      ).toBeVisible();
      await expect(page.getByText('50% failed (5 of 10 runs, 2 flaky)')).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'Flake rate', exact: true }),
      ).toBeVisible();
      // The page's one primary, in the shared action bar (UX-4, UX-71).
      await expect(
        page
          .locator('.ds-action-bar')
          .getByRole('button', { name: 'Open the latest failed run' }),
      ).toBeVisible();
      await noSideways(page);
    });

    test('Tests, Guardrails and Insights answer by address and are not in the tab row', async ({
      page,
    }) => {
      await analyticsApi().install(page);
      for (const [path, heading] of [
        ['/analytics/tests', 'Tests'],
        ['/analytics/guardrails', 'Guardrails'],
        ['/analytics/insights', 'Insights'],
      ] as const) {
        await page.goto(path);
        await expect(
          page.getByRole('heading', { name: heading, level: 1 }),
        ).toBeVisible();
        // They are not pages of the tab row: no tab opens them.
        await expect(page.getByRole('tab', { name: heading, exact: true })).toHaveCount(
          0,
        );
        await noSideways(page);
      }
    });

    test('Insights: Waits and the Runner timeline below the tiles', async ({ page }) => {
      await analyticsApi().install(page);
      await page.goto('/analytics/insights');
      const waits = page.getByRole('region', { name: 'Waits', exact: true });
      await expect(
        waits.getByRole('columnheader', { name: 'Slowest 10%' }),
      ).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'Runner timeline', exact: true }).first(),
      ).toBeVisible();
      await noSideways(page);
    });

    test('Queue Analysis has the Reserved chip and the Reservation pane', async ({
      page,
    }) => {
      const queued = {
        id: 5,
        repository: 'octo/app',
        run_id: 9,
        run_attempt: 1,
        github_job_id: 5,
        job_name: 'big',
        state: 'queued',
        labels: [],
        queue_position: 1,
        wait_reason: 'reserved',
      };
      await analyticsApi()
        .on('GET', '/api/v1/overview', {
          ...overview(),
          queued: [queued],
          queued_count: 1,
        })
        .on('GET', '/api/v1/timeline', {
          now: at(0),
          from: at(-360),
          to: at(60),
          more_before: false,
          rows: [
            {
              key: 'm1:1',
              machine_id: 'm1',
              machine_name: 'build-1',
              slot: 1,
              label: 'build-1 slot 1',
            },
            {
              key: 'm1:waiting',
              machine_id: 'm1',
              machine_name: 'build-1',
              label: 'build-1 waiting',
            },
          ],
          bars: [
            {
              id: 'job-5',
              job_id: 5,
              row_id: 'm1:waiting',
              state: 'reserved',
              label: 'big',
              start: at(0),
              detail: 'is reserved: build-1 keeps room free for it',
            },
            {
              id: 'job-6',
              job_id: 6,
              row_id: 'm1:1',
              state: 'timer_ran_out',
              label: 'slow',
              start: at(-40),
              expires_at: at(1),
              detail: 'slow ran out of time',
            },
          ],
        })
        .install(page);
      await page.goto('/analytics/queue');
      await expect(
        page.getByRole('button', { name: 'Reserved 1', exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Reservation' })).toBeVisible();
      await noSideways(page);
    });
  });
}
