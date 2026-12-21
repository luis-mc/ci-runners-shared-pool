// CRSP397, CRSP398 (web-console R5.172; design system tokens Terminal btop, Dracula and Mocha, UX-17, UX-96):
// the three new Terminal palettes in dark (a pure black page) and light (their own tinted page), the Overview at 360,
// 393 and 1300 px with the DOM layout judge and the text measures, and Settings > Appearance: the Graphs choice is
// there in every theme, a Terminal palette applies at once and both choices survive a reload (LOOK265: the
// Colour scheme lists Dracula in the one list, named without "Terminal" (LOOK287); before it was the layout's own "Terminal (Default)").
import { expect, test } from '@playwright/test';
import { judgeLayout, measureDomLayout } from '../../../scripts/design/dom-layout';
import { signedIn } from './fixtures';
import {
  MODES,
  TEXT_WIDTHS,
  frames,
  headingShown,
  measure,
  openRoute,
  type Measure,
} from './ux-guards';

const PALETTES = ['btop', 'dracula', 'mocha'] as const;
const TEXT: Measure[] = [
  'wrapped',
  'wordBroken',
  'textOverText',
  'textOverBorder',
  'wordsGlued',
  'cutText',
  'noScrollbar',
  'pane',
];

/** The computed page colour of the root, as `rgb(r, g, b)`. */
const pageColour = (page: import('@playwright/test').Page): Promise<string> =>
  page.evaluate(() => {
    const probe = document.createElement('i');
    probe.style.color = 'var(--ds-color-page)';
    document.body.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  });

for (const pal of PALETTES) {
  for (const mode of MODES) {
    for (const w of TEXT_WIDTHS) {
      test(`Terminal ${pal} ${mode} at ${w.width} px: Overview lays out and its page colour is right`, async ({
        page,
      }) => {
        // LOOK265 (D461): the palette is the saved scheme of the user (the preferences record); the old browser
        // key `crsp.theme-palette` is ignored.
        await openRoute(
          page,
          { url: '/', signedOut: false },
          { mode, width: w.width, look: { theme: `terminal-${pal}` } },
        );
        await headingShown(page);
        const root = page.locator('html');
        await expect(root).toHaveAttribute('data-theme-name', 'terminal');
        await expect(root).toHaveAttribute('data-pal', pal);
        const colour = await pageColour(page);
        if (mode === 'dark') expect(colour).toBe('rgb(0, 0, 0)');
        else expect(colour).not.toBe('rgb(255, 255, 255)');
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBe(true);
        const problems = await measureDomLayout(page, {
          known: [],
          spaceVar: '--ds-space-',
          sectionGapVar: '--ds-space-6',
          focusVars: {
            width: '--ds-focus-width',
            offset: '--ds-focus-offset',
            glow: '--ds-glow-focus',
          },
          ready: () => frames(page),
        });
        expect(judgeLayout(`${pal} ${w.width} ${mode}`, problems, []).unknown).toEqual(
          [],
        );
        for (const id of TEXT) expect(await measure(page, id), id).toEqual([]);
      });
    }
  }
}

test.describe('Settings > Appearance', () => {
  test('Graphs is offered in a colour theme; a Terminal palette applies at once; both survive a reload', async ({
    page,
  }) => {
    const mock = signedIn().on('GET', '/api/v1/me/preferences', { theme: 'dark' });
    await mock.install(page);
    // CRSP494: the choices are saved per user on the server (D154), so the mock keeps what the page PUTs and
    // gives it back on GET; a reload then shows the saved Graphs choice and palette, as the real controller does.
    let saved: Record<string, unknown> = {
      layout: 'current',
      theme: 'default',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    };
    await page.route('**/api/v1/me/preferences', async (route) => {
      if (route.request().method() === 'PUT')
        saved = {
          ...saved,
          ...(route.request().postDataJSON() as Record<string, unknown>),
        };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(saved),
      });
    });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/settings/look?tab=display');
    await headingShown(page);
    const root = page.locator('html');
    // The default (Terminal Micro (C64), D627) already shows the Graphs choice, with Blocks chosen.
    await expect(root).toHaveAttribute('data-theme-name', 'terminal');
    await expect(root).toHaveAttribute('data-theme-id', 'micro-c64');
    await expect(root).not.toHaveAttribute('data-pal', /.*/);
    const graphs = page.getByRole('group', { name: 'Graphs' });
    await expect(graphs).toBeVisible();
    // LOOK361 (owner-decided compact Look): Graphs is a Segmented row of buttons (aria-pressed), not a radio group.
    await expect(graphs.getByRole('button', { name: /^Blocks/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // LOOK361: the compact Look has no help line under Graphs (one line a row); the line's words are no longer on the page.
    await expect(root).not.toHaveAttribute('data-graphs', /.*/);
    await graphs.getByRole('button', { name: /^Dots/ }).click();
    await expect(root).toHaveAttribute('data-graphs', 'dotted');
    // A Terminal palette applies at once and the Graphs choice stays (UX-109, CRSP494, D459).
    await page.getByRole('tab', { name: 'Colour scheme' }).click();
    await page.getByRole('radio', { name: /^Dracula/ }).check({ force: true });
    await expect(root).toHaveAttribute('data-theme-name', 'terminal');
    await expect(root).toHaveAttribute('data-pal', 'dracula');
    await expect(root).toHaveAttribute('data-graphs', 'dotted');
    await page.reload();
    await headingShown(page);
    await page.getByRole('tab', { name: 'Colour scheme' }).click();
    await expect(root).toHaveAttribute('data-pal', 'dracula');
    await expect(root).toHaveAttribute('data-graphs', 'dotted');
    await expect(page.getByRole('radio', { name: /^Dracula/ })).toBeChecked();
    // Back to a colour theme: the dots stay, the palette goes.
    await page
      .locator('label')
      .filter({ has: page.getByRole('radio', { name: /^Nord/ }) })
      .click();
    await expect(root).toHaveAttribute('data-theme-name', 'nord');
    await expect(root).toHaveAttribute('data-graphs', 'dotted');
  });
});
