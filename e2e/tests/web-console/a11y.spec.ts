// R6.6: every console screen, in the dark and the light theme, has no serious or critical axe violation, one h1,
// a main landmark and a visible focus. The screens come from the route table (routes.ts), so a new screen is covered
// without editing this file. No known-issues list: a violation is fixed.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { failure, needingRecovery, publicRows, signedIn } from './fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';
import { consoleRoutes, NOT_FOUND_URL } from './routes';

const screens = [
  ...consoleRoutes().map((r) => ({
    name: r.pattern,
    url: r.url,
    signedOut: r.signedOut,
    recovery: false,
  })),
  { name: 'not found', url: NOT_FOUND_URL, signedOut: false, recovery: false },
  // The state of an agent that needs recovery (web-console R5.33): the page and the list.
  {
    name: 'machine detail needing recovery',
    url: '/pool/machines/m1',
    signedOut: false,
    recovery: true,
  },
  {
    name: 'jobs empty',
    url: '/',
    signedOut: false,
    recovery: false,
    emptyJobs: true,
  },
  {
    name: 'repositories with public rows while the setting is off',
    url: '/pool/repositories',
    signedOut: false,
    recovery: false,
    publicRows: true,
  },
  // The GitHub grant part (github-integration R5.86, web-console R5.93): one step list and one primary action.
  {
    name: 'repositories with a missing App permission (the GitHub grant)',
    url: '/pool/repositories',
    signedOut: false,
    recovery: false,
    grant: true,
  },
  {
    name: 'machines needing recovery',
    url: '/pool/configuration',
    signedOut: false,
    recovery: true,
  },
];

// D401 (CRSP758): the looks every screen is judged in. `default` is the saved look the console starts with; Bulletin
// (the default layout of a new browser, LOOK88) is judged too, both modes, so its colours stay readable on every route.
const looks = [
  { id: 'default', layout: undefined, themeName: undefined },
  { id: 'bulletin', layout: 'bulletin', themeName: 'bulletin-default' },
] as const;

type Theme = 'dark' | 'light';

/** Two animation frames: the page has repainted after a change (no fixed time). */
async function repainted(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
}

/** Puts the theme on the open page the way the appearance setting does (UX-60): the data-theme attribute and the colour scheme. */
async function showTheme(page: Page, theme: Theme): Promise<void> {
  await page.emulateMedia({ colorScheme: theme });
  await page.evaluate(
    (t) => document.documentElement.setAttribute('data-theme', t),
    theme,
  );
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await repainted(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

// LOOK239 (owner pattern D388, CRSP750): one test per look and screen. The page opens once, is judged in the dark
// theme, then in the light theme, on the open page: the same checks, looks, screens and themes as the one test per
// look, theme and screen it replaces, with a page load for each theme fewer. Every check of both themes runs even when
// an earlier one fails (soft expects), and each failure names its theme. A look is the preferences record read at
// load (layout, theme name), so the two looks stay separate tests.
for (const look of looks)
  for (const screen of screens) {
    const title =
      look.id === 'default' ? `a11y: ${screen.name}` : `a11y ${look.id}: ${screen.name}`;
    test(title, async ({ page }) => {
      const mock = jobsAndDoctor(signedIn());
      mock.on(
        'GET',
        '/api/v1/me/preferences',
        look.layout
          ? {
              layout: look.layout,
              theme: look.themeName,
              mode: 'dark',
              textSize: 100,
              graphs: 'blocks',
            }
          : { theme: 'dark' },
      );
      // The look comes from the preferences record alone (as ux-guards openRoute): a stored theme name would win
      // over it and draw another look.
      if (look.layout)
        await page.addInitScript((m) => {
          try {
            window.localStorage.setItem('crsp.theme-mode', m);
          } catch {
            // storage off: the mode still comes from the preferences record
          }
        }, 'dark');
      // The AWS machine page reads the fleet list; an empty one draws its page with the title.
      mock.on('GET', '/api/v1/aws/machines', { items: [] });
      if (screen.recovery)
        mock
          .on('GET', '/api/v1/machines/:id', needingRecovery())
          .on('GET', '/api/v1/machines', { items: [needingRecovery()] });
      if ('publicRows' in screen)
        mock.on('GET', '/api/v1/github/repositories', publicRows());
      if ('grant' in screen)
        mock
          .on('GET', '/api/v1/github/installations', {
            items: [
              {
                id: 10,
                account_login: 'octo',
                account_type: 'User',
                suspended: false,
                repository_selection: 'selected',
                missing_permissions: ['secrets'],
              },
            ],
            stale: { stale: false },
          })
          .on('GET', '/api/v1/github/grant', {
            ready: false,
            next: 'accept',
            missing: ['secrets'],
            installation_id: 10,
            steps: [
              { id: 'install', done: true, permissions: [] },
              { id: 'ask', done: true, permissions: [] },
              {
                id: 'accept',
                done: false,
                permissions: ['secrets'],
                url: 'https://github.com/settings/installations/10',
              },
            ],
          });
      if ('emptyJobs' in screen)
        mock.on('GET', '/api/v1/jobs', { items: [], stale: { stale: false } });
      if (screen.signedOut)
        mock.on('GET', '/api/v1/me', failure(401, 'unauthenticated', 'Sign in.'));
      await mock.install(page);
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.goto(screen.url);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toBeVisible();
      await page.waitForLoadState('networkidle');

      for (const theme of ['dark', 'light'] as const) {
        const at = `${look.id} ${theme}`;
        // Sign-in and first run have no stored theme: set it the way the appearance setting does (UX-60).
        await showTheme(page, theme);
        expect.soft(await page.locator('h1').count(), `${at}: one h1`).toBe(1);
        await expect.soft(page.locator('h1'), `${at}: the h1 is visible`).toBeVisible();

        // The look under test is the one drawn (not a fallback to the default look).
        // Sign-in and the first-run wizard draw no layout frame.
        if (look.layout && !screen.signedOut && !screen.url.startsWith('/setup'))
          await expect
            .soft(
              page.locator(`.layout-${look.layout}`).first(),
              `${at}: the look is drawn`,
            )
            .toBeAttached();
        await expect
          .soft(page.getByRole('main'), `${at}: one main landmark`)
          .toHaveCount(1);

        const result = await new AxeBuilder({ page }).analyze();
        const bad = result.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical',
        );
        expect
          .soft(
            bad.map((v) => ({
              id: v.id,
              impact: v.impact,
              help: v.help,
              nodes: v.nodes
                .slice(0, 5)
                .map((n) => ({ html: n.html, why: n.failureSummary })),
            })),
            `${at}: serious or critical axe violations`,
          )
          .toEqual([]);

        // A visible focus: the first Tab lands on a control that draws an outline or a ring (UX-17, UX-59).
        // A screen with nothing to press (the first-run page when every step is done) has no focus to see.
        const tabbable = await page
          .locator(
            'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
          )
          .count();
        if (tabbable === 0) continue;
        // Start from the top of the page again, so the first Tab of the light theme is the first Tab, not the second.
        await page.evaluate(() => {
          (document.activeElement as HTMLElement | null)?.blur();
          document.body.setAttribute('tabindex', '-1');
          document.body.focus();
          document.body.removeAttribute('tabindex');
        });
        await page.keyboard.press('Tab');
        const focus = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          const s = getComputedStyle(el);
          return {
            tag: el.tagName,
            outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0,
            ring: s.boxShadow !== 'none',
          };
        });
        expect.soft(focus, `${at}: the first Tab must land on a control`).not.toBeNull();
        expect
          .soft(focus?.outline || focus?.ring, `${at}: focus ring on ${focus?.tag}`)
          .toBe(true);
      }
    });
  }

// R6.12 (github-integration): on the wizard, sign-in, repositories and users screens the Tab key walks the controls
// in the order they are read, each one visible, and no control sets a positive tabindex (UX-17).
const focusScreens = [
  { name: 'sign-in', url: '/sign-in', signedOut: true },
  { name: 'first-run wizard', url: '/setup?wizard=1', signedOut: false },
  { name: 'repositories', url: '/pool/repositories', signedOut: false },
  { name: 'users', url: '/settings/access', signedOut: false },
];

for (const screen of focusScreens) {
  test(`focus order: ${screen.name}`, async ({ page }) => {
    const mock = jobsAndDoctor(signedIn());
    if (screen.signedOut)
      mock.on('GET', '/api/v1/me', failure(401, 'unauthenticated', 'Sign in.'));
    await mock.install(page);
    await page.goto(screen.url);
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(
      await page.locator('[tabindex]:not([tabindex="0"]):not([tabindex^="-"])').count(),
    ).toBe(0);
    const stops: { pos: number; visible: boolean; tag: string }[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const all = Array.from(document.querySelectorAll('*'));
        const r = el.getBoundingClientRect();
        return {
          pos: all.indexOf(el),
          visible: r.width > 0 && r.height > 0,
          tag: el.tagName,
        };
      });
      if (!stop) break;
      if (stops.length > 0 && stop.pos === stops[0]?.pos) break; // wrapped round
      stops.push(stop);
    }
    // A screen with nothing to press (the first-run page when every step is done) has no focus order to judge.
    const pressable = await page
      .locator('a[href], button:not([disabled]), input:not([disabled]), select, textarea')
      .count();
    if (pressable > 0)
      expect(stops.length, 'at least one control takes focus').toBeGreaterThan(0);
    for (const s of stops) expect(s.visible, `${s.tag} is visible`).toBe(true);
    const order = stops.map((s) => s.pos);
    expect(order, 'Tab follows the reading order').toEqual(
      [...order].sort((a, b) => a - b),
    );
  });
}
