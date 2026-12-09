// CRSP788: the loading part's progress bar spans its state box and draws visible cells in every layout. It was a few
// pixels wide in the Terminal look (the state's grid shrank it, its segments were 0 px wide). The Settings topic of Help
// loads its list from a chunk on demand; the chunk is held, so the loading part stays on screen, and the check waits on
// the part itself (data-state="loading"), never on time.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

const LAYOUTS = [
  'current',
  'bulletin',
  'mission',
  'neon',
  'phosphor',
  'pixel',
  'prompt',
  'radar',
  'sheet',
  'gates',
];
const WIDTHS = [360, 393, 1300];

for (const layout of LAYOUTS)
  for (const width of WIDTHS)
    test.describe(`loading bar, ${layout} at ${width} px`, () => {
      test.use({
        viewport: { width, height: 900 },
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

      test('the bar fills its state box and its cells have width', async ({ page }) => {
        await signedIn()
          .on('GET', '/api/v1/me/preferences', { layout, mode: 'dark' })
          .install(page);
        // Open Help first, then hold the Settings chunk and open the Settings topic in the app: the loading part stays.
        await page.goto('/help/what');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        let release: () => void = () => undefined;
        const held = new Promise<void>((done) => (release = done));
        await page.route(/SettingsScreens/, async (route) => {
          await held;
          await route.abort();
        });
        try {
          // The topic list is folded at phone width, so open the topic through the router's own history event.
          await page.evaluate(() => {
            window.history.pushState({}, '', '/help/settings');
            window.dispatchEvent(new PopStateEvent('popstate'));
          });
          const state = page
            .locator('.ds-state[data-state="loading"]')
            .filter({ hasText: 'Loading the settings' })
            .and(page.locator(':visible'))
            .first();
          await expect(state).toBeVisible();
          const bar = state.locator('.ds-progress');
          await expect(bar).toBeVisible();
          const m = await state.evaluate((box) => {
            const w = (el: Element | null) => el?.getBoundingClientRect().width ?? 0;
            const inner =
              box.clientWidth - 2 * parseFloat(getComputedStyle(box).paddingLeft);
            const bar = box.querySelector('.ds-progress');
            const segs = bar?.querySelector('.ds-segs');
            const shown = !!segs && getComputedStyle(segs).display !== 'none';
            const cells = shown ? [...bar!.querySelectorAll('.ds-segs__cell')] : [];
            return {
              inner,
              bar: w(bar),
              shown,
              cells: cells.map(w),
              theme: document.documentElement.getAttribute('data-theme-name'),
            };
          });
          // The bar spans the state box (within 1 px), so it is never the width of its content.
          expect(m.bar).toBeGreaterThan(m.inner - 1);
          expect(m.bar).toBeGreaterThan(100);
          // Where the theme draws segments, all 20 of them have width. Terminal always does.
          if (layout === 'current') {
            expect(m.theme).toBe('terminal');
            expect(m.shown).toBe(true);
          }
          if (m.shown) {
            expect(m.cells).toHaveLength(20);
            for (const c of m.cells) expect(c).toBeGreaterThan(0);
          }
        } finally {
          release();
        }
      });
    });
