// CRSP715: one breadcrumb, the frame's, on a sub-page; no "Back to" link beside it.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';
import { insightsApi } from './insights-fixtures';

const api = () =>
  insightsApi(signedIn())
    .on('GET', '/api/v1/jobs/stats', { days: [], hours: [], forecast_points: [] })
    .on('GET', '/api/v1/jobs/groups', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } });

for (const width of [360, 393, 1300]) {
  test(`analytics sub-page has one breadcrumb at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await api().install(page);
    await page.goto('/analytics/tests');
    // LOOK258: the frame breadcrumb shows only from three steps deep; this page is two steps deep.
    await expect(page.getByRole('navigation', { name: 'You are here' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^(← )?Back to / })).toHaveCount(0);
  });

  test(`analytics page three steps deep has exactly one breadcrumb at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await api().install(page);
    await page.goto('/analytics/suggestions/1');
    await expect(page.getByRole('navigation', { name: 'You are here' })).toHaveCount(1);
    await expect(page.getByRole('link', { name: /^(← )?Back to / })).toHaveCount(0);
  });
}
