// CRSP412 (design system CORE-7, UX-4, UX-6, UX-10, UX-14, UX-38, UX-69, components 4, 43, 75): the
// findings of the console review stay fixed at 360, 393 and 1300 px. The pages read the review fixture
// (review-fixtures.ts), so Settings, Notices and the machine pages have rows to draw.
import { expect, test, type Page } from '@playwright/test';
import { domLayoutSource } from '../../../scripts/design/dom-layout';
import { signedIn } from './fixtures';
import { insightsApi } from './insights-fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';
import { installReview, reviewApi } from './review-fixtures';
import { frames, settle } from './ux-guards';

test.describe.configure({ mode: 'parallel' });

const WIDTHS = [
  { width: 360, height: 780 },
  { width: 393, height: 852 },
  { width: 1300, height: 900 },
];

async function open(page: Page, url: string, width: number, height: number) {
  const mock = reviewApi(insightsApi(jobsAndDoctor(signedIn())));
  mock.on('GET', '/api/v1/me/preferences', { theme: 'dark' });
  await installReview(page, mock);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem('crsp.theme-name', 'terminal');
      window.localStorage.setItem('crsp.theme-mode', 'dark');
    } catch {
      // storage blocked: the default theme is fine
    }
  });
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await settle(page, 'dark');
  await frames(page);
}

/** The distinct rows (rounded tops) the elements of a locator sit on. */
async function rows(page: Page, selector: string): Promise<number> {
  return page
    .locator(selector)
    .evaluateAll(
      (els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size,
    );
}

for (const { width, height } of WIDTHS) {
  test.describe(`${width} px`, () => {
    test('a wizard keeps its steps on one wrapping row (component 4, not stacked)', async ({
      page,
    }) => {
      await open(page, '/pool/machines/add', width, height);
      const n = await page.locator('.ds-steps__item').count();
      // D794, D806, D807 (LOOK439): Add a machine is Find, Open it there, Joining, Get ready, Check, Done (LOOK508, no Runners step).
      expect(n).toBe(6);
      expect(await rows(page, '.ds-steps__item')).toBeLessThan(n);
    });

    test('the path forward of a suggestion is one step to a row (component 75)', async ({
      page,
    }) => {
      await open(page, '/analytics/finding/1', width, height);
      const n = await page.locator('.ds-numsteps__item').count();
      expect(n).toBeGreaterThan(1);
      expect(await rows(page, '.ds-numsteps__item')).toBe(n);
    });

    test('Compare says what it shows and loads by itself (UX-6)', async ({ page }) => {
      await open(page, '/analytics/compare', width, height);
      // CRSP746 (prototype LOOK215): no Compare button and no "Nothing compared yet": the lead names the repository
      // and the range, the Repository filter is in the page top, and the jobs read starts on its own.
      // LOOK221 (CRSP753): under 700 px the filter bar is one folded line; its Filters button opens the filters in place,
      // in the group named Filters.
      if (width < 700) await page.getByRole('button', { name: /^Filters/ }).click();
      await expect(
        page
          .getByRole('group', {
            name: width < 700 ? 'Filters' : 'Compare toolbar',
            exact: true,
          })
          .getByRole('combobox', { name: 'Repository' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Compare', exact: true }),
      ).toHaveCount(0);
      await expect(page.getByText(/^Nothing compared yet\./)).toHaveCount(0);
    });

    test('Change pool with nothing chosen keeps Turn on off, with the reason (UX-4)', async ({
      page,
    }) => {
      await open(page, '/pool/repositories/change?to=on', width, height);
      await expect(page.getByRole('button', { name: /^Turn on/ })).toBeDisabled();
      await expect(
        page.getByText('Tick the repositories in Pool setup first.'),
      ).toBeVisible();
    });

    test('Notices says each summary once per row (UX-14)', async ({ page }) => {
      await open(page, '/notices', width, height);
      const first = page
        .getByRole('table', { name: 'Notices of the last 30 days' })
        .getByRole('row')
        .nth(1);
      await expect(first.getByText(/stopped answering/)).toHaveCount(1);
      // UX-10: no status word runs out of its cell (the hourly-summary word is the longest).
      const out = await page
        .locator('.ds-table td .ds-status')
        .evaluateAll(
          (els) =>
            els.filter(
              (e) =>
                e.getBoundingClientRect().right >
                (e.closest('td')?.getBoundingClientRect().right ?? 0) + 1,
            ).length,
        );
      expect(out).toBe(0);
    });

    // CRSP636, prototype detail (UX-114, SETTING_BAR_WORDS): the bar of a setting's own page says "Nothing changed yet."
    test('the edit bar says Nothing changed yet once (UX-38)', async ({ page }) => {
      // CRSP767: Repositories left Settings (Pool configuration has it now); Stay signed in keeps a setting's own bar.
      await open(page, '/settings/sign-in', width, height);
      const bar = page.getByRole('region', { name: 'Actions' });
      // Once on screen: the same words are also read out as the reason of Save, in a visually hidden span.
      await expect(
        bar
          .getByText(/^Nothing changed yet/)
          .and(page.locator(':not(.ds-visually-hidden)')),
      ).toHaveCount(1);
    });

    test('a theme preview keeps its sample button inside it', async ({ page }) => {
      await open(page, '/settings/themes', width, height);
      const out = await page.locator('.ds-theme-preview').evaluateAll(
        (els) =>
          els.filter((p) => {
            const b = p.querySelector('.ds-theme-preview__button');
            return (
              b && b.getBoundingClientRect().right > p.getBoundingClientRect().right + 1
            );
          }).length,
      );
      expect(out).toBe(0);
    });

    for (const url of [
      '/settings/networking',
      '/settings/repositories',
      '/settings/data',
      '/settings/themes',
      '/pool/machines/add',
      '/pool/machines/m1',
    ])
      test(`no field-row breach on ${url} (component 43)`, async ({ page }) => {
        await open(page, url, width, height);
        const found =
          await page.evaluate<{ rule: string; text: string }[]>(domLayoutSource());
        expect(found.filter((f) => f.rule === 'field-row').map((f) => f.text)).toEqual(
          [],
        );
      });

    if (width === 1300) {
      test('short choice lists share one row (CORE-7, component 43)', async ({
        page,
      }) => {
        await open(page, '/pool/machines/add', width, height);
        // D794, D807 (LOOK439): the join list ("Run a command") is gone; the link is the one way, and its short lists are the
        // three systems of Open on that computer, which Next opens after Not listed.
        await page.getByRole('radio', { name: /^Not listed/ }).check();
        await page.getByRole('button', { name: 'Next' }).click();
        const windows = await page.getByRole('radio', { name: 'Windows' }).boundingBox();
        const linux = await page.getByRole('radio', { name: 'Linux' }).boundingBox();
        // side by side: the systems share one band, left to right.
        expect((linux?.x ?? 0) - (windows?.x ?? 0)).toBeGreaterThan(100);
        expect(Math.abs((windows?.y ?? 0) - (linux?.y ?? 999))).toBeLessThan(10);
      });
    } else {
      test('the phone header hides the Commands key hint (UX-69)', async ({ page }) => {
        await open(page, '/', width, height);
        await expect(page.locator('.ds-header__commands > .ds-kbd')).toBeHidden();
      });
    }
  });
}
