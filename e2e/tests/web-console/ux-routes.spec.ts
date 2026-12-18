// CRSP164 (design system UX-4, UX-12, UX-15, UX-16, UX-17, UX-49; look Option B): every route of the console, at
// 360, 393 and 1300 px, in the dark and the light mode, passes the layout checks and the new DOM checks. The routes
// come from routes.ts, so a new screen is covered without editing this file. A case that today's main fails is a
// test.fixme naming its owner in ux-fixme.ts; there is no known list to add to.
//
// CRSP750 (owner D388): one test per route and state. A test opens the route once per mode and runs every check of
// that state on the open page at each width: the same checks, routes, states, widths and both modes as the one test
// per check it replaces (3108 page-load tests), which loaded the same page again for each check. Every check runs
// even when an earlier one finds a problem; the test lists all problems, each with its check, mode and width.
// CRSP432 (UX-97, UX-49, UX-68): the data and stress tests also run the native scroll bar check (no element inside
// the page shows a native browser scroll bar, either axis, at 360, 393 and 1300 px), which had its own page load per
// route, mode and state in native-scrollbars.spec.ts; that file keeps the overlay cases.
import { expect, test, type Page } from '@playwright/test';
import { judgeLayout, measureDomLayout } from '../../../scripts/design/dom-layout';
import {
  judgeNativeScrollbars,
  measureNativeScrollbars,
} from '../../../scripts/design/native-scrollbars';
import { consoleRoutes, NOT_FOUND_URL } from './routes';
import { fixmeFor } from './ux-fixme';
import {
  MODES,
  WIDTHS,
  frames,
  headingShown,
  measure,
  openRoute,
  stickyEverywhere,
  stickyWalk,
  stickyWalkAfterChange,
  TEXT_WIDTHS,
  type Measure,
  type Mode,
  type ScreenState,
} from './ux-guards';

// A tab is a state of a route, not a route of its own. (The Registry page, once a tab, is a routed page now and is
// checked as a route.)
const TABS = [
  // CRSP740: Help topics are states of one route (/help/<topic>); the first topic, a long concept and a guide are checked like screens.
  { pattern: '/help/what', url: '/help/what', signedOut: false },
  { pattern: '/help/how-crsp-picks', url: '/help/how-crsp-picks', signedOut: false },
  { pattern: '/help/fix-docker', url: '/help/fix-docker', signedOut: false },
];

// Every case opens its own page against the shared read-only server, so the cases run in parallel and Playwright
// splits them across shards (one serial file put all of them on one shard).
test.describe.configure({ mode: 'parallel' });

const routes = [
  ...consoleRoutes(),
  ...TABS,
  { pattern: 'not found', url: NOT_FOUND_URL, signedOut: false },
];

const CHECKS: { id: Measure; states: ScreenState[] }[] = [
  { id: 'touch', states: ['data'] },
  { id: 'primary', states: ['data'] },
  { id: 'h1', states: ['data', 'empty', 'failed', 'loading'] },
  { id: 'selectAll', states: ['data'] },
  { id: 'navScroll', states: ['data'] },
  { id: 'noScrollbar', states: ['data'] },
  { id: 'pane', states: ['data'] },
  { id: 'frameEdges', states: ['data'] },
  { id: 'pageEdges', states: ['data'] },
  { id: 'tabEdges', states: ['data'] },
  { id: 'tabGap', states: ['data'] },
  { id: 'navBox', states: ['data'] },
  { id: 'tableHead', states: ['data'] },
  { id: 'paneButtons', states: ['data'] },
  { id: 'titleOverlap', states: ['data'] },
  { id: 'hintKeys', states: ['data'] },
];

// LOOK35 (RES21 T8): the measures of text lines and boxes, on the default data and on the stress data (six machines
// with a long host name, seven runners with a long reason, a repository with many policies), at 360, 393 and 1300 px.
const TEXT_CHECKS: Measure[] = [
  'wrapped',
  'wordBroken',
  'textOverText',
  'textOverBorder',
  'wordsGlued',
  'cutText',
  'rowHeights',
  'rowActionWords',
];
const TEXT_STATES: ScreenState[] = ['data', 'stress'];
// Empty states have their own words and links (RES21 B13, B17): the measures of words and wraps read them too.
const EMPTY_CHECKS: Measure[] = ['wrapped', 'wordBroken', 'wordsGlued'];

const STATES: ScreenState[] = ['data', 'stress', 'empty', 'failed', 'loading'];

type Route = (typeof routes)[number];
type Width = { width: number; height: number };
/** One measure of a state and the widths it runs at. */
type Planned = { id: Measure; widths: readonly Width[] };

/** The measures a state runs (as the one-test-per-check file had them), without the ones ux-fixme.ts turns off. */
function plan(route: Route, state: ScreenState) {
  const on = (id: string, s: string = state) =>
    fixmeFor(id, route.pattern, s) === undefined;
  const measures: Planned[] = [];
  for (const check of CHECKS)
    if (check.states.includes(state) && on(check.id))
      measures.push({ id: check.id, widths: WIDTHS });
  if (TEXT_STATES.includes(state))
    for (const id of TEXT_CHECKS) if (on(id)) measures.push({ id, widths: TEXT_WIDTHS });
  if (state === 'empty')
    for (const id of EMPTY_CHECKS) if (on(id)) measures.push({ id, widths: TEXT_WIDTHS });
  return {
    layout: state === 'data' && on('layout', 'data'),
    // native-scrollbars.spec.ts ran every route but the Help topics; they are routes here, so they are measured too.
    scrollbars: TEXT_STATES.includes(state) && on('nativeScrollbars'),
    measures,
    sticky: TEXT_STATES.includes(state) && on('stickyWalk'),
    stickyEdit: state === 'stress' && on('stickyEdit', 'stress'),
  };
}

/** The layout check of the open page (measureDomLayout walks 360, 393 and 1300 px). */
async function layoutProblems(page: Page, route: Route, mode: Mode): Promise<string[]> {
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
  return judgeLayout(`${route.pattern} ${mode}`, problems, []).unknown.map(
    (l) => `[layout] ${l}`,
  );
}

for (const route of routes) {
  for (const state of STATES) {
    const p = plan(route, state);
    const any =
      p.layout || p.scrollbars || p.measures.length > 0 || p.sticky || p.stickyEdit;
    test(`ux: ${route.pattern} (${state})`, async ({ page }) => {
      test.fixme(!any, `every check of ${route.pattern} (${state}) is in ux-fixme.ts`);
      // One page load per mode runs what took a page load per check; the time limit grows with the work.
      test.setTimeout(
        30_000 +
          6_000 *
            (p.measures.length +
              (p.layout ? 3 : 0) +
              (p.scrollbars ? 3 : 0) +
              (p.sticky ? 3 : 0) +
              (p.stickyEdit ? 6 : 0)),
      );
      const out: string[] = [];
      for (const mode of MODES) {
        await openRoute(page, route, { mode, state });
        if (p.layout || p.scrollbars) await headingShown(page);
        if (p.layout) out.push(...(await layoutProblems(page, route, mode)));
        if (p.scrollbars) {
          const found = await measureNativeScrollbars(page, {
            ready: () => frames(page),
          });
          const { unknown, stale } = judgeNativeScrollbars(
            `${route.pattern} ${mode} ${state}`,
            found,
            [],
          );
          out.push(...[...unknown, ...stale].map((l) => `[nativeScrollbars] ${l}`));
        }
        for (const w of WIDTHS) {
          const here = p.measures.filter((m) =>
            m.widths.some((x) => x.width === w.width),
          );
          if (!here.length) continue;
          await page.setViewportSize(w);
          await frames(page);
          for (const m of here)
            for (const line of await measure(page, m.id))
              out.push(
                `[${m.id}] ${route.pattern} ${state} ${mode} ${w.width}px: ${line}`,
              );
        }
        // The walk scrolls the page (and back to the top), so it runs after the measures.
        if (p.sticky)
          for (const w of TEXT_WIDTHS) {
            await page.setViewportSize(w);
            await frames(page);
            for (const line of await stickyWalk(page))
              out.push(
                `[stickyWalk] ${route.pattern} ${state} ${mode} ${w.width}px: ${line}`,
              );
          }
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      }
      // RES21 B02: an edit screen shows its Save bar only after a change; the bar must be in the window then too.
      // The change edits the page, so the walk opens the route again for itself.
      if (p.stickyEdit)
        for (const line of await stickyEverywhere(
          page,
          route,
          'stress',
          TEXT_WIDTHS,
          stickyWalkAfterChange,
        ))
          out.push(`[stickyEdit] ${line}`);
      expect(out).toEqual([]);
    });
  }
}

// N5 (RES21): a frame with no key-hint bar (the setup page) has no `--ds-keyhints-height`; the bar still sticks.
// A short window makes the page scroll, so the walk has something to judge. One test per page: both modes, each width.
// LOOK421 N14 (C-LOOK427-2): the wizard's action bar sits in one box under the step row and never covers it. The wrapped step row of
// the Update window (about 180 px at 360 px) and its bar (about 125 px) do not fit a 320 px window, so /update is walked in 420 px;
// the setup page keeps 320 px.
const SHORT: Record<string, number> = { '/setup?wizard=1': 320, '/update': 420 };
for (const url of Object.keys(SHORT)) {
  const short = SHORT[url] ?? 320;
  test(`ux stickyWalk: ${url} in a short window`, async ({ page }) => {
    const why = fixmeFor('stickyWalk', `${url} short`, 'data');
    test.fixme(why !== undefined, why ?? '');
    test.setTimeout(60_000);
    const found: string[] = [];
    for (const mode of MODES) {
      await openRoute(page, { url, signedOut: false }, { mode });
      await headingShown(page);
      for (const w of TEXT_WIDTHS) {
        await page.setViewportSize({ width: w.width, height: short });
        await frames(page);
        found.push(
          ...(await stickyWalk(page)).map(
            (line) => `${url} ${mode} ${w.width}x${short}: ${line}`,
          ),
        );
      }
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    }
    expect(found).toEqual([]);
  });
}
