// UX-72, UX-49 (OPS42, LOOK178): the run page shows the run's jobs as lines in its Timeline pane; its lines are one line
// high on a desktop, and the page never scrolls sideways at phone and desktop width.
import { expect, test } from '@playwright/test';
import { RUN } from './run-page-fixture';
import { openRoute } from './ux-guards';

for (const width of [393, 1300]) {
  for (const mode of ['dark', 'light'] as const) {
    test(`run page at ${width} px, ${mode}: the Timeline pane, no sideways scroll`, async ({
      page,
    }) => {
      const mock = await openRoute(
        page,
        { url: '/runs/100', signedOut: false },
        { width, mode },
      );
      mock.on('GET', '/api/v1/runs/:id', RUN);
      await page.reload();
      await page.getByRole('heading', { name: 'Timeline', level: 2 }).waitFor();
      // The run page: the title, the Run pane and the Timeline pane with one line per job of the run.
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Add the run page (#52) · ci.yml #100 · app',
      );
      const timeline = page.getByRole('region', { name: 'Timeline' });
      const lines = timeline.getByRole('list', { name: /^Jobs of Add the run page/ });
      await expect(lines).toBeVisible();
      // A line picks its job (a button, no longer a link).
      const rows = lines.locator('.ds-row-timeline__line');
      await expect(rows).toHaveCount(4);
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
        const heights = await rows.evaluateAll((els) =>
          els.map((e) => Math.round(e.getBoundingClientRect().height)),
        );
        expect(heights.length).toBe(4);
        // UX-72 (v3): a line grows only because a value in it wraps; the shortest line is one line.
        expect(Math.min(...heights)).toBeLessThan(64);
      }
    });
  }
}

// LOOK179 (port P21): the job page never scrolls sideways at phone and desktop width (prototype `Job7Screen`, 393 and 1300 px).
for (const width of [393, 1300]) {
  test(`job page at ${width} px: the job card and the log do not scroll the page sideways`, async ({
    page,
  }) => {
    await openRoute(page, { url: '/runs/2/jobs/2', signedOut: false }, { width });
    await page.getByRole('heading', { level: 1 }).waitFor();
    await expect(page.getByRole('region', { name: 'Steps', exact: true })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);
  });
}
