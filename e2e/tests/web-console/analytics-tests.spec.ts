// LOOK184 (prototype tests6.tsx TestsPane, GuardrailsPane): Analytics > Tests and Guardrails. Each page is one pane with
// its fold open: Tests has four Disclosures (the folds of the prototype) and the one list of report formats (Q-A6);
// Guardrails has one trend row per guardrail G1 to G7 with its words. Neither page scrolls sideways at 360, 393, 1300 px.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';
import { insightsApi } from './insights-fixtures';

const api = () =>
  insightsApi(signedIn())
    .on('GET', '/api/v1/jobs/stats', { days: [], hours: [], forecast_points: [] })
    .on('GET', '/api/v1/jobs/groups', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } });

for (const width of [360, 393, 1300]) {
  test.describe(`analytics tests and guardrails at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });
    const noSideways = async (page: import('@playwright/test').Page) =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);

    test('Tests: four folds, one list of report formats, a link to History', async ({
      page,
    }) => {
      await api().install(page);
      await page.goto('/analytics/tests');
      const pane = page.getByRole('region', { name: 'Tests' });
      for (const fold of [
        /^Slowest tests: \d+$/,
        /^Flaky tests: \d+$/,
        /^Duplicated tests: \d+$/,
        /^Tests that check nothing: \d+$/,
      ])
        await expect(pane.getByText(fold)).toBeVisible();
      await expect(
        pane.getByText(/JUnit, Playwright, vitest, go test, nextest and TRX/),
      ).toBeVisible();
      await expect(pane.getByRole('link', { name: 'History' })).toBeVisible();
      await noSideways(page);
    });

    test('Guardrails: G1 to G7 with the break count in words and 8-week bars', async ({
      page,
    }) => {
      await api().install(page);
      await page.goto('/analytics/guardrails');
      const pane = page.getByRole('region', { name: 'Guardrails' });
      await expect(pane.getByText('G1 Every test has a time limit')).toBeVisible();
      await expect(pane.getByText('G7 Test times are reported')).toBeVisible();
      await expect(pane.getByText('3 breaks', { exact: true })).toBeVisible();
      await expect(pane.getByText('holds')).toHaveCount(6);
      await expect(
        pane.getByRole('img', { name: /G1 breaks over 8 weeks/ }),
      ).toBeVisible();
      await noSideways(page);
    });
  });
}
