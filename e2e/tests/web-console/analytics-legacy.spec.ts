// CRSP754 (D394): the Legacy tab and each legacy page at 360, 393 and 1300 px: no console error, no sideways scroll.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';
import { insightsApi } from './insights-fixtures';

const api = () =>
  insightsApi(signedIn())
    .on('GET', '/api/v1/jobs/stats', { days: [], hours: [], forecast_points: [] })
    .on('GET', '/api/v1/jobs/groups', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } });

const PAGES = [
  '/analytics/legacy',
  '/analytics/tests',
  '/analytics/guardrails',
  '/analytics/insights',
  '/analytics/queue',
  '/analytics/finding/1',
];

for (const width of [360, 393, 1300]) {
  test.describe(`analytics legacy at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('Legacy is the last tab and lists the four pages', async ({ page }) => {
      await api().install(page);
      await page.goto('/analytics/legacy');
      const rows = page.getByRole('heading', { name: 'Legacy' });
      await expect(rows).toBeVisible();
      for (const name of ['Tests', 'Guardrails', 'Insights', 'Queue analysis'])
        await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
    });

    for (const path of PAGES) {
      test(`${path}: no console error, no sideways scroll`, async ({ page }) => {
        const errors: string[] = [];
        page.on('console', (m) => {
          if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text());
        });
        page.on('response', (r) => {
          if (
            r.status() === 404 &&
            !/doctor\/findings|\/api\/v1\/events|app-health/.test(r.url())
          )
            errors.push(`404 ${r.url()}`);
        });
        page.on('pageerror', (e) => errors.push(e.message));
        await api().install(page);
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBe(true);
        expect(errors).toEqual([]);
      });
    }

    test('Insights links to a finding page', async ({ page }) => {
      await api().install(page);
      await page.goto('/analytics/insights');
      await page
        .getByRole('link', { name: /Open the finding/ })
        .first()
        .click();
      await expect(page).toHaveURL(/\/analytics\/finding\/\d+$/);
    });
  });
}
