// Re-run and Stop of a run (port P19, web-console run page). The words and the two calls the dialogs share; the
// dialogs pass data only. The calls need the optional App permission `actions: write`: a 409 `needs_permission`
// is an outcome, not an error, so the dialog can show the grant (Q-R2).
import type { ApiClient } from '@crsp/contract';
import { ApiError, unwrap } from '../../api/api';

/** What the dialogs need to know of one job. `id` is the crsp job id. */
export interface RunActionJob {
  id: number;
  name: string;
  state: string;
  /** Seconds the job ran or is expected to run, for the "About ..." line. */
  seconds?: number | undefined;
}

/** What the dialogs need to know of one run. `id` is the GitHub run id. */
export interface RunActionRun {
  id: number;
  attempt: number;
  jobs: readonly RunActionJob[];
}

export type RerunScope = 'failed' | 'all' | 'job';

/** The GitHub permission both actions need, in the name the grant flow uses. */
export const ACTIONS_PERMISSION = ['actions_write'] as const;

export type ActionOutcome =
  { kind: 'done'; attempt: number | undefined } | { kind: 'needs_permission' };

export const failedJobs = (run: RunActionRun) =>
  run.jobs.filter((j) => j.state === 'failed');
export const runningJobs = (run: RunActionRun) =>
  run.jobs.filter((j) => j.state === 'running');

/** The job the "One job" choice starts on: the first failed one, else the first. */
export const firstJob = (run: RunActionRun) => (failedJobs(run)[0] ?? run.jobs[0])?.id;

export function rerunLabel(scope: RerunScope, run: RunActionRun): string {
  if (scope === 'all') return `Re-run all ${run.jobs.length} jobs`;
  if (scope === 'job') return 'Re-run this job';
  const n = failedJobs(run).length;
  return `Re-run ${n} failed ${n === 1 ? 'job' : 'jobs'}`;
}

export function rerunLine(scope: RerunScope): string {
  return scope === 'job'
    ? 'The jobs that need this one run again after it.'
    : 'The jobs that need them run again after it.';
}

/** The part of a sentence that says what is asked again. */
function whatRuns(scope: RerunScope, jobName: string): string {
  return scope === 'job' ? jobName : scope === 'failed' ? 'the failed jobs' : 'all jobs';
}

/** The sentence after a re-run was asked. `attempt` is what GitHub said; else the next number. */
export function rerunDone(
  scope: RerunScope,
  jobName: string,
  run: RunActionRun,
  attempt: number | undefined,
): string {
  return `Attempt ${attempt ?? run.attempt + 1} asked. GitHub queues ${whatRuns(scope, jobName)} within a second. A re-run costs $0 on the pool.`;
}

export const STOP_TITLE = 'Stop the run';
export const FORCE_TITLE = 'Force stop the run';
export const stopDone =
  'Stop asked. Jobs get 30 seconds to clean up. If the run is still going after that, Force stop appears here.';
export const forceDone =
  'Force stop asked. GitHub ends the run without waiting for the jobs to clean up.';
export const stopWords = (force: boolean) =>
  force
    ? 'The jobs end at once and skip their clean-up steps. Use it only when Stop did not end the run.'
    : 'The jobs stop where they are. Finished jobs keep their results; the log up to now stays.';

async function asked<T extends { attempt?: number | undefined }>(
  call: Promise<T>,
): Promise<ActionOutcome> {
  try {
    const r = await call;
    return { kind: 'done', attempt: r.attempt };
  } catch (e) {
    if (e instanceof ApiError && e.code === 'needs_permission')
      return { kind: 'needs_permission' };
    throw e;
  }
}

export function askRerun(
  client: ApiClient,
  run: RunActionRun,
  scope: RerunScope,
  jobId: number | undefined,
  debug: boolean,
): Promise<ActionOutcome> {
  return asked(
    unwrap(
      client.POST('/api/v1/runs/{runId}/rerun', {
        params: { path: { runId: String(run.id) } },
        body: {
          scope,
          debug,
          ...(scope === 'job' && jobId !== undefined ? { job_id: jobId } : {}),
        },
      }),
    ),
  );
}

export function askStop(
  client: ApiClient,
  run: RunActionRun,
  force: boolean,
): Promise<ActionOutcome> {
  const params = { params: { path: { runId: String(run.id) } } };
  return asked(
    unwrap(
      force
        ? client.POST('/api/v1/runs/{runId}/force-cancel', params)
        : client.POST('/api/v1/runs/{runId}/cancel', params),
    ),
  );
}
