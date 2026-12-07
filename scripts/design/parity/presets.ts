// LOOK128 (port T3), CRSP736 (port CRSP724): the parity table. One entry is one screenshot pair: the same page, preset,
// layout and width in the prototype (the local review prototype, branch `LOOK145-prototype-review`, served on
// 127.0.0.1:5291) and in the console, side by side. Since the port the two have one address table (owner: no redirects),
// so a page has one path; `consolePath` names the few that differ (the prototype's `/pool/runs7` checks and notices, the
// runner page by id, and the shared services, which the prototype keeps under `/settings/shared` and the console under
// Setup's fifth tab `/pool/shared`). Radar is the only layout compared for now (owner); `ENABLED_SCOPES` turns the
// others back on:
//   radar     every page x every preset at 1300 and 393 px; the Analytics pages x 3 ranges on the default preset
//   terminal  every page, default preset, 1300 and 393 px (layout `current`)   [off]
//   bulletin  every page, default preset, 1300 and 393 px                      [off]
//   smoke     10 layouts, one page (the overview), default preset, 1300 px    [off]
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
/** The presets of the run and job pages: the prototype's failing run (`?preset=failure`). */
export const RUN_PRESETS = ['failure'] as const;
export type PresetId =
  | (typeof MATRIX_PRESETS)[number]
  | (typeof NOW_PRESETS)[number]
  | (typeof RUN_PRESETS)[number];

export type RangeId = '24h' | '7d' | '14d' | '30d' | '90d';
/** The ranges the Analytics pages are compared in (owner D191). */
export const RANGES: readonly RangeId[] = ['24h', '14d', '90d'];

export type Area =
  'crsp' | 'pool' | 'run' | 'setup' | 'doctor' | 'analytics' | 'settings' | 'help';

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

const SETTING_PAGE = 'memory';
const ADVANCED_PAGE = data.settings.find((s) => s.group === 'Advanced')?.key ?? 'port';
const REPO = 'luis-mc/moobable';
const MACHINE = data.fleet[0]?.id ?? 'gameroompc';
/** The prototype's demo run and job (data.ts: the first run of the scenario and its first job). */
const RUN = 46929866464;
const JOB = 1000;
/** The prototype's first runner: `<machine>/<runner name>`; the runner name is `<machine>-pool-1-r<runner id>`. */
const RUNNER_PROTO = 'gameroompc/gameroompc-pool-1-r1298238811';

export const PAGES: readonly PageDef[] = [
  // CRSP: the overview (the prototype's `/` opens it)
  { id: 'overview', area: 'crsp', path: '/overview', presets: NOW_PRESETS },
  // Pool: Repositories, Runs and Jobs, each live and finished; Runs and Jobs also as Timeline and as the layout's visual page
  { id: 'repositories-live', area: 'pool', path: '/repositories' },
  { id: 'repositories-history', area: 'pool', path: '/repositories/history' },
  { id: 'runs-live', area: 'pool', path: '/runs', presets: NOW_PRESETS },
  { id: 'runs-timeline', area: 'pool', path: '/runs?view=timeline' },
  { id: 'runs-visual', area: 'pool', path: '/runs?view=visual' },
  { id: 'runs-history', area: 'pool', path: '/runs/history' },
  { id: 'jobs-live', area: 'pool', path: '/jobs', presets: NOW_PRESETS },
  { id: 'jobs-timeline', area: 'pool', path: '/jobs?view=timeline' },
  { id: 'jobs-history', area: 'pool', path: '/jobs/history' },
  // The run and job pages: the demo run and job of the prototype, then the same pages under its failing and waiting presets
  { id: 'run', area: 'run', path: `/runs/${RUN}`, consolePath: `/runs/${RUN}` },
  {
    id: 'run-failure',
    area: 'run',
    path: `/runs/${RUN}`,
    presets: RUN_PRESETS,
    radarOnly: true,
  },
  { id: 'job', area: 'run', path: `/jobs/${JOB}`, consolePath: `/jobs/${JOB}` },
  {
    id: 'job-failure',
    area: 'run',
    path: `/jobs/${JOB}`,
    presets: RUN_PRESETS,
    radarOnly: true,
  },
  // Checks of a commit and the notices: the prototype keeps them under `/pool/runs7`, the console at `/runs/checks` and `/notices`
  {
    id: 'checks',
    area: 'run',
    path: '/pool/runs7/checks/3fa91c2',
    consolePath: '/runs/checks/3fa91c2',
  },
  { id: 'notices', area: 'run', path: '/pool/runs7/notices', consolePath: '/notices' },
  { id: 'analytics-failures', area: 'analytics', path: '/analytics/failures' },
  // Setup: Repositories (`/pool` opens it), Pool configuration, Machines, Runners, Shared services (fifth tab)
  { id: 'setup-repositories', area: 'setup', path: '/pool/repositories' },
  { id: 'setup-add-repo', area: 'setup', path: '/pool/repositories/add' },
  { id: 'setup-repo', area: 'setup', path: `/pool/repositories/${REPO}` },
  { id: 'setup-configuration', area: 'setup', path: '/pool/configuration' },
  { id: 'setup-sizes', area: 'setup', path: '/pool/configuration/sizes' },
  { id: 'setup-machines', area: 'setup', path: '/pool/machines' },
  { id: 'setup-machine', area: 'setup', path: `/pool/machines/${MACHINE}` },
  { id: 'setup-add-machine', area: 'setup', path: '/pool/machines/add' },
  {
    id: 'setup-machine-offline',
    area: 'setup',
    path: '/pool/machines/rpi5',
    presets: ['offline'],
    radarOnly: true,
  },
  {
    id: 'setup-machine-docker',
    area: 'setup',
    path: '/pool/machines/gameroompc',
    presets: ['docker'],
    radarOnly: true,
  },
  {
    id: 'setup-machine-disk',
    area: 'setup',
    path: '/pool/machines/linuxsrv',
    presets: ['disk'],
    radarOnly: true,
  },
  {
    id: 'setup-machine-draining',
    area: 'setup',
    path: '/pool/machines/winbuild',
    presets: ['draining'],
    radarOnly: true,
  },
  { id: 'setup-runners', area: 'setup', path: '/pool/runners' },
  // The prototype's runner page is `/pool/runners/<machine>/<runner name>`; the console's is by the runner's id
  {
    id: 'setup-runner',
    area: 'setup',
    path: `/pool/runners/${RUNNER_PROTO}`,
    consolePath: '/pool/runners/r1',
  },
  { id: 'setup-shared', area: 'setup', path: '/pool/shared' },
  // The prototype keeps the shared services' pages under `/settings/shared`; the console under Setup's fifth tab
  {
    id: 'setup-images',
    area: 'setup',
    path: '/settings/shared/images',
    consolePath: '/pool/shared/images',
  },
  {
    id: 'setup-registry',
    area: 'setup',
    path: '/settings/shared/registry',
    consolePath: '/pool/shared/registry',
  },
  {
    id: 'setup-cloud',
    area: 'setup',
    path: '/settings/shared/cloud',
    consolePath: '/pool/shared/cloud',
  },
  {
    id: 'setup-github',
    area: 'setup',
    path: '/settings/shared/github',
    consolePath: '/pool/shared/github',
  },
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
/** The scopes a run compares when `PARITY_SCOPE` is not set: Radar only (owner, CRSP724). */
export const ENABLED_SCOPES: readonly Scope[] = ['radar'];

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
    // The smoke page is the overview unless a run names another (the page a task touches): PARITY_SMOKE_PAGE=settings-audit.
    const page = PAGES.find(
      (p) => p.id === (process.env.PARITY_SMOKE_PAGE ?? 'overview'),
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

/** The enabled scopes, each entry once (the Terminal and Bulletin pairs differ from Radar by layout). */
export function allEntries(): ParityEntry[] {
  return ENABLED_SCOPES.flatMap(entries);
}
