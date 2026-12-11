// OPS48 (UX-10, UX-51): the title of a Card never covers the title of the Section it sits in. Insights (was Overview) is opened in
// each of the six themes, dark and light, at 360, 393 and 1300 px; the bounding boxes of the two titles must not meet.
// Every other route is covered by the `titleOverlap` check of ux-routes.spec.ts.
import { expect, test } from '@playwright/test';
import { frames, measure, MODES, openRoute, WIDTHS } from './ux-guards';

const THEMES = ['phosphor', 'tokyo-night', 'catppuccin', 'gruvbox', 'solarized', 'nord'];
// CRSP695: the Overview is gone (port plan P16); Insights holds titled cards in titled sections.
const overview = {
  pattern: '/analytics/insights',
  url: '/analytics/insights',
  signedOut: false,
};

for (const themeName of THEMES) {
  test(`card title clears its section title: Insights in ${themeName}`, async ({
    page,
  }) => {
    const found: string[] = [];
    for (const mode of MODES) {
      // LOOK249 (OPT-24): the page loads once per mode and is resized to each width, as ux-routes does; the same
      // checks run at 360, 393 and 1300 px.
      await openRoute(page, overview, { mode, themeName, width: 360 });
      for (const w of WIDTHS.filter((x) => x.width !== 1800)) {
        await page.setViewportSize(w);
        await frames(page);
        // Insights must hold a titled card in a titled section, or the guard proves nothing.
        expect(
          await page.locator('.ds-card-grid .ds-pane__title').count(),
        ).toBeGreaterThan(0);
        for (const line of await measure(page, 'titleOverlap'))
          found.push(`${themeName} ${mode} ${w.width}px: ${line}`);
      }
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    }
    expect(found).toEqual([]);
  });
}
