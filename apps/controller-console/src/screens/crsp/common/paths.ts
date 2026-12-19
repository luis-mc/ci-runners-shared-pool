// CRSP724 WP0: the addresses of the CRSP, Pool and Setup pages, with no React in the file (the shell's area lists and
// the Doctor links read them too). `links.tsx` re-exports everything here and adds the link parts. The old addresses
// (under Pool Now, History and the old Setup) are gone and answer Not found (no redirects, owner decision).

/** The CRSP overview is the console's home (LOOK350: its old address is gone, no redirect, D551). */
export const OVERVIEW_PATH = '/';

// Pool: the reporting area (LOOK304, D532 to D534). One flat row of tabs: Repositories, Timeline, Board, Radar, Pool map and
// History; Timeline, Board and History each show Runs or Jobs (`?show=jobs`). A run or job page is under Timeline.
export const REPOSITORIES_LIVE = '/repositories';
export const POOL_TIMELINE = '/pool/timeline';
export const POOL_HISTORY = '/pool/history';
export const POOL_BOARD = '/pool/board';
export const POOL_RADAR = '/pool/radar';
export const POOL_MAP = '/pool/map';
/** The Jobs view of Timeline and of History (`?show=jobs`). */
export const JOBS_TIMELINE = `${POOL_TIMELINE}?show=jobs`;
export const JOBS_HISTORY = `${POOL_HISTORY}?show=jobs`;
/** The root of the run page, the job page and the checks page. */
export const RUNS_ROOT = '/runs';

// Setup: the management area (its addresses start with /pool).
export const SETUP_ROOT = '/pool';
export const REPOSITORIES_PATH = '/pool/repositories';
/** The Issues tab of Repositories: its own address, matched before `/pool/repositories/:owner/:name`. */
export const REPOSITORIES_ISSUES_PATH = '/pool/repositories/issues';
export const POOL_PATH = '/pool/configuration';
/** LOOK460 (D819): the Job sizes tab of Pool (size classes and the cost table); the old Sizes and backends address lands here. */
export const SIZES_PATH = '/pool/configuration/sizes';
export const MACHINES_PATH = '/pool/machines';
export const MACHINES_DEFAULTS_PATH = '/pool/machines/defaults';
export const MACHINES_ISSUES_PATH = '/pool/machines/issues';
export const RUNNERS_PATH = '/pool/runners';
/** The Issues tab of Runners: its own address, matched before `/pool/runners/:id`. */
export const RUNNERS_ISSUES_PATH = '/pool/runners/issues';
/** LOOK329, LOOK357: the shared services are tabs of Pool configuration, each at its own address under it (D596: the old /pool/shared addresses are gone, no redirects). */
export const GITHUB_PATH = '/pool/configuration/github';
export const IMAGES_PATH = '/pool/configuration/images';
/** LOOK473 (LOOK407): the old Cloud connectors address; it opens Where jobs run. The form moved to the AWS tab (`configPaths.ts`). */
export const CLOUD_PATH = '/pool/configuration/cloud';
/** The first-run page and the compact update page keep their addresses. */
export const FIRST_RUN_PATH = '/setup';
export const UPDATES_PATH = '/settings/updates';

// Wizards (they keep the console's wizard part; only their addresses move under Setup).
export const REPOSITORY_ADD_PATH = `${REPOSITORIES_PATH}/add`;
export const REPOSITORY_CHANGE_PATH = `${REPOSITORIES_PATH}/change`;
export const REPOSITORY_TURN_ON_PATH = `${REPOSITORIES_PATH}/turn-on`;
export const MACHINE_ADD_PATH = `${MACHINES_PATH}/add`;
export const RUNNER_ADD_PATH = `${RUNNERS_PATH}/add`;

/** Adds `?name=value` pairs (empty values left out) to a path. */
export function withQuery(
  path: string,
  q: Record<string, string | number | undefined>,
): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q))
    if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `${path}${path.includes('?') ? '&' : '?'}${s}` : path;
}

/** The run page; with `job` the run with that job picked (`/runs/<run>/jobs/<job>`); `attempt` opens an earlier attempt. */
export const runPath = (id: number, job?: number, attempt?: number): string => {
  const run = `${RUNS_ROOT}/${id}`;
  return withQuery(job === undefined ? run : `${run}/jobs/${job}`, { attempt });
};
/** The checks of one commit (kept from the console; the prototype has no page for it). */
export const checksPath = (sha: string, repo?: string): string =>
  withQuery(`${RUNS_ROOT}/checks/${sha}`, { repository: repo });
export const machinePath = (id: string): string => `${MACHINES_PATH}/${id}`;
/** LOOK430 (D816): the tabs of one machine page, the order of every resource page, Issues last. The tab is in the address (`?tab=`), Overview when it is missing. */
export const MACHINE_TABS = [
  'overview',
  'runners',
  'components',
  'settings',
  'about',
  'activity',
  'issues',
] as const;
export type MachineTab = (typeof MACHINE_TABS)[number];
export const machineTabPath = (id: string, tab: MachineTab): string =>
  tab === 'overview' ? machinePath(id) : `${machinePath(id)}?tab=${tab}`;
/** The places of the page a link can open at (`#share`). */
export type MachineSpot = 'share' | 'when' | 'disk' | 'advanced';
/** The tab that holds each place: Share, When it takes jobs and Advanced are on Settings; Disk is on About. */
export const SPOT_TAB: Record<MachineSpot, MachineTab> = {
  share: 'settings',
  when: 'settings',
  advanced: 'settings',
  disk: 'about',
};
export const machineSpotPath = (id: string, spot: MachineSpot): string =>
  `${machineTabPath(id, SPOT_TAB[spot])}#${spot}`;
/** The tab names the page had before (budget, settings, disks, actions, events): an old `?tab=` lands on the place that took over. */
export const OLD_MACHINE_TABS: Record<
  string,
  { spot?: MachineSpot; to?: string; tab?: MachineTab }
> = {
  budget: { spot: 'share' },
  disks: { spot: 'disk' },
  actions: {},
  events: { tab: 'activity' },
};
export const machineRestartPath = (id: string): string =>
  `${MACHINES_PATH}/${id}/restart`;
export const machineReadyPath = (id: string): string => `${MACHINES_PATH}/${id}/ready`;
/** The runner page by the runner's id (stable over renames). */
export const runnerPath = (id: string): string => `${RUNNERS_PATH}/${id}`;
/** A repository's Setup page: `luis-mc/moobable` opens /pool/repositories/luis-mc/moobable. */
export const repositoryPath = (repo: string): string => `${REPOSITORIES_PATH}/${repo}`;
/** The Timeline (or, with `history`, the History) of runs filtered to one repository. */
export const repoRunsPath = (repo: string, history = false): string =>
  withQuery(history ? POOL_HISTORY : POOL_TIMELINE, { repo });
/** A list filtered by one value: `/pool/timeline?show=jobs&state=waiting`. */
export const listPath = (list: string, q: Record<string, string | undefined>): string =>
  withQuery(list, q);
