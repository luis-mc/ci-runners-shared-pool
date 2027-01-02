// CRSP724 WP0: the addresses of the CRSP, Pool and Setup pages, with no React in the file (the shell's area lists and
// the Doctor links read them too). `links.tsx` re-exports everything here and adds the link parts. The old Runs and Jobs
// list addresses (`/runs`, `/runs/history`, `/jobs`, `/jobs/history`, `/jobs/issues`) redirect to the Pool tabs (D534).

export const OVERVIEW_PATH = '/overview';

// Pool: the reporting area. Live and History are a switch inside each page, not menu pages.
export const REPOSITORIES_LIVE = '/repositories';
export const REPOSITORIES_HISTORY = '/repositories/history';
/** The run pages live under `/runs/<run>` (D530); the lists moved to the Pool tabs (D532 to D534). */
export const RUNS_LIVE = '/runs';
/** Job pages: the old `/jobs/<id>` finds the job's run and moves to `/runs/<run>/jobs/<id>`. */
export const JOBS_LIVE = '/jobs';
/** LOOK304 (D532, D533, D534): Pool is one tab row, Repositories | Timeline | Board | History | Radar | Pool map. Timeline,
 * Board and History each show Runs (the default) or Jobs (`?show=jobs`). */
export const POOL_TIMELINE = '/pool/timeline';
export const POOL_BOARD = '/pool/board';
export const POOL_HISTORY = '/pool/history';
export const POOL_RADAR = '/pool/radar';
export const POOL_MAP = '/pool/map';
/** The Runs and Jobs sides of the same views (the `show` switch). */
export const RUNS_HISTORY = POOL_HISTORY;
export const JOBS_TIMELINE = `${POOL_TIMELINE}?show=jobs`;
export const JOBS_HISTORY = `${POOL_HISTORY}?show=jobs`;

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
/** LOOK329: the shared services are tabs of Pool configuration, each at its own address under it. */
export const GITHUB_PATH = '/pool/configuration/github';
export const IMAGES_PATH = '/pool/configuration/images';
export const REGISTRY_PATH = '/pool/configuration/registry';
/** LOOK407 (D735, D743): the old Cloud connectors address answers with the Where jobs run tab; GitHub-hosted runners and AWS have their own tabs. */
export const CLOUD_PATH = '/pool/configuration/cloud';
export const WHERE_PATH = '/pool/configuration/where';
export const HOSTED_PATH = '/pool/configuration/hosted';
export const AWS_PATH = '/pool/configuration/aws';
/** The first-run page and the compact update page keep their addresses. */
export const FIRST_RUN_PATH = '/setup';
export const UPDATES_PATH = '/settings/updates';

// Wizards (they keep the console's wizard part; only their addresses move under Setup).
export const REPOSITORY_ADD_PATH = `${REPOSITORIES_PATH}/add`;
export const REPOSITORY_CHANGE_PATH = `${REPOSITORIES_PATH}/change`;
export const REPOSITORY_TURN_ON_PATH = `${REPOSITORIES_PATH}/turn-on`;
export const MACHINE_ADD_PATH = `${MACHINES_PATH}/add`;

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
export const runPath = (id: number, job?: number, attempt?: number): string =>
  withQuery(`${RUNS_LIVE}/${id}${job === undefined ? '' : `/jobs/${job}`}`, { attempt });
export const jobPath = (id: number): string => `${JOBS_LIVE}/${id}`;
/** The checks of one commit (kept from the console; the prototype has no page for it). */
export const checksPath = (sha: string, repo?: string): string =>
  withQuery(`${RUNS_LIVE}/checks/${sha}`, { repository: repo });
export const machinePath = (id: string): string => `${MACHINES_PATH}/${id}`;
/** LOOK385 (D680), LOOK413 (D771): the tabs of one machine page; the tab is in the address (`?tab=`), Overview when it is missing. */
/** LOOK456 (D816): every resource page has the same tab order, Issues always last: Overview, the list it holds, Settings, About, Activity, Issues. */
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
/** The places of the Overview a person can be sent to (a link opens the page at that pane). */
export type MachineSpot = 'share' | 'when' | 'disk' | 'advanced';
/** LOOK456: the tab that holds each place (Share, When it takes jobs and Advanced are Settings; Disk is About). */
export const SPOT_TAB: Record<MachineSpot, MachineTab> = {
  share: 'settings',
  when: 'settings',
  advanced: 'settings',
  disk: 'about',
};
export const machineSpotPath = (id: string, spot: MachineSpot): string =>
  `${machineTabPath(id, SPOT_TAB[spot])}#${spot}`;
/**
 * LOOK413 (D771): the tabs the machine page had before (Budget, Settings, Disks, Actions, Issues). An old link or `?tab=` value lands on
 * the place that took over: Budget and Settings are the share and the pause control of the Overview, Disks is its disk row, Actions
 * is the menu on the title row. Issues is the last tab again (LOOK455, D694: issues are the last tab of every resource).
 */
export const OLD_MACHINE_TABS: Record<
  string,
  { spot?: MachineSpot; to?: string; tab?: MachineTab }
> = {
  budget: { spot: 'share' },
  disks: { spot: 'disk' },
  actions: {},
  // LOOK456 (D816): the Events tab is Activity.
  events: { tab: 'activity' },
};
export const machineRestartPath = (id: string): string =>
  `${MACHINES_PATH}/${id}/restart`;
export const machineReadyPath = (id: string): string => `${MACHINES_PATH}/${id}/ready`;
/** The runner page by the runner's id (stable over renames). */
export const runnerPath = (id: string): string => `${RUNNERS_PATH}/${id}`;
/** A repository's Setup page: `luis-mc/moobable` opens /pool/repositories/luis-mc/moobable. */
export const repositoryPath = (repo: string): string => `${REPOSITORIES_PATH}/${repo}`;
/** Runs (live, or the finished ones) filtered to one repository. */
export const repoRunsPath = (repo: string, history = false): string =>
  withQuery(history ? POOL_HISTORY : POOL_TIMELINE, { repo });
/** A list filtered by one value: `/jobs?state=waiting`. */
export const listPath = (list: string, q: Record<string, string | undefined>): string =>
  withQuery(list, q);
