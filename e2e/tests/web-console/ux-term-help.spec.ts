// CRSP406 (design system UX-93, component 66): a term explains itself. On the Pool > Live machine card the Memory, CPU and Slots rows
// of a machine card are one list: their labels, bars and values share edges and one row height, the Slots label is the
// term (a dotted underlined button named by its words), and no control in the whole screen is named only "?".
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
  test.describe(`term help on the Pool > Live card at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    async function open(page: import('@playwright/test').Page) {
      await signedIn()
        .on('GET', '/api/v1/machines', { items: [big] })
        .on('GET', '/api/v1/machines/:id', big)
        .install(page);
      await page.goto('/pool/live');
      const card = page.getByRole('region', { name: 'GameRoomPC' });
      await expect(card.getByRole('meter', { name: 'Slots' })).toBeVisible();
      await frames(page);
      return card;
    }

    test('Memory, CPU and Slots rows share edges and height, and no control is named ?', async ({
      page,
    }) => {
      const card = await open(page);
      const rect = async (name: string) => {
        const row = card
          .locator('.ds-level')
          .filter({ has: page.getByRole('meter', { name }) });
        const [bar, label, value, whole] = await Promise.all([
          row.locator('.ds-level__bar').boundingBox(),
          row.locator('.ds-level__name').boundingBox(),
          row.locator('.ds-level__text, .ds-level__rest').boundingBox(),
          row.boundingBox(),
        ]);
        return { bar: bar!, label: label!, value: value!, whole: whole! };
      };
      const [mem, cpu, slots] = [
        await rect('Memory'),
        await rect('CPU'),
        await rect('Slots'),
      ];
      for (const r of [cpu, slots]) {
        expect(Math.abs(r.bar.x - mem.bar.x)).toBeLessThanOrEqual(1);
        expect(
          Math.abs(r.bar.x + r.bar.width - (mem.bar.x + mem.bar.width)),
        ).toBeLessThanOrEqual(1);
        expect(Math.abs(r.label.x - mem.label.x)).toBeLessThanOrEqual(1);
        expect(
          Math.abs(r.value.x + r.value.width - (mem.value.x + mem.value.width)),
        ).toBeLessThanOrEqual(1);
        expect(Math.abs(r.whole.height - mem.whole.height)).toBeLessThanOrEqual(1);
      }
      // the term is the trigger: a button named by its words, with no ? anywhere
      await expect(
        card.getByRole('button', { name: 'Slots', exact: true }),
      ).toBeVisible();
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
      expect(judgeLayout('pool machines term help', mine, []).unknown).toEqual([]);
    });

    test('the term opens its answer by press and by keyboard, and Escape closes it', async ({
      page,
    }) => {
      const card = await open(page);
      const term = card.getByRole('button', { name: 'Slots', exact: true });
      await term.click();
      const panel = page.getByRole('group', { name: 'Slots' });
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
