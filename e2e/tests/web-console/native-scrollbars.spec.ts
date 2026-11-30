// CRSP432 (design system UX-97, UX-49, UX-68): no element inside a console page shows a native browser scroll bar,
// on either axis, at 360, 393 and 1300 px. The page may scroll; a box inside it may not. The routes come from
// routes.ts, so a new screen is covered without editing this file. The check is scripts/design/native-scrollbars.ts
// with its own (empty) known list; it is a new check beside the DOM layout rules and changes none of them.
import { expect, test } from '@playwright/test';
import {
  judgeNativeScrollbars,
  measureNativeScrollbars,
} from '../../../scripts/design/native-scrollbars';
import { consoleRoutes, NOT_FOUND_URL } from './routes';
import { MODES, frames, headingShown, openRoute, type ScreenState } from './ux-guards';

test.describe.configure({ mode: 'parallel' });

const routes = [
  ...consoleRoutes(),
  {
    pattern: '/setup/images?tab=registry',
    url: '/setup/images?tab=registry',
    signedOut: false,
  },
  { pattern: 'not found', url: NOT_FOUND_URL, signedOut: false },
];
const STATES: ScreenState[] = ['data', 'stress'];

for (const route of routes) {
  for (const mode of MODES) {
    for (const state of STATES) {
      test(`no native scroll bar: ${route.pattern} (${mode}, ${state})`, async ({
        page,
      }) => {
        await openRoute(page, route, { mode, state });
        await headingShown(page);
        const found = await measureNativeScrollbars(page, { ready: () => frames(page) });
        const { unknown, stale } = judgeNativeScrollbars(
          `${route.pattern} ${mode} ${state}`,
          found,
          [],
        );
        expect([...unknown, ...stale]).toEqual([]);
      });
    }
  }
}

// The overlays are states of a page: the Commands palette (Ctrl+K) and the shortcut list (?) are measured like a screen.
for (const [name, key] of [
  ['the Commands palette', 'Control+K'],
  ['the shortcut list', '?'],
] as const) {
  for (const mode of MODES) {
    test(`no native scroll bar: ${name} (${mode})`, async ({ page }) => {
      await openRoute(page, { url: '/', signedOut: false }, { mode });
      await headingShown(page);
      await page.keyboard.press(key);
      await page.getByRole('dialog').waitFor({ state: 'visible' });
      const found = await measureNativeScrollbars(page, { ready: () => frames(page) });
      const { unknown, stale } = judgeNativeScrollbars(`${name} ${mode}`, found, []);
      expect([...unknown, ...stale]).toEqual([]);
    });
  }
}
