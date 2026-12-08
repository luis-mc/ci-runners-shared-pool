// CRSP406, CRSP695 (design system UX-93, component 66): a term explains itself. The Pool > Live machine card is gone by
// design (port plan P17/P18). On the machine page the Memory, CPU and Runners meters are one row of meters (component 128):
// they share one top and one height and no control is named only "?". The term button (a dotted underlined button named
// by its words) is on the machine's Setup page (Slots in use) and opens its answer by press and by keyboard.
import { expect, test } from '@playwright/test';
import { judgeLayout, measureDomLayout } from '../../../scripts/design/dom-layout';
import { machine, signedIn } from './fixtures';
import { frames } from './ux-guards';

const GIB = 1024 ** 3;
const big = machine({
  id: 'm1',
  name: 'GameRoomPC',
  facts: { threads: 32, cores: 16, memory_bytes: 31.7 * GIB },
  load: {
    memory_pct: 64,
    cpu_pct: 12,
    memory_known: true,
    cpu_known: true,
    sampled_at: '2026-11-14T10:00:00Z',
    stale: false,
  },
});

for (const width of [360, 393, 1300]) {
  test.describe(`term help on the machine pages at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    async function open(page: import('@playwright/test').Page, url: string) {
      await signedIn()
        .on('GET', '/api/v1/machines', { items: [big] })
        .on('GET', '/api/v1/machines/:id', big)
        .install(page);
      await page.goto(url);
      await frames(page);
    }

    test('Memory, CPU and Runners meters share a top and a height, and no control is named ?', async ({
      page,
    }) => {
      await open(page, '/pool/machines/m1');
      const meters = page.getByRole('meter');
      await expect(meters.first()).toBeVisible();
      const boxes: { x: number; y: number; width: number; height: number }[] = [];
      for (const name of ['Memory', 'CPU', 'Runners']) {
        const box = await page.getByRole('meter', { name, exact: true }).boundingBox();
        expect(box, name).not.toBeNull();
        boxes.push(box!);
      }
      for (const b of boxes.slice(1)) {
        expect(Math.abs(b.height - boxes[0]!.height)).toBeLessThanOrEqual(1);
        // Side by side on a wide screen, one above the other on a phone: either way each meter is as wide as the first.
        expect(Math.abs(b.width - boxes[0]!.width)).toBeLessThanOrEqual(1);
        if (width >= 600) expect(Math.abs(b.y - boxes[0]!.y)).toBeLessThanOrEqual(1);
      }
      const lone = await page.evaluate(
        () =>
          Array.from(document.querySelectorAll('button, [role=button], a')).filter(
            (e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim() === '?',
          ).length,
      );
      expect(lone).toBe(0);
      const problems = await measureDomLayout(page, {
        known: [],
        spaceVar: '--ds-space-',
        ready: () => frames(page),
      });
      const mine = problems.filter((p) => p.rule === 'meter-align');
      expect(judgeLayout('machine page term help', mine, []).unknown).toEqual([]);
    });

    test('the term opens its answer by press and by keyboard, and Escape closes it', async ({
      page,
    }) => {
      await open(page, '/pool/machines/m1');
      // CRSP735: the machine's Facts (Slots in use) are in the page's one More section; open it first.
      await page.getByText('More', { exact: true }).click();
      const term = page.getByRole('button', { name: 'Slots in use', exact: true });
      await term.click();
      const panel = page.getByRole('group', { name: 'Slots', exact: true });
      await expect(panel).toBeVisible();
      await expect(
        panel.getByRole('link', { name: 'More about this in Help' }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(panel).toHaveCount(0);
      await term.focus();
      await page.keyboard.press('Enter');
      await expect(panel).toBeVisible();
    });
  });
}
