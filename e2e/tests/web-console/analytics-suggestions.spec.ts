// CRSP746 (prototype LOOK215 `SuggestionsScreen`, `SuggestionScreen`): the actions of a suggestion at 360, 393 and
// 1300 px: Apply starts the plan and the row says applied, Hide 7 days on the suggestion page hides it, Show again
// on the hidden list brings it back. The layout of both pages is in analytics-layout.spec.ts.
import { expect, test, type Page } from '@playwright/test';
import { analyticsApi } from './analytics-fixtures';
import { at } from './insights-fixtures';

const finding = (over: Record<string, unknown> = {}) => ({
  id: 1,
  kind: 'wait.slot',
  scope: 'pool',
  area: 'pool',
  title: 'Add a slot to linux-box',
  fix: 'Add 1 job slot to linux-box.',
  evidence: { slots: 4 },
  minutes_saved_week: 40,
  action_kind: 'machine_slots',
  first_seen: at(-3000),
  last_seen: at(-5),
  ...over,
});

/** One suggestion whose state the actions change, as the controller does. */
const api = () => {
  const state = { applied: false, hidden: false };
  const current = () =>
    finding({
      ...(state.applied ? { resolved_at: at(0) } : {}),
      ...(state.hidden ? { dismissed_until: at(60 * 24 * 7) } : {}),
    });
  const mock = analyticsApi()
    .on('GET', '/api/v1/insights/findings', (c: { query: URLSearchParams }) => {
      const want = c.query.get('state');
      const mine = state.applied ? 'resolved' : state.hidden ? 'hidden' : 'open';
      return { items: (want ?? 'open') === mine ? [current()] : [], total: 1 };
    })
    .on('GET', '/api/v1/insights/findings/:id', () => current())
    .on('POST', '/api/v1/insights/findings/:id/plans', {
      id: 'plan-1',
      finding_id: 1,
      action_kind: 'machine_slots',
      state: 'draft',
      changes: [
        {
          target: 'm1',
          target_name: 'linux-box',
          field: 'job_slots',
          from: 4,
          to: 5,
          words: 'Add a slot.',
        },
      ],
      results: [],
      created_at: at(0),
    })
    .on('POST', '/api/v1/insights/plans/:id/start', () => {
      state.applied = true;
      return { id: 'plan-1', finding_id: 1, state: 'done', changes: [], results: [] };
    })
    .on('POST', '/api/v1/insights/findings/:id/dismiss', () => {
      state.hidden = true;
      return current();
    })
    .on('POST', '/api/v1/insights/findings/:id/unhide', () => {
      state.hidden = false;
      return current();
    });
  return mock;
};

for (const width of [360, 393, 1300]) {
  test.describe(`suggestions at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });
    const noSideways = async (page: Page) =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);

    test('Apply on the list starts the plan and the row says applied', async ({
      page,
    }) => {
      const mock = api();
      await mock.install(page);
      await page.goto('/analytics/suggestions');
      const pane = page.getByRole('region', { name: 'Suggestions' });
      await expect(pane.getByText('Add a slot to linux-box')).toBeVisible();
      await pane.getByRole('button', { name: /^Apply/ }).click();
      await expect(page.getByText('Applying', { exact: true }).first()).toBeHidden();
      expect(mock.count('POST', '/api/v1/insights/plans/plan-1/start')).toBe(1);
      // The open list is empty now; the applied chip holds the suggestion.
      await expect(page.getByText('No suggestion matches. Choose All.')).toBeVisible();
      // LOOK221 (CRSP753): under 700 px the filter bar is one folded line; its Filters button opens the chips in place.
      if (width < 700) await page.getByRole('button', { name: /^Filters/ }).click();
      await page
        .getByRole('group', { name: 'Status' })
        .getByText('applied 1', { exact: true })
        .click();
      await expect(pane.getByText('applied', { exact: true })).toBeVisible();
      await noSideways(page);
    });

    test('Hide 7 days on the suggestion page hides it, the hidden list says Show again', async ({
      page,
    }) => {
      const mock = api();
      await mock.install(page);
      await page.goto('/analytics/suggestions/1');
      await expect(
        page.getByRole('heading', { name: 'Add a slot to linux-box', level: 1 }),
      ).toBeVisible();
      await page.getByRole('button', { name: /^Hide 7 days/ }).click();
      await expect(
        page.getByText('Hidden for 7 days. It comes back if it still holds.'),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: /^Hide 7 days/ })).toHaveCount(0);
      expect(mock.count('POST', '/api/v1/insights/findings/1/dismiss')).toBe(1);
      await page.goto('/analytics/suggestions?status=hidden');
      const pane = page.getByRole('region', { name: 'Suggestions' });
      await pane.getByRole('button', { name: /^Show again/ }).click();
      await expect(page.getByText('No suggestion matches. Choose All.')).toBeVisible();
      expect(mock.count('POST', '/api/v1/insights/findings/1/unhide')).toBe(1);
      await noSideways(page);
    });

    test('Apply on the suggestion page marks it applied', async ({ page }) => {
      await api().install(page);
      await page.goto('/analytics/suggestions/1');
      const measured = page.getByRole('region', { name: 'Measured' });
      await expect(measured.getByRole('table')).toContainText('linux-box');
      // Apply is the page's one primary, in the shared action bar (UX-4, UX-71).
      await page
        .locator('.ds-action-bar')
        .getByRole('button', { name: /^Apply/ })
        .click();
      await expect(
        page.getByText('Applied. crsp checks the saving on the next runs.'),
      ).toBeVisible();
      await expect(measured.getByRole('button', { name: /^Hide 7 days/ })).toHaveCount(0);
      await noSideways(page);
    });
  });
}
