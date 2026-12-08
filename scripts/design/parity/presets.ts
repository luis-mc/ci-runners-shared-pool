// LOOK128 (port T3): the parity table. One entry is one screenshot pair: the same page, preset, layout and width in the
// review prototype (LOOK145 `073bf500`, branch `LOOK145-prototype-review`, owner Q-X1) and in the console, side by side. The prototype's own addresses are the
// addresses on both sides (owner decision 04 Dec 2026: no redirects), except the run, job, checks and notices pages,
// which the prototype keeps under `/pool/runs7` and the console under `/pool/now` and `/notices` (`consolePath`). The scope per release is owner D191:
//   radar     every page x every preset at 1300 and 393 px (the full matrix); the Analytics pages x 3 ranges on the
//             default preset, since their series follow the range and not the pool
//   terminal  every page, default preset, 1300 and 393 px (layout `current`)
//   bulletin  every page, default preset, 1300 and 393 px
//   smoke     10 layouts, one page (Setup), default preset, 1300 px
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
  'neon',
  'gates',
  'prompt',
  'bulletin',
  'phosphor',
  'mission',
  'pixel',
  'sheet',
  'radar',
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
/** The presets of the Now page: the Doctor ones plus the two quiet and busy moments (LOOK145 `?preset=`). */
export const NOW_PRESETS = [
  'default',
  'quiet',
  'burst',
  'offline',
  'draining',
  'macqueue',
  'flaky',
] as const;
export type PresetId = (typeof MATRIX_PRESETS)[number] | (typeof NOW_PRESETS)[number];

export type RangeId = '24h' | '7d' | '14d' | '30d' | '90d';
/** The ranges the Analytics pages are compared in (owner D191). */
export const RANGES: readonly RangeId[] = ['24h', '14d', '90d'];

export type Area =
  'pool' | 'run' | 'setup' | 'doctor' | 'analytics' | 'settings' | 'help';

/** What a page needs done after it opens, in both apps, before the screenshot. */
export type Step =
  | { kind: 'range'; range: RangeId }
  | { kind: 'press'; name: string }
  /** Opens a folded pane by the words of its summary line (a regular expression source). */
  | { kind: 'fold'; summary: string };

export interface PageDef {
  id: string;
  area: Area;
  /** The prototype's address, which the console must answer too (unless `consolePath` says otherwise). */
  path: string;
  /** The prototype's address of a page whose path depends on the layout (the visual page); wins over `path`. */
  pathFor?: (layout: LayoutSlug) => string;
  /** The console's address when it differs from the prototype's (the run, job, checks and notices pages). */
  consolePath?: string;
  /** The presets this page is compared in on Radar (the first one is the Terminal and Bulletin preset). */
  presets?: readonly PresetId[];
  /** A page of one problem preset: compared on Radar only (Terminal and Bulletin keep the default preset). */
  radarOnly?: boolean;
  /** Whether the page follows the Analytics range. */
  ranged?: boolean;
  steps?: readonly Step[];
}

// CRSP747 (LOOK215): Memory, CPU, Public repositories, Job timeout, Queue order and Cloud overflow left Settings for
// Setup (their old addresses redirect there), so the pairs use settings that stay: Stay signed in and an Advanced one.
const MOVED_SETTINGS = [
  'memory',
  'cpu',
  'public',
  'timeout',
  'order',
  'name',
  'cloud',
  'machines',
];
const SETTING_PAGE = 'signin';
const ADVANCED_PAGE =
  data.settings.find((s) => s.group === 'Advanced' && !MOVED_SETTINGS.includes(s.key))
    ?.key ?? 'port';
const REPO = 'luis-mc/moobable';
/** The path of each layout's own visual page (`visuals/<slug>.tsx`, `path`); the three plain layouts share `steps`. */
const VISUAL_PATH: Record<LayoutSlug, string> = {
  current: 'steps',
  neon: 'steps',
  phosphor: 'steps',
  radar: 'radar',
  bulletin: 'map',
  gates: 'gates',
  mission: 'telemetry',
  pixel: 'yard',
  prompt: 'session',
  sheet: 'worksheet',
};
const MACHINE = data.fleet[0]?.id ?? 'gameroompc';

export const PAGES: readonly PageDef[] = [
  // Pool: Now, History, the layout's visual page, Machines, a machine (LOOK145 `/pool/*`)
  { id: 'now', area: 'pool', path: '/pool/now', presets: NOW_PRESETS },
  { id: 'history', area: 'pool', path: '/pool/history' },
  {
    id: 'visual',
    area: 'pool',
    path: '/pool/steps',
    pathFor: (l) => `/pool/${VISUAL_PATH[l]}`,
  },
  { id: 'machines', area: 'pool', path: '/pool/machines' },
  { id: 'machine', area: 'pool', path: `/pool/machines/${MACHINE}` },
  {
    id: 'machine-offline',
    area: 'pool',
    path: '/pool/machines/rpi5',
    presets: ['offline'],
    radarOnly: true,
  },
  {
    id: 'machine-docker',
    area: 'pool',
    path: '/pool/machines/gameroompc',
    presets: ['docker'],
    radarOnly: true,
  },
  {
    id: 'machine-disk',
    area: 'pool',
    path: '/pool/machines/linuxsrv',
    presets: ['disk'],
    radarOnly: true,
  },
  {
    id: 'machine-draining',
    area: 'pool',
    path: '/pool/machines/winbuild',
    presets: ['draining'],
    radarOnly: true,
  },
  // Run, job, commit checks and notices: the prototype's `/pool/runs7/*` (runs 8141 to 8144 and commit 3fa91c2 are
  // the demo ones its `?preset=runfail|runlive|runwait|runok|checks` open), the console's addresses (owner 04 Dec)
  {
    id: 'run-runfail',
    area: 'run',
    path: '/pool/runs7/8141',
    consolePath: '/pool/now/runs/8141',
  },
  {
    id: 'run-runlive',
    area: 'run',
    path: '/pool/runs7/8142/jobs/e2e',
    consolePath: '/pool/now/jobs/e2e',
  },
  {
    id: 'run-runwait',
    area: 'run',
    path: '/pool/runs7/8143',
    consolePath: '/pool/now/runs/8143',
  },
  {
    id: 'run-runok',
    area: 'run',
    path: '/pool/runs7/8144',
    consolePath: '/pool/now/runs/8144',
  },
  {
    id: 'job-runfail',
    area: 'run',
    path: '/pool/runs7/8141/jobs/e2e',
    consolePath: '/pool/now/jobs/e2e',
  },
  {
    id: 'checks',
    area: 'run',
    path: '/pool/runs7/checks/3fa91c2',
    consolePath: '/pool/now/checks/3fa91c2',
  },
  { id: 'notices', area: 'run', path: '/pool/runs7/notices', consolePath: '/notices' },
  { id: 'analytics-failures', area: 'analytics', path: '/analytics/failures' },
  // Setup and its pages
  // The prototype sends /setup to its first tab, Repositories; the console's /setup is that landing.
  { id: 'setup', area: 'setup', path: '/setup/repositories', consolePath: '/setup' },
  { id: 'setup-machine', area: 'setup', path: `/setup/pool/machines/${MACHINE}` },
  { id: 'setup-add-machine', area: 'setup', path: '/setup/pool/machines/add' },
  { id: 'setup-runners', area: 'setup', path: '/setup/pool/runners' },
  { id: 'setup-images', area: 'setup', path: '/setup/shared/images' },
  { id: 'setup-sizes', area: 'setup', path: '/setup/pool/sizes' },
  { id: 'setup-cloud', area: 'setup', path: '/setup/shared/cloud' },
  { id: 'setup-add-repo', area: 'setup', path: '/setup/repositories/add' },
  { id: 'setup-repo', area: 'setup', path: `/setup/repositories/${REPO}` },
  // Doctor: the presets show the problems; the leftovers confirmation is the page after one press
  { id: 'doctor', area: 'doctor', path: '/doctor' },
  {
    id: 'doctor-leftovers',
    area: 'doctor',
    path: '/doctor',
    steps: [{ kind: 'press', name: 'Remove the leftovers|^Remove \\d+ items?$' }],
  },
  // Analytics and its five More pages, in three ranges
  { id: 'analytics', area: 'analytics', path: '/analytics', ranged: true },
  // The Tests and Guardrails panes are folded on the landing page: one pair each with the fold open
  {
    id: 'analytics-tests',
    area: 'analytics',
    path: '/analytics',
    ranged: true,
    steps: [{ kind: 'fold', summary: 'slowest, \\d+ flaky' }],
  },
  {
    id: 'analytics-guardrails',
    area: 'analytics',
    path: '/analytics',
    ranged: true,
    steps: [{ kind: 'fold', summary: '\\d+ of \\d+ hold' }],
  },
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
  // Settings: the list, one setting, an Advanced setting, the audit log, the Updates pane
  { id: 'settings', area: 'settings', path: '/settings' },
  { id: 'settings-one', area: 'settings', path: `/settings/${SETTING_PAGE}` },
  { id: 'settings-advanced', area: 'settings', path: `/settings/${ADVANCED_PAGE}` },
  { id: 'settings-audit', area: 'settings', path: '/settings/audit' },
  // CRSP747: the version link (top right) opens Settings at its Updates pane
  { id: 'settings-updates', area: 'settings', path: '/settings/updates' },
  // Help (CRSP740): a docs site, one address per topic; the first topic, a concept with a diagram, a Fix guide and the words
  { id: 'help-what', area: 'help', path: '/help/what' },
  { id: 'help-picks', area: 'help', path: '/help/how-crsp-picks' },
  { id: 'help-fix', area: 'help', path: '/help/fix-docker' },
  { id: 'help-words', area: 'help', path: '/help/words' },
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
    protoUrl: withQuery(page.pathFor?.(layout) ?? page.path, protoQuery(layout, preset)),
    consoleUrl: page.consolePath ?? page.pathFor?.(layout) ?? page.path,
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
      if (page.radarOnly && scope !== 'radar') continue;
      const own = page.presets ?? MATRIX_PRESETS;
      const presets: readonly PresetId[] =
        scope === 'radar' && !page.ranged ? own : [own[0] as PresetId];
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
