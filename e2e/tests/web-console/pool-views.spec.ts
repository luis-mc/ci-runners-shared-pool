// LOOK264 (D458, D470): Pool > Runs and Pool > Jobs offer the same 13 views in every layout: List, Timeline, then the 11
// pictures in one fixed order. Each view is opened once on Runs and once on Jobs under the default layout of the gate
// (no per-layout loop: the look of each layout is the parity run's job). The tab is selected, the picture draws its
// landmark inside the page, the address keeps the choice, and the console logs no error.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { signedIn } from './fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';

const api = () => jobsAndDoctor(signedIn());

const VIEWS = [
  { id: 'steps', tab: 'Steps', landmark: /build-1/ },
  { id: 'board', tab: 'Board', landmark: /Where the jobs are|octo\/app/ },
  { id: 'radar', tab: 'Radar', landmark: /build-1/ },
  { id: 'tree', tab: 'Tree', landmark: /build-1/ },
  { id: 'table', tab: 'Table', landmark: /build-1/ },
  { id: 'map', tab: 'Pool map', landmark: /build-1/ },
  { id: 'gates', tab: 'Gates', landmark: /build-1/ },
  { id: 'telemetry', tab: 'Telemetry', landmark: /Jobs over time/ },
  { id: 'yard', tab: 'Yard', landmark: /build-1/ },
  { id: 'session', tab: 'Session', landmark: /build-1/ },
  { id: 'worksheet', tab: 'Worksheet', landmark: /build-1/ },
] as const;

const ROW = ['List', 'Timeline', ...VIEWS.map((v) => v.tab)];

const rowOf = (page: Page) => page.getByRole('tablist', { name: 'View' });

for (const path of ['/runs', '/jobs']) {
  test.describe(`${path}: the 13 views`, () => {
    test.use({ viewport: { width: 1300, height: 900 } });

    test('the row has the 13 tabs in the fixed order and opens on List', async ({
      page,
    }) => {
      await api().install(page);
      await page.goto(path);
      const tabs = rowOf(page).getByRole('tab');
      await expect(tabs).toHaveText(ROW);
      await expect(
        rowOf(page).getByRole('tab', { name: 'List', selected: true }),
      ).toBeVisible();
    });
  });
}

/** Each case runs in a page of its own at 1300 px, as it did when it was a test of its own. */
async function inOwnPage(browser: Browser, check: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  try {
    await check(await context.newPage());
  } finally {
    await context.close();
  }
}

// OPS107 (TC-1): every view on Runs and on Jobs is one step of one test, so a failure names its case.
const CASES = ['/runs', '/jobs'].flatMap((path) => VIEWS.map((v) => ({ path, v })));

test.describe(() => {
  // The same 30 s per case each case had as a test of its own.
  test.describe.configure({ timeout: CASES.length * 30_000 });

  test('/runs and /jobs: each of the 11 picture views draws its picture', async ({
    browser,
  }) => {
    for (const { path, v } of CASES)
      await test.step(`${path}: ${v.tab} draws its picture`, () =>
        inOwnPage(browser, async (page) => {
          const errors: string[] = [];
          page.on('pageerror', (e) => errors.push(e.message));
          page.on('console', (m) => {
            // A request the mock has no answer for is the mock's gap, not the page's error.
            if (m.type() === 'error' && !m.text().startsWith('Failed to load resource'))
              errors.push(m.text());
          });
          await api().install(page);
          await page.goto(path);
          await rowOf(page).getByRole('tab', { name: v.tab, exact: true }).click();
          await expect(
            rowOf(page).getByRole('tab', { name: v.tab, exact: true, selected: true }),
          ).toBeVisible();
          expect(new URL(page.url()).searchParams.get('view')).toBe(v.id);
          await expect(
            page.getByRole('main').getByText(v.landmark).first(),
          ).toBeVisible();
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          ).toBe(true);
          expect(errors).toEqual([]);
        }));
  });
});

test.describe('an old address', () => {
  test('?view=visual opens the Radar picture', async ({ page }) => {
    await api().install(page);
    await page.goto('/runs?view=visual');
    await expect(
      rowOf(page).getByRole('tab', { name: 'Radar', exact: true, selected: true }),
    ).toBeVisible();
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('the 13 tabs wrap inside the page and every one can be reached (D470)', async ({
    page,
  }) => {
    await api().install(page);
    await page.goto('/runs');
    await expect(rowOf(page).getByRole('tab')).toHaveCount(13);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBe(true);
    const last = rowOf(page).getByRole('tab', { name: 'Worksheet', exact: true });
    await last.click();
    await expect(last).toHaveAttribute('aria-selected', 'true');
  });
});
