// UX-72, UX-49 (OPS42, LOOK178): the run page (prototype Run7Screen) lists the jobs in one pane, Jobs, with the
// failed, waiting and running ones first and the rest folded; its rows are one line high on a desktop, and the page
// never scrolls sideways at phone and desktop width. The timeline and the table that is its text alternative sit in
// the folded pane "More about this run" (Q-R6).
import { expect, test } from '@playwright/test';
import { RUN } from './run-page-fixture';
import { openRoute } from './ux-guards';

for (const width of [393, 1300]) {
  for (const mode of ['dark', 'light'] as const) {
    test(`run page at ${width} px, ${mode}: the Jobs pane, no sideways scroll`, async ({
      page,
    }) => {
      const mock = await openRoute(
        page,
        { url: '/pool/now/runs/100', signedOut: false },
        { width, mode },
      );
      mock.on('GET', '/api/v1/runs/:id', RUN);
      await page.reload();
      await page.getByRole('heading', { name: 'Jobs', level: 2 }).waitFor();
      // prototype Run7Screen: the result line, then the pane Jobs with the graph and the jobs of the run
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Add the run page (#52)',
      );
      const jobs = page.getByRole('region', { name: 'Jobs' });
      await expect(jobs.getByRole('group', { name: /^Jobs of run #100/ })).toBeVisible();
      // every job passed, so the front table is empty and all four jobs are folded under one line
      await expect(jobs.getByText('4 other jobs (passed)')).toBeVisible();
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth > document.documentElement.clientWidth,
        ),
      ).toBe(false);
      const frame = await page.evaluate(() => {
        const f = document.querySelector('.ds-table-frame');
        return f ? f.scrollWidth > f.clientWidth + 1 : false;
      });
      expect(frame).toBe(false);
      if (width >= 1300) {
        await page.getByText('4 other jobs (passed)').click();
        const heights = await page.evaluate(() => {
          const rows = Array.from(
            document.querySelectorAll<HTMLElement>(
              '[aria-label="Jobs"] table.ds-table tbody tr',
            ),
          );
          const button = document.querySelector(
            '[aria-label="Jobs"] table.ds-table tbody .ds-button',
          );
          return {
            button: button ? button.getBoundingClientRect().height : 0,
            heights: [
              ...new Set(rows.map((r) => Math.round(r.getBoundingClientRect().height))),
            ],
            count: rows.length,
          };
        });
        expect(heights.count).toBe(4);
        // UX-72 (v3): a row grows only because a value in it wraps; the shortest row is one line.
        expect(Math.min(...heights.heights)).toBeLessThan(heights.button * 2);
      }
    });
  }
}

// LOOK179 (port P21): the job page never scrolls sideways at phone and desktop width (prototype `Job7Screen`, 393 and 1300 px).
for (const width of [393, 1300]) {
  test(`job page at ${width} px: the job card and the log do not scroll the page sideways`, async ({
    page,
  }) => {
    await openRoute(page, { url: '/pool/now/jobs/2', signedOut: false }, { width });
    await page.getByRole('heading', { level: 1 }).waitFor();
    await expect(page.getByRole('region', { name: 'Job card' })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);
  });
}
