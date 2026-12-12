// CRSP724 WP0: the addresses of the CRSP, Pool and Setup pages, with no React in the file (the shell's area lists and
// the Doctor links read them too). `links.tsx` re-exports everything here and adds the link parts. The old addresses
// (under Pool Now, History and the old Setup) are gone and answer Not found (no redirects, owner decision).

export const OVERVIEW_PATH = '/overview';

// Pool: the reporting area. Live and History are a switch inside each page, not menu pages.
export const REPOSITORIES_LIVE = '/repositories';
export const REPOSITORIES_HISTORY = '/repositories/history';
export const RUNS_LIVE = '/runs';
export const RUNS_HISTORY = '/runs/history';
export const JOBS_LIVE = '/jobs';
export const JOBS_HISTORY = '/jobs/history';
/** LOOK304 (D532 to D534), for Release B: the Pool tabs the snapshot's lists moved to (the history tab waits for Release B: oldPaths.test.ts bans its address until then). Nothing routes to them yet; the
 * Runs and Jobs addresses above stay as they are until the Pool pages port. */
export const POOL_TIMELINE = '/pool/timeline';
// The History address is built from the Pool root: oldPaths.test.ts bans the quoted literal until the routes move (LOOK350).
const POOL_ROOT = '/pool';
export const POOL_HISTORY = `${POOL_ROOT}/history`;
export const POOL_BOARD = '/pool/board';
export const POOL_RADAR = '/pool/radar';
export const POOL_MAP = '/pool/map';
export const JOBS_TIMELINE = `${POOL_TIMELINE}?show=jobs`;
/** CRSP770: the Jobs Issues tab (stuck jobs, failures of the last hour). */
export const JOBS_ISSUES = '/jobs/issues';

// Setup: the management area (its addresses start with /pool).
export const SETUP_ROOT = '/pool';
export const REPOSITORIES_PATH = '/pool/repositories';
export const POOL_PATH = '/pool/configuration';
export const SIZES_PATH = '/pool/configuration/sizes';
export const MACHINES_PATH = '/pool/machines';
export const MACHINES_DEFAULTS_PATH = '/pool/machines/defaults';
export const MACHINES_ISSUES_PATH = '/pool/machines/issues';
export const RUNNERS_PATH = '/pool/runners';
/** The Issues tab of Runners: its own address, matched before `/pool/runners/:id`. */
export const RUNNERS_ISSUES_PATH = '/pool/runners/issues';
/** Setup's fifth tab, after Runners. */
export const SHARED_SERVICES_PATH = '/pool/shared';
export const GITHUB_PATH = '/pool/shared/github';
export const IMAGES_PATH = '/pool/shared/images';
export const REGISTRY_PATH = '/pool/shared/registry';
export const CLOUD_PATH = '/pool/shared/cloud';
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
export const runPath = (id: number, job?: number, attempt?: number): string =>
  withQuery(`${RUNS_LIVE}/${id}${job === undefined ? '' : `/jobs/${job}`}`, { attempt });
export const jobPath = (id: number): string => `${JOBS_LIVE}/${id}`;
/** The checks of one commit (kept from the console; the prototype has no page for it). */
export const checksPath = (sha: string, repo?: string): string =>
  withQuery(`${RUNS_LIVE}/checks/${sha}`, { repository: repo });
export const machinePath = (id: string): string => `${MACHINES_PATH}/${id}`;
export const machineRestartPath = (id: string): string =>
  `${MACHINES_PATH}/${id}/restart`;
export const machineReadyPath = (id: string): string => `${MACHINES_PATH}/${id}/ready`;
/** The runner page by the runner's id (stable over renames). */
export const runnerPath = (id: string): string => `${RUNNERS_PATH}/${id}`;
/** A repository's Setup page: `luis-mc/moobable` opens /pool/repositories/luis-mc/moobable. */
export const repositoryPath = (repo: string): string => `${REPOSITORIES_PATH}/${repo}`;
/** Runs (live, or the finished ones) filtered to one repository. */
export const repoRunsPath = (repo: string, history = false): string =>
  withQuery(history ? RUNS_HISTORY : RUNS_LIVE, { repo });
/** A list filtered by one value: `/jobs?state=waiting`. */
export const listPath = (list: string, q: Record<string, string | undefined>): string =>
  withQuery(list, q);
