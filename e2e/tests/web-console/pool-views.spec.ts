// LOOK350 (B4; the snapshot checks look304, look310, look314): the Pool pages are `/pool/timeline`, `/pool/board`,
// `/pool/history`, `/pool/radar` and `/pool/map`; Timeline, Board and History show Runs or Jobs (`?show=jobs`); the Pool
// tab row reads six tabs and lights one; no page draws a breadcrumb; Full screen is one place at the end of the control
// row; the action row of the run page keeps its height with and without Debug shell. The 13 views of LOOK264 are gone
// with their screens (the old addresses open the not-found page, deep-link.spec.ts).
import { expect, test, type Page } from '@playwright/test';
import { signedIn } from './fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';

const api = () => jobsAndDoctor(signedIn());

const TABS = ['Repositories', 'Timeline', 'Board', 'Radar', 'Pool map', 'History'];
const tabs = (page: Page) =>
  page
    .getByRole('navigation', { name: 'Pool sections' })
    .or(page.getByRole('tablist', { name: 'Pool sections' }));
const lit = (page: Page) =>
  page.evaluate(() => {
    const t = document.querySelector('[aria-label="Pool sections"]');
    if (!t) return null;
    return {
      all: Array.from(t.querySelectorAll('[role=tab], a')).map((x) =>
        x.textContent?.trim(),
      ),
      on: Array.from(t.querySelectorAll('[role=tab], a'))
        .filter(
          (x) =>
            x.getAttribute('aria-selected') === 'true' ||
            x.getAttribute('aria-current') === 'page',
        )
        .map((x) => x.textContent?.trim()),
    };
  });
const crumbs = (page: Page) =>
  page
    .locator('nav[aria-label="You are here"], .ds-breadcrumbs, [data-frame-crumb]')
    .count();

test.describe('LOOK304: the Pool tabs and the Runs | Jobs switch', () => {
  test.use({ viewport: { width: 1300, height: 900 } });

  const VIEWS: [string, string][] = [
    ['timeline', 'Timeline'],
    ['board', 'Board'],
    ['history', 'History'],
    ['radar', 'Radar'],
    ['map', 'Pool map'],
  ];
  for (const [view, label] of VIEWS)
    test(`/pool/${view} reads the six tabs and lights ${label} only`, async ({
      page,
    }) => {
      await api().install(page);
      await page.goto(`/pool/${view}`);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await expect(tabs(page).first()).toBeVisible();
      const t = await lit(page);
      expect(t?.all).toEqual(TABS);
      expect(t?.on).toEqual([label]);
    });

  for (const view of ['timeline', 'board', 'history'])
    test(`/pool/${view}: Runs is pressed by default and Jobs sets ?show=jobs`, async ({
      page,
    }) => {
      await api().install(page);
      await page.goto(`/pool/${view}`);
      const sw = page.getByRole('group', { name: 'Show' });
      await expect(sw.getByRole('button', { name: 'Runs', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(page.getByRole('heading', { level: 1 }).first()).toHaveText('Runs');
      await sw.getByRole('button', { name: 'Jobs', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/pool/${view}\\?show=jobs`));
      await expect(page.getByRole('heading', { level: 1 }).first()).toHaveText('Jobs');
      expect((await lit(page))?.on).toEqual([view[0]!.toUpperCase() + view.slice(1)]);
      await sw.getByRole('button', { name: 'Runs', exact: true }).click();
      await expect(page).not.toHaveURL(/show=jobs/);
    });

  test('a run page lights the Timeline tab', async ({ page }) => {
    await api().install(page);
    await page.goto('/runs/100');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    expect((await lit(page))?.on).toEqual(['Timeline']);
  });
});

test.describe('LOOK310: no page draws a breadcrumb', () => {
  test.use({ viewport: { width: 1300, height: 900 } });
  for (const path of [
    '/runs/100',
    '/runs/100/jobs/1',
    '/pool/timeline',
    '/pool/board',
    '/pool/history',
    '/pool/radar',
    '/pool/map',
    '/settings',
  ])
    test(`${path} has no breadcrumb`, async ({ page }) => {
      await api().install(page);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      // The frame derives a trail until the page sets its own (none): wait for it to go.
      await expect.poll(() => crumbs(page)).toBe(0);
    });
});

test.describe('LOOK314: Full screen has one place; the action row of the run page is steady', () => {
  for (const width of [1300, 393])
    for (const path of [
      '/pool/timeline',
      '/pool/board',
      '/pool/history',
      '/pool/radar',
      '/pool/map',
      '/pool/timeline?show=jobs',
      '/pool/board?show=jobs',
      '/pool/history?show=jobs',
    ])
      test(`${path} at ${width} px: Full screen sits in the control row, over nothing`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await api().install(page);
        await page.goto(path);
        await expect(page.locator('.ds-view-frame').first()).toBeVisible();
        const r = await page.evaluate(() => {
          const fb = document.querySelector('.ds-view-frame__button button');
          if (!fb) return null;
          const q = fb.getBoundingClientRect();
          const row = fb.closest('.ds-page-controls')!.getBoundingClientRect();
          const body = document
            .querySelector('.ds-view-frame__body')!
            .getBoundingClientRect();
          const over = [
            ...Array.from(
              document.querySelectorAll(
                'main button, main a, main input, main select, main [role=tab]',
              ),
            ),
          ]
            .filter((e) => e !== fb && !fb.contains(e) && !e.contains(fb))
            .filter((e) => {
              const t = e.getBoundingClientRect();
              return (
                t.width > 0 &&
                t.height > 0 &&
                !(
                  t.right <= q.left ||
                  t.left >= q.right ||
                  t.bottom <= q.top ||
                  t.top >= q.bottom
                )
              );
            })
            .map((e) => e.textContent?.trim().slice(0, 20));
          return {
            over,
            inRow: q.top >= row.top - 1 && q.bottom <= row.bottom + 1,
            aboveBody: q.bottom <= body.top + 1,
            overflow: document.documentElement.scrollWidth - innerWidth,
          };
        });
        expect(r).not.toBeNull();
        expect(r!.over).toEqual([]);
        expect(r!.inRow).toBe(true);
        expect(r!.aboveBody).toBe(true);
        expect(r!.overflow).toBeLessThanOrEqual(0);
      });

  test('the action row of the run page has the same height on the run and on a job', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1300, height: 900 });
    await api().install(page);
    const height = async (path: string) => {
      await page.goto(path);
      await expect(page.locator('.ds-page-header__action').first()).toBeVisible();
      return page.evaluate(() =>
        Math.round(
          document.querySelector('.ds-page-header__action')!.getBoundingClientRect()
            .height,
        ),
      );
    };
    expect(await height('/runs/100/jobs/1')).toBe(await height('/runs/100'));
  });
});
