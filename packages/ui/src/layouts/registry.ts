// The layout contract (web-console 4.9, CRSP467; design system tokens.md, Theme keys and layouts). A layout is a
// Frame, a root class that scopes its CSS (under `packages/ui/src/layouts/`), a default theme and a Preview. The 16
// slugs live here and nowhere else in the console; the server keeps its own list (`auth/preferences.go`) and a test
// compares the two. At this task only Terminal (`current`, the first and default layout, D150) is registered; the
// later layout tasks add their entry to `LAYOUTS` and take their slug off `PENDING_LAYOUT_SLUGS` by registering it.
import type { ComponentType } from 'react';
import type { FrameProps } from '../components/Shell';
import { THEME_CHOICES, TEXT_SIZE_DEFAULT, TEXT_SIZE_STEPS } from '../themes';
import { ClassicFrame, ClassicPreview, CLASSIC_THEME_ID } from './classic';
import { NEON_LAYOUT } from './neon';
import { GATES_LAYOUT } from './gates';
import { PROMPT_LAYOUT } from './prompt';
import { BULLETIN_LAYOUT } from './bulletin';
import { PHOSPHOR_LAYOUT } from './phosphor';
import { MISSION_LAYOUT } from './mission';
import { PULSE_LAYOUT } from './pulse';
import { PIXEL_LAYOUT } from './pixel';
import { SHEET_LAYOUT } from './sheet';
import { LEDGER_LAYOUT } from './ledger';
import { GREENHOUSE_LAYOUT } from './greenhouse';
import { RADAR_LAYOUT } from './radar';
import { POOLMAP_LAYOUT } from './poolmap';
import { TreeFrame, TreePreview, TREE_THEME_ID } from './tree';
import { Frame } from './current/Frame';
import { Preview } from './current/Preview';
import { CURRENT_DEFAULT_THEME } from './current/theme';

/** The 16 console layouts, in the order the picker shows them: Terminal first (D150). */
export const LAYOUT_SLUGS = [
  'current',
  'classic',
  'neon',
  'gates',
  'prompt',
  'tree',
  'bulletin',
  'phosphor',
  'mission',
  'pulse',
  'pixel',
  'sheet',
  'ledger',
  'greenhouse',
  'radar',
  'poolmap',
] as const;
export type LayoutSlug = (typeof LAYOUT_SLUGS)[number];

/** The slug of the default layout: Terminal (D150). */
export const DEFAULT_LAYOUT_SLUG: LayoutSlug = 'current';

/** What a layout's `Preview` takes: the mode to draw its small picture in. */
export interface LayoutPreviewProps {
  mode: 'dark' | 'light';
}

export interface LayoutInfo {
  readonly slug: LayoutSlug;
  /** The class on the page root that scopes the layout's CSS (`layouts/<name>.css`). */
  readonly rootClass: string;
  /** The theme id the layout paints in until the user picks another: a `THEME_CHOICES` id (the data of `<slug>-default`). */
  readonly theme: string;
  /** The window of the layout: header, menu, banner, strip, main column, action bar slot and key hints. */
  readonly Frame: ComponentType<FrameProps>;
  /** A small picture of the layout, for the picker. */
  readonly Preview: ComponentType<LayoutPreviewProps>;
}

/** The id of a layout's own default theme: `<slug>-default` (the id the server accepts; `auth.ThemeIDs`). */
export function defaultThemeAlias(slug: LayoutSlug): string {
  return `${slug}-default`;
}

/** Terminal (`current`): the layout of today's console. Its folder is `layouts/current/` (CSS `current.css` under `layout-terminal`). */
export const TERMINAL_LAYOUT: LayoutInfo = {
  slug: 'current',
  rootClass: 'layout-terminal',
  theme: CURRENT_DEFAULT_THEME.themeId,
  Frame,
  Preview,
};

/** Frames (`classic`, CRSP476): the shipped console with the clutter taken out. Its CSS is `layouts/classic/classic.css` under `layout-classic`. */
export const CLASSIC_LAYOUT: LayoutInfo = {
  slug: 'classic',
  rootClass: 'layout-classic',
  theme: CLASSIC_THEME_ID,
  Frame: ClassicFrame,
  Preview: ClassicPreview,
};

/** Tree (`tree`, CRSP480): a thin re-skin of the shared parts. Its CSS is `layouts/tree/tree.css` under `layout-tree`. */
export const TREE_LAYOUT: LayoutInfo = {
  slug: 'tree',
  rootClass: 'layout-tree',
  theme: TREE_THEME_ID,
  Frame: TreeFrame,
  Preview: TreePreview,
};

/** The registered layouts. The other layouts are filled by the layout tasks (CRSP464 phase C), one entry each. */
export const LAYOUTS: readonly LayoutInfo[] = [
  TERMINAL_LAYOUT,
  CLASSIC_LAYOUT,
  NEON_LAYOUT,
  GATES_LAYOUT,
  PROMPT_LAYOUT,
  TREE_LAYOUT,
  BULLETIN_LAYOUT,
  PHOSPHOR_LAYOUT,
  MISSION_LAYOUT,
  PULSE_LAYOUT,
  PIXEL_LAYOUT,
  SHEET_LAYOUT,
  LEDGER_LAYOUT,
  GREENHOUSE_LAYOUT,
  RADAR_LAYOUT,
  POOLMAP_LAYOUT,
];

/** The slugs with no entry yet: the layout tasks shrink this list to nothing. */
export const PENDING_LAYOUT_SLUGS: readonly LayoutSlug[] = LAYOUT_SLUGS.filter(
  (s) => !LAYOUTS.some((l) => l.slug === s),
);

export function isLayoutSlug(value: unknown): value is LayoutSlug {
  return typeof value === 'string' && (LAYOUT_SLUGS as readonly string[]).includes(value);
}

/** The layout of a slug; Terminal for an unknown, missing or not yet registered slug (D150). */
export function layoutOf(
  slug: unknown,
  layouts: readonly LayoutInfo[] = LAYOUTS,
): LayoutInfo {
  return layouts.find((l) => l.slug === slug) ?? TERMINAL_LAYOUT;
}

export type ThemeMode = 'system' | 'dark' | 'light';
export type GraphStyle = 'blocks' | 'dots';

/** What a saved record may carry (the CRSP468 contract); every field may be missing or hold an old value. */
export interface LookRecord {
  layout?: unknown;
  theme?: unknown;
  mode?: unknown;
  textSize?: unknown;
  graphs?: unknown;
}

export interface Look {
  layout: LayoutInfo;
  /** A `THEME_CHOICES` id: the user's choice, or the layout's default theme. */
  themeId: string;
  mode: ThemeMode;
  /** Percent of the base type scale. */
  textSize: number;
  graphs: GraphStyle;
}

/** The sizes a record may hold: the steps of `themes.ts` (70 to 130). */
const TEXT_SIZES: readonly number[] = TEXT_SIZE_STEPS;

/**
 * The look a record asks for, with the contract defaults (CRSP468): layout `current`, the layout's default theme,
 * mode `system`, text size 100, graphs `blocks`. A value that is missing, of the wrong type or not known falls back
 * to its default, so an old record never breaks the page. Pure: no server call, no page change.
 */
export function resolveLook(
  record?: LookRecord | null,
  layouts: readonly LayoutInfo[] = LAYOUTS,
): Look {
  const r = record ?? {};
  const layout = layoutOf(r.layout, layouts);
  const wanted = r.theme;
  const themeId =
    typeof wanted === 'string' && THEME_CHOICES.some((t) => t.id === wanted)
      ? wanted
      : layout.theme;
  const mode: ThemeMode =
    r.mode === 'dark' || r.mode === 'light' || r.mode === 'system' ? r.mode : 'system';
  const textSize =
    typeof r.textSize === 'number' && TEXT_SIZES.includes(r.textSize)
      ? r.textSize
      : TEXT_SIZE_DEFAULT;
  const graphs: GraphStyle = r.graphs === 'dots' ? 'dots' : 'blocks';
  return { layout, themeId, mode, textSize, graphs };
}
