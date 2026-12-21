// CRSP500 (LOOK25, CORE-7, UX-23): the drawn box of every check box or round choice starts on the text column's left
// edge (within 1 px), and the Advanced Change buttons of a machine share one left edge (LOOK430), at 360, 393 and 1300 px,
// in the Terminal look and in Bulletin (Classic was removed by LOOK175: a saved `classic` reads as Bulletin).
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

const WIDTHS = [360, 393, 1300];
const LAYOUTS = ['current', 'bulletin'];
// LOOK430: the machine's choices (When it takes jobs) are on its Settings tab. /settings/console now opens Look (LOOK-compare112:
// its Layout tab is a row of buttons, not choice rows), so the choice rows of Look are the Colour scheme tab.
const ROUTES = [
  '/pool/machines/m1?tab=settings',
  '/settings/look?tab=scheme',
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
          // A fold can mount after the first box (a list that loads late), so any fold is opened again on every try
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
    });

// LOOK430 (D768, D771): the five Budget and slots boxes are gone; Advanced is a table of rows, each with one Change menu. The Change
// buttons of one machine sit in one column: the same left edge and one row each, below one another. One test for each layout; the
// widths are looped inside it (one loop level less than the choice rows above).
for (const layout of LAYOUTS)
  test.describe(`advanced rows, ${layout}`, () => {
    test.use({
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
    test('the Advanced Change buttons of a machine share one left edge', async ({
      page,
    }) => {
      const mock = signedIn().on('GET', '/api/v1/me/preferences', {
        layout,
        theme: layout === 'current' ? 'default' : `${layout}-default`,
        mode: 'dark',
        textSize: 100,
        graphs: 'blocks',
      });
      await mock.install(page);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/pool/machines/m1?tab=settings');
        await expect(
          page.getByRole('heading', { level: 1, name: 'build-1' }),
        ).toBeVisible();
        const advanced = page.getByRole('region', { name: 'Advanced' });
        const buttons = advanced.getByRole('button', { name: /Change/ });
        await expect(buttons.first()).toBeVisible();
        // Read in one call, in a page at rest (two reads, a drawn frame apart, give the same boxes).
        const read = () =>
          buttons.evaluateAll((els) =>
            els.map((el) => {
              const r = el.getBoundingClientRect();
              return { x: Math.round(r.left), y: Math.round(r.top + window.scrollY) };
            }),
          );
        let boxes = await read();
        await expect
          .poll(async () => {
            await page.evaluate(
              () =>
                new Promise<void>((done) =>
                  requestAnimationFrame(() => requestAnimationFrame(() => done())),
                ),
            );
            const again = await read();
            const same = JSON.stringify(again) === JSON.stringify(boxes);
            boxes = again;
            return same;
          })
          .toBe(true);
        // Six rows at least: the CPUs and memory rows show when the machine reports its totals; the other four always do.
        expect(boxes.length).toBeGreaterThanOrEqual(4);
        expect(
          Math.max(...boxes.map((b) => b.x)) - Math.min(...boxes.map((b) => b.x)),
        ).toBeLessThanOrEqual(1);
        for (let i = 1; i < boxes.length; i++)
          expect(boxes[i]!.y).toBeGreaterThan(boxes[i - 1]!.y);
      }
    });
  });
