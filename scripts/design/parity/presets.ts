// LOOK128 (port T3): the parity table. One entry is one screenshot pair: the same page, preset, layout and width in the
// review prototype (LOOK119 `d39fc0e8`) and in the console, side by side. The prototype's own addresses are the
// addresses on both sides (owner decision 04 Dec 2026: no redirects). The scope per release is owner D191:
//   radar     every page x every preset at 1300 and 393 px (the full matrix); the Analytics pages x 3 ranges on the
//             default preset, since their series follow the range and not the pool
//   terminal  every page, default preset, 1300 and 393 px (layout `current`)
//   bulletin  every page, default preset, 1300 and 393 px
//   smoke     16 layouts, one page (Setup), default preset, 1300 px
// Always the prototype's `pause=1` and a fixed clock `t` (a preset names its own; the default is `t=30`).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Dump {
  defaultT: number;
  presets: { id: string; t: number }[];
  settings: { key: string; group: string }[];
  fleet: { id: string }[];
}
// The prototype's dump (`dump-proto-data.mjs`); the run starts at the repository root.
const data = JSON.parse(
  readFileSync(join(process.cwd(), 'e2e/tests/web-console/proto-data-r2.json'), 'utf8'),
) as Dump;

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

/** The widths of the pairs, with a height that shows one phone or desktop screen. */
export const WIDTHS = [
  { width: 1300, height: 900 },
  { width: 393, height: 852 },
] as const;
export type ParityWidth = (typeof WIDTHS)[number]['width'];

/** The clock of a preset (`?preset=<id>`) and of "no preset". */
export const DEFAULT_T: number = data.defaultT;
export const PRESET_T: Record<string, number> = Object.fromEntries(
  data.presets.map((p) => [p.id, p.t]),
);

/** The presets of the Radar matrix: the Doctor ones, where the pool differs, and the default clock. */
export const DOCTOR_PRESETS = [
  'offline',
  'docker',
  'disk',
  'flaky',
  'draining',
  'macqueue',
] as const;
export const MATRIX_PRESETS = ['default', ...DOCTOR_PRESETS] as const;
export type PresetId = (typeof MATRIX_PRESETS)[number];

export type RangeId = '24h' | '7d' | '14d' | '30d' | '90d';
/** The ranges the Analytics pages are compared in (owner D191). */
export const RANGES: readonly RangeId[] = ['24h', '14d', '90d'];

export type Area = 'setup' | 'doctor' | 'analytics' | 'settings' | 'help';

/** What a page needs done after it opens, in both apps, before the screenshot. */
export type Step = { kind: 'range'; range: RangeId } | { kind: 'press'; name: string };

export interface PageDef {
  id: string;
  area: Area;
  /** The prototype's address, which the console must answer too. */
  path: string;
  /** Whether the page follows the Analytics range. */
  ranged?: boolean;
  steps?: readonly Step[];
}

const SETTING_PAGE = 'memory';
const ADVANCED_PAGE = data.settings.find((s) => s.group === 'Advanced')?.key ?? 'port';
const REPO = 'luis-mc/moobable';
const MACHINE = data.fleet[0]?.id ?? 'gameroompc';

export const PAGES: readonly PageDef[] = [
  // Setup and its pages
  { id: 'setup', area: 'setup', path: '/setup' },
  { id: 'setup-machine', area: 'setup', path: `/setup/machines/${MACHINE}` },
  { id: 'setup-add-machine', area: 'setup', path: '/setup/machines/add' },
  { id: 'setup-runners', area: 'setup', path: '/setup/runners' },
  { id: 'setup-images', area: 'setup', path: '/setup/images' },
  { id: 'setup-sizes', area: 'setup', path: '/setup/sizes' },
  { id: 'setup-add-repo', area: 'setup', path: '/setup/repos/add' },
  { id: 'setup-repo', area: 'setup', path: `/setup/repos/${REPO}` },
  // Doctor: the presets show the problems; the leftovers confirmation is the page after one press
  { id: 'doctor', area: 'doctor', path: '/doctor' },
  {
    id: 'doctor-leftovers',
    area: 'doctor',
    path: '/doctor',
    steps: [{ kind: 'press', name: 'Remove the leftovers' }],
  },
  // Analytics and its five More pages, in three ranges
  { id: 'analytics', area: 'analytics', path: '/analytics', ranged: true },
  {
    id: 'analytics-suggestions',
    area: 'analytics',
    path: '/analytics/suggestions',
    ranged: true,
  },
  {
    id: 'analytics-savings',
    area: 'analytics',
    path: '/analytics/savings',
    ranged: true,
  },
  {
    id: 'analytics-compare',
    area: 'analytics',
    path: '/analytics/compare',
    ranged: true,
  },
  { id: 'analytics-charts', area: 'analytics', path: '/analytics/charts', ranged: true },
  {
    id: 'analytics-elsewhere',
    area: 'analytics',
    path: '/analytics/elsewhere',
    ranged: true,
  },
  // Settings: the list, one setting, an Advanced setting, the audit log
  { id: 'settings', area: 'settings', path: '/settings' },
  { id: 'settings-one', area: 'settings', path: `/settings/${SETTING_PAGE}` },
  { id: 'settings-advanced', area: 'settings', path: `/settings/${ADVANCED_PAGE}` },
  { id: 'settings-audit', area: 'settings', path: '/settings/audit' },
  // Help: its four tabs (the prototype keeps the tab in `?tab=`, the first has none)
  { id: 'help-what', area: 'help', path: '/help' },
  { id: 'help-decides', area: 'help', path: '/help?tab=decides' },
  { id: 'help-how', area: 'help', path: '/help?tab=how' },
  { id: 'help-words', area: 'help', path: '/help?tab=words' },
];

export type Scope = 'radar' | 'terminal' | 'bulletin' | 'smoke';

export interface ParityEntry {
  /** A file-name safe key: page, layout, preset, range, width. */
  id: string;
  page: PageDef;
  layout: LayoutSlug;
  preset: PresetId;
  range: RangeId | null;
  width: ParityWidth;
  height: number;
  scope: Scope;
  /** The prototype's address with its query: layout, preset or t, and `pause=1`. */
  protoUrl: string;
  /** The console's address (the same path; the look and the clock come from the mocks). */
  consoleUrl: string;
  steps: readonly Step[];
}

/** The prototype's query for a layout and preset: `pause=1` always, and a fixed `t` when no preset names one. */
export function protoQuery(layout: LayoutSlug, preset: PresetId): string {
  const q = new URLSearchParams({ layout });
  if (preset === 'default') q.set('t', String(DEFAULT_T));
  else q.set('preset', preset);
  q.set('pause', '1');
  return q.toString();
}

function withQuery(path: string, query: string): string {
  return `${path}${path.includes('?') ? '&' : '?'}${query}`;
}

function entry(
  page: PageDef,
  layout: LayoutSlug,
  preset: PresetId,
  range: RangeId | null,
  w: (typeof WIDTHS)[number],
  scope: Scope,
): ParityEntry {
  // The smoke pairs of Radar, Terminal and Bulletin are the same page and layout as pairs of their own scopes:
  // their own key keeps the result and image files apart.
  const id = [scope === 'smoke' ? 'smoke' : null, page.id, layout, preset, range, w.width]
    .filter((x) => x !== null)
    .join('.');
  return {
    id,
    page,
    layout,
    preset,
    range,
    width: w.width,
    height: w.height,
    scope,
    protoUrl: withQuery(page.path, protoQuery(layout, preset)),
    consoleUrl: page.path,
    steps: [...(range ? [{ kind: 'range', range } as const] : []), ...(page.steps ?? [])],
  };
}

/** The entries of one scope, in the order of the report. */
export function entries(scope: Scope): ParityEntry[] {
  const out: ParityEntry[] = [];
  if (scope === 'smoke') {
    // The smoke page is Setup unless a run names another (the page a task touches): PARITY_SMOKE_PAGE=settings-audit.
    const page = PAGES.find(
      (p) => p.id === (process.env.PARITY_SMOKE_PAGE ?? 'setup'),
    ) as PageDef;
    for (const layout of LAYOUT_SLUGS)
      out.push(entry(page, layout, 'default', null, WIDTHS[0], scope));
    return out;
  }
  const layout: LayoutSlug =
    scope === 'radar' ? 'radar' : scope === 'terminal' ? 'current' : 'bulletin';
  for (const w of WIDTHS) {
    for (const page of PAGES) {
      const presets: readonly PresetId[] =
        scope === 'radar' && !page.ranged ? MATRIX_PRESETS : ['default'];
      const ranges: readonly (RangeId | null)[] = page.ranged ? RANGES : [null];
      for (const preset of presets)
        for (const range of ranges)
          out.push(entry(page, layout, preset, range, w, scope));
    }
  }
  return out;
}

/** All scopes, each entry once (the Terminal and Bulletin pairs differ from Radar by layout). */
export function allEntries(): ParityEntry[] {
  return (['radar', 'terminal', 'bulletin', 'smoke'] as const).flatMap(entries);
}
