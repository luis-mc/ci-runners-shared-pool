// CRSP406, CRSP695, LOOK354 (design system UX-93, component 66): a term explains itself. The one-page machine view of
// Setup (D599) draws no load meters and no term button any more; the term part itself is tested by
// `apps/controller-console/src/screens/help/Help.test.tsx` (opens its answer, link to Help, Escape closes). What stays
// here: no control on the machine page is named only "?".
import { expect, test } from '@playwright/test';
import { machine, signedIn } from './fixtures';
import { frames } from './ux-guards';

const GIB = 1024 ** 3;
const big = machine({
  id: 'm1',
  name: 'GameRoomPC',
  facts: { threads: 32, cores: 16, memory_bytes: 31.7 * GIB },
});

for (const width of [360, 393, 1300]) {
  test.describe(`term help on the machine page at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('no control is named ?', async ({ page }) => {
      await signedIn()
        .on('GET', '/api/v1/machines', { items: [big] })
        .on('GET', '/api/v1/machines/:id', big)
        .install(page);
      await page.goto('/pool/machines/m1');
      await frames(page);
      await expect(
        page.getByRole('heading', { name: 'GameRoomPC' }).first(),
      ).toBeVisible();
      const lone = await page.evaluate(
        () =>
          Array.from(document.querySelectorAll('button, [role=button], a')).filter(
            (e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim() === '?',
          ).length,
      );
      expect(lone).toBe(0);
    });
  });
}
