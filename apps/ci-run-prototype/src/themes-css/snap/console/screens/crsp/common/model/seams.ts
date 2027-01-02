// CRSP724 WP0: the seams of data the controller does not report yet (CRSP728 builds the APIs in packages/contract and Go).
// Each seam is a typed function that returns `undefined` today; a screen shows nothing for an `undefined` seam (no "not
// yet" text), so a screen needs no change when the API lands: only the body of the seam does. One place per concept.
//
// CRSP728 (branch CRSP728-insight-apis, pull request 889) is READY and joins after this marker. Its names, to wire in the seam bodies
// after the join: SEAM 1 `GET /api/v1/repositories/activity` (getRepositoryActivity, schema RepositoryActivityList); SEAM 2
// `GET /api/v1/runs` with `q`, `workflow` and `actor`; SEAMS 4, 5 and 6 `GET /api/v1/jobs/{jobId}/usage-facts`
// (getJobUsageFacts, schema JobUsageFacts; an absent fact hides its row). Types come from packages/contract/ts/generated/schema.d.ts.
import { useMemo } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad, type Loaded } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { consoleAddress } from '../../../doctor/serverLinks';
import { mapLoaded } from './hooks';
import type { JobState } from './types';

/** What a repository did in the window: the counts of the Repositories lists and the overview (CRSP934 wires it to
 * `GET /api/v1/repositories/activity`, one read of the controller's tables). */
export interface RepoActivity {
  repo: string;
  /** Runs with a job that runs now, and runs that only wait. */
  runsActive: number;
  runsWaiting: number;
  running: number;
  waiting: number;
  finished: number;
  passed: number;
  /** The last results, newest first, at most 10 (the dots of the Repositories history). */
  last: readonly JobState[];
}

const lastState = (r: Schemas['JobResult']): JobState =>
  r === 'success'
    ? 'passed'
    : r === 'failure' || r === 'lost'
      ? 'failed'
      : r === 'timed_out'
        ? 'timed out'
        : r === 'skipped'
          ? 'skipped'
          : 'cancelled';

/** The repository activity, refetched when a job event arrives. The list keeps its last answer while it asks again. */
export function useRepoActivity(): Loaded<readonly RepoActivity[]> {
  const client = useClient();
  const v = useVersion('jobs');
  const { result } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/repositories/activity', { signal })),
    [],
    [v],
  );
  return useMemo(
    () =>
      mapLoaded(result, (p): readonly RepoActivity[] =>
        p.items.map((a) => ({
          repo: a.repository,
          runsActive: a.runs_active,
          runsWaiting: a.runs_waiting,
          running: a.jobs_running,
          waiting: a.jobs_waiting,
          finished: a.jobs_finished,
          passed: Math.max(0, a.jobs_finished - a.jobs_failed),
          last: a.last_runs.map((r) => lastState(r.result)),
        })),
      ),
    [result],
  );
}

/** SEAM 2: the filters the Runs history page offers beyond repository, branch and result. `undefined` = hide the filter. */
export interface RunTextFilters {
  /** The workflows and actors that exist in the window, for the boxes. */
  workflows: readonly string[];
  actors: readonly string[];
}
export const useRunTextFilters = (): RunTextFilters | undefined => undefined;

/** SEAM 3: search over the logs of every job of a run (the run page's "Search all logs"). `undefined` = the box is hidden. */
export interface RunLogHit {
  jobId: number;
  step: number;
  no: number;
  text: string;
}
export const useRunLogSearch = (
  _runId: number,
  _query: string,
): readonly RunLogHit[] | undefined => undefined;

/** SEAM 4: disk written by a job, in megabytes (the job page's usage card). */
export const diskWrittenOf = (_jobId: number): number | undefined => undefined;

/** SEAM 5: the load of the machine when the job started (memory and CPU percent). */
export const loadAtStartOf = (
  _jobId: number,
): { memory: number; cpu: number } | undefined => undefined;

/** SEAM 6: when the runner was prepared for the job: "clean" or what it still held. */
export const runnerPreparedOf = (_jobId: number): string | undefined => undefined;

/** SEAM 7: advice for a machine or a runner (the Recommendations pane). `undefined` = the pane is hidden. */
export interface Recommendation {
  id: string;
  text: string;
  /** What the person can press, when the advice has a fix. */
  action?: { label: string; to: string } | undefined;
}
export function useRecommendations(scope: {
  machine?: string;
  runner?: string;
}): readonly Recommendation[] | undefined {
  const client = useClient();
  const { result } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/insights/recommendations', { signal })),
    [],
  );
  if (result.state !== 'ready') return undefined;
  const id = scope.runner ?? scope.machine;
  const type = scope.runner !== undefined ? 'runner' : 'machine';
  if (id === undefined) return undefined;
  const mine = result.data.items.filter(
    (x) => x.subject.type === type && x.subject.id === id,
  );
  if (mine.length === 0) return undefined;
  return mine.map((x) => ({
    id: x.id,
    text: x.text,
    action: { label: 'Open', to: consoleAddress(x.path) },
  }));
}
