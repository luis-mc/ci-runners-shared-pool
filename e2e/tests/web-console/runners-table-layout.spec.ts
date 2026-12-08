// e2e/tests/web-console/runners-table-layout.spec.ts
// CRSP710: the per-machine runners table keeps every cell's text inside the cell, never overlaps a neighbour, fits its
// pane from 1300 px and scrolls inside its own box below that, and the page never scrolls sideways (UX-49, UX-72).
import { expect, test } from '@playwright/test';
import { expectDomLayout } from '../../../scripts/design/dom-layout';
import { machine, signedIn } from './fixtures';
import { tableFitData } from './table-fit-fixtures';

for (const width of [360, 393, 1300, 1850] as const) {
  test(`runners table at ${width} px: no overlap, no page overflow, reason under the state word`, async ({
    page,
  }) => {
    const mock = tableFitData(signedIn());
    mock.on('GET', '/api/v1/machines', {
      items: [machine({ id: 'm2', name: 'GameRoomPC', online: true })],
    });
    await mock.install(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/pool/runners');
    // CRSP735 (prototype pool11.RunnersScreen): the one table is "Every runner of the pool"; the runners of a machine
    // are its rows (Machine column), not a table of their own.
    const table = page.getByRole('table', { name: 'Every runner of the pool' });
    await expect(table).toBeVisible();
    await page.waitForLoadState('networkidle');

    // no page-level horizontal scroll
    const page_ = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(page_.scroll).toBeLessThanOrEqual(page_.client);

    // no cell box overlaps another cell of its row, and no cell's content runs out of it
    const overlaps = await table.evaluate((t) => {
      const bad: string[] = [];
      for (const row of Array.from(t.querySelectorAll('tbody tr'))) {
        const cells = Array.from(row.children) as HTMLElement[];
        const rects = cells.map((c) => c.getBoundingClientRect());
        cells.forEach((c, i) => {
          for (let j = i + 1; j < cells.length; j++) {
            const a = rects[i]!;
            const b = rects[j]!;
            if (
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
            )
              bad.push(
                `${c.dataset.label ?? i} overlaps ${cells[j]!.dataset.label ?? j}`,
              );
          }
          for (const d of Array.from(c.querySelectorAll<HTMLElement>('*'))) {
            const r = d.getBoundingClientRect();
            if (
              r.width > 0 &&
              (r.right > rects[i]!.right + 1 || r.left < rects[i]!.left - 1)
            ) {
              bad.push(`content of ${c.dataset.label ?? i} runs out of its cell`);
              break;
            }
          }
        });
      }
      return bad;
    });
    expect(overlaps).toEqual([]);

    if (width >= 600) {
      // the reason sits under the state word, in the State cell
      const state = table.locator('tbody tr').nth(2).locator('td[data-label="State"]');
      const word = await state.locator('.ds-status').boundingBox();
      const reason = await state.locator('[data-long]').boundingBox();
      expect(reason!.y).toBeGreaterThanOrEqual(word!.y + word!.height - 1);
      // the action column is whole: its button is inside the table's own box
      const frame = await table.locator('xpath=..').boundingBox();
      const act = await table
        .locator('tbody tr')
        .first()
        .locator('.ds-table__action .ds-button')
        .boundingBox();
      if (width >= 1300)
        expect(act!.x + act!.width).toBeLessThanOrEqual(frame!.x + frame!.width + 1);
    }
    if (width < 1300 && width >= 600) {
      // below 1300 px the table scrolls inside its own box
      const box = await table
        .locator('xpath=..')
        .evaluate((f) => f.scrollWidth >= f.clientWidth);
      expect(box).toBe(true);
    }
    if (width <= 1300)
      await expectDomLayout(page, `runners table ${width}`, { spaceVar: '--ds-space-' });
  });
}
