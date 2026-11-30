// The eight screens every concept renders (LOOK76), as route ids and paths, and the props a concept receives.
import { placeWords, poolStatusWords } from './data.ts';
import type { DemoData, Ui, WizardStateId } from './data.ts';
import type { GraphClock, PoolGraph } from './graphTypes.ts';

export type * from './graphTypes.ts';

export const SCREEN_IDS = [
  'overview',
  'machines',
  'machine',
  'pool',
  'jobs',
  'repositories',
  'suggestions',
  'add-machine',
] as const;

export type ScreenId = (typeof SCREEN_IDS)[number];

/** Round three adds Settings > UX. The six carried-over layouts only know the eight above; the shell hands them
 *  `ScreenId` and draws the plain `ux` screen itself until their agent does. */
export const APP_SCREEN_IDS = [...SCREEN_IDS, 'ux', 'run', 'runner'] as const;
export type AppScreenId = (typeof APP_SCREEN_IDS)[number];

export interface ScreenInfo {
  id: AppScreenId;
  /** The last segment of the route: `/c/NN/<path>`. */
  path: string;
  /** The key that opens it in the review shell (1 to 8). */
  key: string;
}

/** The eleven screens, in order, for the review bar and the gallery. */
export const SCREENS: readonly ScreenInfo[] = APP_SCREEN_IDS.map((id, i) => ({
  id,
  path: id,
  key: String(i + 1),
}));

export const isScreenId = (v: string | undefined): v is ScreenId =>
  SCREEN_IDS.some((id) => id === v);

export const isAppScreenId = (v: string | undefined): v is AppScreenId =>
  APP_SCREEN_IDS.some((id) => id === v);

export type Mode = 'dark' | 'light';

/** A sub-page in the real second menu row. */
export interface NavSubItem {
  id: string;
  label: string;
  /** The real path in the console. */
  realPath: string;
  /** The address in the prototype, or null when the prototype has no such page (show it inert). */
  href: string | null;
  /** True for the page shown now. */
  current: boolean;
  /** A read-only `crsp` command that reads the same thing, or null when the command line has none. */
  cli: string | null;
}

/** One of the seven areas of the real top menu. */
export interface NavAreaItem {
  id: string;
  label: string;
  realPath: string;
  /** The area page when the prototype has it, else its first prototyped sub-page, else null (inert). */
  href: string | null;
  /** True for the area of the shown screen. */
  current: boolean;
  /** The real sub-pages in the real order; empty for an area without a second row. */
  sub: readonly NavSubItem[];
  /** A read-only `crsp` command that reads the same thing, or null when the command line has none. */
  cli: string | null;
}

/** A key hint of the real bar at the foot of the window. */
export interface NavKeyItem {
  key: string;
  label: string;
}

/** An entry of the command palette. `href` is null when the prototype has no such page (show it inert). */
export interface NavCommandItem {
  id: string;
  label: string;
  /** The group word the real palette shows at the right: `area` or `command`. */
  hint: string;
  realPath: string;
  href: string | null;
}

export interface NavCrumbItem {
  label: string;
  /** The prototype address, or null for the page itself or a page the prototype lacks. */
  href: string | null;
}

/** The real navigation, ready to render, with the shown screen marked. */
export interface ConceptNav {
  /** The seven areas in the real order. Render all of them; an item with `href: null` is inert (aria-disabled). */
  areas: readonly NavAreaItem[];
  /** The current area. */
  area: NavAreaItem;
  /** The sub-pages of the current area (the second menu row); empty when the area has none. */
  sub: readonly NavSubItem[];
  /** The label of the second row, for its `aria-label`. */
  subLabel: string;
  /** The key hints of the real bar: `/ search`, `Enter open`, `? keys`, `j / k Move`. Make them visible. */
  keys: readonly NavKeyItem[];
  /** The command palette entries of the real window (Ctrl+K): the areas, then Add a machine, Add runners, Turn on the pool. */
  commands: readonly NavCommandItem[];
  /** The breadcrumb the real page shows; empty when it shows none. */
  trail: readonly NavCrumbItem[];
  /** Where the shown screen lives in the real console. */
  place: { words: string; realPath: string };
  /** The header words of the real console. */
  header: { product: string; status: string; live: string; login: string; role: string };
}

/** What a carried-over layout receives. It renders `screen` from `data` and `ui`; it holds no words of its own. */
export interface ConceptProps {
  data: DemoData;
  ui: Ui;
  /** The screen to render now. */
  screen: ScreenId;
  /** The screens, in order (the eight of round two for a carried-over layout; `ux` comes with round three). */
  screens: readonly ScreenInfo[];
  /** Go to a screen of this layout. */
  go: (screen: AppScreenId) => void;
  /** The address of a screen of this layout, for a real link: `<Link to={href('jobs')}>`. */
  href: (screen: AppScreenId) => string;
  /** The real navigation: areas, sub-pages, breadcrumb, header words. Every concept renders it (CONCEPT-BRIEF.md). */
  nav: ConceptNav;
  /** The state of the Add a machine wizard to show (`?state=` in the address). Other screens ignore it. */
  wizardState: WizardStateId;
  /** The address of the Add a machine screen in a state. */
  wizardHref: (state: WizardStateId) => string;
  /** The theme mode now. The tokens change by themselves; this is for a concept that needs to know. */
  mode: Mode;
  /** The pool as a graph (same as `data.graph`): nodes, edges, gates, the looped event script and `big`. */
  graph: PoolGraph;
  /**
   * The looped time of the graph: `const clock = useGraphClock(graph)`. Call it as a hook, always, in the same
   * place. `clock.live` is the graph state now; `clock.fresh` the events of the last tick; `clock.paused`,
   * `clock.held` and `clock.toggle` are the pause control; under reduced motion time stands still.
   */
  useGraphClock: (graph: PoolGraph) => GraphClock;
}

/** Build the real navigation for a screen. `href` is the concept's own screen address builder. */
export function buildNav(
  data: DemoData,
  ui: Ui,
  screen: AppScreenId,
  href: (s: AppScreenId) => string,
): ConceptNav {
  const n = data.nav;
  const place = n.places[screen];
  const link = (s: AppScreenId | null) => (s ? href(s) : null);
  const areas: NavAreaItem[] = n.areas.map((a) => {
    const firstSub = a.sub.find((x) => x.screen);
    return {
      id: a.id,
      label: a.label,
      realPath: a.path,
      href: link(a.screen ?? firstSub?.screen ?? null),
      current: a.id === place.area,
      sub: a.sub.map((x) => ({
        id: x.id,
        label: x.label,
        realPath: x.path,
        href: link(x.screen),
        current: a.id === place.area && x.id === place.sub,
        cli: x.cli,
      })),
      cli: a.cli,
    };
  });
  const area = areas.find((a) => a.current) ?? areas[0]!;
  const pageOf = (path: string) =>
    n.areas.flatMap((a) => a.sub).find((x) => x.path === path)?.screen ?? null;
  return {
    areas,
    area,
    sub: area.sub,
    subLabel: n.areas.find((a) => a.id === area.id)?.subLabel ?? '',
    keys: n.keys,
    commands: n.commands.map((c) => ({
      id: c.id,
      label: c.label,
      hint: c.hint,
      realPath: c.realPath,
      href: link(c.screen),
    })),
    trail: place.trail.map((c) => ({
      label: c.label,
      href: c.path ? link(pageOf(c.path)) : null,
    })),
    place: { words: placeWords(n, screen), realPath: place.realPath },
    header: {
      product: ui.shell.product,
      status: poolStatusWords(data.summary),
      live: ui.shell.live,
      login: n.user.login,
      role: n.user.role,
    },
  };
}

/** What a layout of round three receives: the same as `ConceptProps`, with the ninth screen, `ux`. */
export type LayoutProps = Omit<ConceptProps, 'screen'> & { screen: AppScreenId };
