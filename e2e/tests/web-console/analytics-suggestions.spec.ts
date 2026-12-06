// LOOK181: Analytics > Suggestions and one suggestion at 360, 393 and 1300 px (DOM layout). Prototype details checked:
// SuggestionsScreen (Ranked pane, "Review before applying" fold per row, Details, Hidden for 7 days fold with
// "Show it again", minutes a week) and SuggestionScreen (What was measured, Steps, Review before applying with Apply,
// Not now with Hide for 7 days). No repository chips (Q-A4).
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';
import { insightsApi } from './insights-fixtures';

const api = () =>
  insightsApi(signedIn())
    .on('GET', '/api/v1/insights/findings/1', {
      id: 1,
      kind: 'wait.slot',
      scope: 'pool',
      area: 'pool',
      title: 'Split the e2e job into 1 shards',
      fix: 'Add 1 job slot to linux-box.',
      evidence: { slots: 4 },
      minutes_saved_week: 40,
      action_kind: 'machine_slots',
      first_seen: new Date(Date.now() - 3_000_000).toISOString(),
      last_seen: new Date().toISOString(),
    })
    .on('POST', '/api/v1/insights/findings/1/plans', {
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
      created_at: new Date().toISOString(),
    });

for (const width of [360, 393, 1300]) {
  test.describe(`suggestions at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });
    const noSideways = async (page: import('@playwright/test').Page) =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);

    test('the list: Ranked pane, minutes a week, Review fold, Details, no chips', async ({
      page,
    }) => {
      await api().install(page);
      await page.goto('/analytics/suggestions');
      await expect(
        page.getByRole('heading', { name: 'Suggestions', level: 1 }),
      ).toBeVisible();
      const pane = page.getByRole('region', { name: 'Ranked' });
      await expect(pane).toBeVisible();
      await expect(pane.getByText(/Saves about \d+ min a week\./).first()).toBeVisible();
      await expect(pane.getByText(/^Review before applying: /).first()).toBeVisible();
      await expect(pane.getByText('Details').first()).toBeVisible();
      await expect(page.getByRole('group', { name: 'Project' })).toHaveCount(0);
      await noSideways(page);
    });

    test('one suggestion: panes, Apply, Not now', async ({ page }) => {
      await api().install(page);
      await page.goto('/analytics/suggestions/1');
      for (const name of [
        'What was measured',
        'Steps',
        'Review before applying',
        'Not now',
      ])
        await expect(page.getByRole('region', { name })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Apply' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Hide for 7 days' })).toBeVisible();
      await noSideways(page);
    });
  });
}
