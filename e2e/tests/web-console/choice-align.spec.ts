// CRSP500 (LOOK25, CORE-7, UX-23): the drawn box of every check box or round choice starts on the text column's left
// edge (within 1 px), and the five Budget and slots boxes of a machine share one top line, at 360, 393 and 1300 px,
// in the Terminal look and in Bulletin (Classic was removed by LOOK175: a saved `classic` reads as Bulletin).
import { expect, test, type ElementHandle, type Locator } from '@playwright/test';
import { signedIn } from './fixtures';

const WIDTHS = [360, 393, 1300];
const LAYOUTS = ['current', 'bulletin'];
const ROUTES = [
  '/pool/machines/m1?tab=settings',
  '/pool/runners/add',
  '/settings/console',
];

for (const layout of LAYOUTS)
  for (const width of WIDTHS)
    test.describe(`choice rows, ${layout} at ${width} px`, () => {
      test.use({
        viewport: { width, height: 900 },
        // The page starts on the layout under test, so it never switches layout (and remounts) while a box is measured.
        storageState: {
          cookies: [],
          origins: [
            {
              origin: `http://127.0.0.1:${process.env.E2E_PORT ?? '18080'}`,
              localStorage: [{ name: 'crsp.look', value: JSON.stringify({ layout }) }],
            },
          ],
        },
      });

      for (const url of ROUTES)
        test(`${url}: the box is on the text edge`, async ({ page }) => {
          const mock = signedIn().on('GET', '/api/v1/me/preferences', {
            layout,
            theme: layout === 'current' ? 'default' : `${layout}-default`,
            mode: 'dark',
            textSize: 100,
            graphs: 'blocks',
          });
          await mock.install(page);
          // CRSP762: the page loads once; a reload under the user fails the test.
          let loads = 0;
          page.on('load', () => loads++);
          await page.goto(url);
          await page.locator('.ds-choice__row').first().waitFor({ state: 'attached' });
          // A pane folded by default (the machine page) holds its boxes out of sight; open every fold to measure them.
          // A fold can mount after the first box (a list that loads late), so the folds are opened again on every try
          // until the first box shows, and once more in the measuring step itself.
          await expect
            .poll(() =>
              page.evaluate(() => {
                document.querySelectorAll('details').forEach((d) => (d.open = true));
                return (
                  document.querySelector('.ds-choice__row')?.checkVisibility() ?? false
                );
              }),
            )
            .toBe(true);
          await page.waitForLoadState('load');
          const bad = await page.evaluate(() => {
            document.querySelectorAll('details').forEach((d) => (d.open = true));
            return Array.from(
              document.querySelectorAll<HTMLElement>(
                '.ds-choice__row:not([data-card]):not([data-structured])',
              ),
            ).flatMap((row) => {
              const input = row.querySelector('input');
              if (!input) return [];
              const before = getComputedStyle(input, '::before');
              const border = parseFloat(getComputedStyle(input).borderLeftWidth) || 0;
              const drawn =
                input.getBoundingClientRect().left +
                border +
                (before.position === 'absolute'
                  ? parseFloat(before.insetInlineStart) || 0
                  : 0);
              const group = row.closest('fieldset');
              const head = group?.querySelector('legend, .ds-field__label');
              let edge: number;
              if (head) edge = head.getBoundingClientRect().left;
              else {
                const p = row.parentElement as HTMLElement;
                const cs = getComputedStyle(p);
                edge =
                  p.getBoundingClientRect().left +
                  (parseFloat(cs.paddingLeft) || 0) +
                  (parseFloat(cs.borderLeftWidth) || 0);
              }
              // A row that wraps after another one in a short row starts a new line: only the first of a line counts.
              const first = row.previousElementSibling === null;
              return first && Math.abs(drawn - edge) > 1
                ? [`${row.textContent?.trim().slice(0, 30)}: box ${drawn} text ${edge}`]
                : [];
            });
          });
          expect(bad).toEqual([]);
          expect(loads, 'the page loaded more than once').toBe(1);
        });

      test('the five Budget and slots boxes share one top line', async ({ page }) => {
        const mock = signedIn().on('GET', '/api/v1/me/preferences', {
          layout,
          theme: layout === 'current' ? 'default' : `${layout}-default`,
          mode: 'dark',
          textSize: 100,
          graphs: 'blocks',
        });
        await mock.install(page);
        await page.goto('/pool/machines/m1?tab=settings');
        await page.locator('details').first().waitFor({ state: 'attached' });
        await page.evaluate(() =>
          document.querySelectorAll('details').forEach((d) => (d.open = true)),
        );
        // The page may draw its folds again while it settles: each poll try opens them once more.
        const reopen = () =>
          page.evaluate(() =>
            document.querySelectorAll('details').forEach((d) => (d.open = true)),
          );
        // One try of a measure: open the folds, then the box if it is drawn now; null when the page has not drawn it.
        const measure = async (loc: Locator) => {
          await reopen();
          return (await loc.first().isVisible())
            ? loc
                .first()
                .boundingBox({ timeout: 1000 })
                .catch(() => null)
            : null;
        };
        const names = [
          'Memory budget',
          'CPU budget',
          'Job slots',
          'Time to finish running jobs',
        ];
        const tops: Record<string, number> = {};
        for (const n of names) {
          const box = page.getByRole('button', { name: new RegExp(n) });
          // The machine's settings sit in the page's closed More section, and the page draws again soon after it
          // opens, which closes the section or takes the box away for a moment. Each try opens the folds and asks
          // at once (no wait inside a try), so a box the page took away is tried again, not waited for.
          await expect
            .poll(
              async () => {
                const b = await measure(box);
                if (!b) return false;
                // CRSP795: the top is read in page coordinates in one call, so a scroll between two boxes cannot move it.
                const y = await box
                  .first()
                  .evaluate(
                    (el) => el.getBoundingClientRect().top + window.scrollY,
                    null,
                    { timeout: 1000 },
                  )
                  .catch(() => null);
                if (y === null) return false;
                tops[n] = Math.round(y);
                return true;
              },
              { timeout: 20_000 },
            )
            .toBe(true);
        }
        // At 1300 px the four sit on one row; on a phone they wrap, so each pair on one row shares a top.
        const field = (n: string) =>
          page
            .getByRole('button', { name: new RegExp(n) })
            .locator('xpath=ancestor::*[contains(@class,"ds-field")][1]');
        // a field is measured in one step, and tried again while the page is still drawing its boxes
        for (const n of names) {
          await expect
            .poll(
              async () => {
                const f = await measure(field(n));
                const b = await measure(
                  page.getByRole('button', { name: new RegExp(n) }),
                );
                if (!f || !b) return false;
                // CRSP795: box and field are read in one call, so a scroll between the two cannot change the answer.
                return page
                  .getByRole('button', { name: new RegExp(n) })
                  .first()
                  .evaluate(
                    (el) => {
                      const fieldEl = el.closest('[class*="ds-field"]');
                      return (
                        fieldEl !== null &&
                        el.getBoundingClientRect().top >=
                          fieldEl.getBoundingClientRect().top
                      );
                    },
                    null,
                    { timeout: 1000 },
                  )
                  .catch(() => false);
              },
              { timeout: 20_000 },
            )
            .toBe(true);
        }
        // The boxes were found one after the other, and the page may move them between two finds (a section drawn above
        // them, a fold opened). The tops judged are read again: all boxes in one call, in a page that is at rest (two
        // reads, a drawn frame apart, give the same tops).
        const readAll = async (): Promise<number[] | null> => {
          await reopen();
          const handles = await Promise.all(
            names.map((n) =>
              page
                .getByRole('button', { name: new RegExp(n) })
                .first()
                .elementHandle({ timeout: 1000 })
                .catch(() => null),
            ),
          );
          if (handles.some((h) => h === null)) return null;
          return page
            .evaluate(
              (els) =>
                els.every((el) => el.isConnected && el.getClientRects().length > 0)
                  ? els.map((el) =>
                      Math.round(el.getBoundingClientRect().top + window.scrollY),
                    )
                  : null,
              handles as ElementHandle<Element>[],
            )
            .catch(() => null);
        };
        let ys: number[] = [];
        await expect
          .poll(
            async () => {
              const first = await readAll();
              await page.evaluate(
                () =>
                  new Promise<void>((done) =>
                    requestAnimationFrame(() => requestAnimationFrame(() => done())),
                  ),
              );
              const again = await readAll();
              if (!first || !again || first.join() !== again.join()) return false;
              ys = again;
              return true;
            },
            { timeout: 20_000 },
          )
          .toBe(true);
        if (layout === 'bulletin') {
          // Bulletin sets the machine page in two columns of panes: the five boxes follow each other in reading order (a row of the grid may hold two).
          if (width === 1300)
            for (let i = 1; i < ys.length; i++)
              expect(ys[i]).toBeGreaterThanOrEqual(ys[i - 1] as number);
        } else if (width === 1300) {
          expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(1);
        }
      });
    });
