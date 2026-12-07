// CRSP732 (WP-A): the list adapter of the CRSP and Pool screens. It keeps the prototype's list shapes (a run row, a job
// row, a repository row, the counts of the overview) and builds them from the controller's lists: `/runs`, `/jobs`,
// `/github/repositories`. Pure mappers first (tested), then the hooks on the console's own `useRunList` / `useJobList`
// (so the event stream, the deadline and the refresh stay as they are). A fact the controller does not give is
// `undefined`: the screen hides it (owner: no "not yet" text, no CPU or memory in a list).
import type { Schemas } from '../../../../api/api';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad, type Loaded } from '../../../../api/hooks';
import { useEffect, useMemo, useState } from 'react';
import { allRepositories } from '../../../repositories/plans';
import { useJobList, useRunList, type JobsQuery, type RunsQuery } from '../../../jobs/api';

type Job = Schemas['Job'];
type RunSummary = Schemas['RunSummary'];
type Repository = Schemas['Repository'];

// ------------------------------------------------------------------------------------------ states

/** The prototype's run states (states.ts keys). */
export type ListRunState = 'waiting' | 'running' | 'failing' | 'passed' | 'failed' | 'cancelled';
/** The prototype's job states a list shows (a job not queued yet has no row). */
export type ListJobState = 'waiting' | 'running' | 'passed' | 'failed' | 'timed out' | 'cancelled' | 'skipped';
export type RepoActivityState = 'active' | 'waiting' | 'idle';

export function runStateOf(r: Pick<RunSummary, 'state' | 'result' | 'jobs_failed' | 'jobs_done' | 'jobs_total'>): ListRunState {
  if (r.state === 'queued') return 'waiting';
  if (r.state === 'running') return r.jobs_failed > 0 ? 'failing' : r.jobs_done === 0 ? 'waiting' : 'running';
  if (r.result === 'success') return 'passed';
  if (r.result === 'cancelled') return 'cancelled';
  return 'failed';
}

export function jobStateOf(j: Pick<Job, 'state' | 'result'>): ListJobState {
  if (j.state === 'queued') return 'waiting';
  if (j.state === 'running') return 'running';
  switch (j.result) {
    case 'success':
      return 'passed';
    case 'timed_out':
      return 'timed out';
    case 'cancelled':
      return 'cancelled';
    case 'skipped':
      return 'skipped';
    default:
      return 'failed';
  }
}

export const isOpenRunState = (s: ListRunState): boolean => s === 'waiting' || s === 'running' || s === 'failing';
export const isLiveJobState = (s: ListJobState): boolean => s === 'waiting' || s === 'running';

// ------------------------------------------------------------------------------------------ rows

const ms = (iso: string | undefined): number | undefined => {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? undefined : t;
};

export const repoShort = (full: string): string => full.replace(/^[^/]+\//, '');

/** A run as a list row. Times in ms; durations in seconds. */
export interface RunRow {
  /** The page id: the row opens /runs/<id>. */
  id: number;
  attempt: number;
  repo: string;
  repoId: number | undefined;
  title: string;
  workflow: string;
  branch: string;
  pr: number | undefined;
  event: string;
  actor: string | undefined;
  sha: string;
  state: ListRunState;
  startAt: number;
  endedAt: number | undefined;
  /** Seconds it ran so far, or took. */
  elapsed: number;
  jobsTotal: number;
  jobsDone: number;
  jobsFailed: number;
}

export function runRow(r: RunSummary, now: number): RunRow {
  const start = ms(r.started_at) ?? ms(r.created_at) ?? now;
  const end = ms(r.completed_at);
  return {
    id: r.id,
    attempt: r.attempt,
    repo: r.repository,
    repoId: r.repository_id,
    title: r.title && r.title.trim() ? r.title : r.workflow,
    workflow: r.workflow,
    branch: r.branch,
    pr: r.pull_request,
    event: r.trigger,
    actor: r.actor,
    sha: r.head_sha.slice(0, 7),
    state: runStateOf(r),
    startAt: start,
    endedAt: end,
    elapsed: Math.max(0, Math.round(((end ?? now) - start) / 1000)),
    jobsTotal: r.jobs_total,
    jobsDone: r.jobs_done,
    jobsFailed: r.jobs_failed,
  };
}

/** How the run was started: `PR #866`, `push to main`. */
export const refOfRow = (r: Pick<RunRow, 'pr' | 'event' | 'branch'>): string =>
  r.pr ? `PR #${r.pr}` : `${r.event === 'push' ? 'push' : r.event} to ${r.branch}`;

/** A job as a list row. */
export interface JobRow {
  /** The page id: the row opens /jobs/<id>. */
  id: number;
  name: string;
  state: ListJobState;
  repo: string;
  runId: number;
  runTitle: string;
  workflow: string | undefined;
  branch: string | undefined;
  /** The machine's id and name; empty when no machine took it. */
  machineId: string;
  machine: string;
  /** The runner's name; empty when no runner took it. */
  runner: string;
  labels: readonly string[];
  queuedAt: number | undefined;
  startAt: number | undefined;
  endedAt: number | undefined;
  /** Seconds it waited (so far). */
  waited: number;
  /** Seconds it ran (so far). */
  ran: number;
  /** Where it stands in the queue, when waiting. */
  position: number | undefined;
  waitText: string | undefined;
  stepNow: string | undefined;
  failedStep: string | undefined;
  /** The step counts, when known. */
  stepsTotal: number | undefined;
}

export function jobRow(j: Job, now: number): JobRow {
  const state = jobStateOf(j);
  const queued = ms(j.queued_at) ?? ms(j.created_at);
  const started = ms(j.started_at);
  const ended = ms(j.completed_at);
  const waited =
    j.github_wait_seconds !== undefined || j.slot_wait_seconds !== undefined
      ? (j.github_wait_seconds ?? 0) + (j.slot_wait_seconds ?? 0)
      : queued !== undefined
        ? Math.max(0, Math.round(((started ?? ended ?? now) - queued) / 1000))
        : 0;
  const ran =
    j.run_seconds ?? (started !== undefined ? Math.max(0, Math.round(((ended ?? now) - started) / 1000)) : 0);
  return {
    id: j.id,
    name: j.job_name,
    state,
    repo: j.repository,
    runId: j.run_id,
    runTitle: j.run_title ?? j.workflow ?? `Run ${j.run_id}`,
    workflow: j.workflow,
    branch: j.branch,
    machineId: j.runner?.machine_id ?? j.machine_id ?? '',
    machine: j.runner?.machine_name ?? '',
    runner: j.runner?.name ?? j.runner_name ?? '',
    labels: j.labels,
    queuedAt: queued,
    startAt: started,
    endedAt: ended,
    waited,
    ran,
    position: j.queue_position,
    waitText: j.wait_text,
    stepNow: j.step_current ? `${j.step_current.number} of ${j.steps_total ?? '?'}, ${j.step_current.name}` : undefined,
    failedStep: j.failed_step ? `${j.failed_step.number} of ${j.steps_total ?? '?'}, ${j.failed_step.name}` : undefined,
    stepsTotal: j.steps_total,
  };
}

// ------------------------------------------------------------------------------------------ repositories

/** One repository row of Repositories live / history. `undefined` counts mean the controller does not say. */
export interface RepoRow {
  repo: string;
  name: string;
  /** Runs waiting or running now. */
  active: number;
  /** Jobs waiting for a runner now. */
  queued: number;
  /** Jobs running now. */
  running: number;
  /** The last finished runs, newest first (at most 10). */
  last: readonly RunRow[];
  state: RepoActivityState;
}

/** Repositories with their live counts and last runs. v1 aggregates one page of runs; CRSP728's repository activity
 * replaces it (the contract type is not on this base, so `activityFromApi` is a seam that returns undefined). */
export function repoRows(
  repos: readonly Pick<Repository, 'full_name'>[],
  live: readonly RunRow[],
  liveJobs: readonly JobRow[],
  finished: readonly RunRow[],
): RepoRow[] {
  const names = new Set(repos.map((r) => r.full_name));
  for (const r of [...live, ...finished]) names.add(r.repo);
  return [...names]
    .map((repo): RepoRow => {
      const active = live.filter((r) => r.repo === repo).length;
      const jobs = liveJobs.filter((j) => j.repo === repo);
      const queued = jobs.filter((j) => j.state === 'waiting').length;
      const running = jobs.filter((j) => j.state === 'running').length;
      return {
        repo,
        name: repoShort(repo),
        active,
        queued,
        running,
        last: finished.filter((r) => r.repo === repo).slice(0, 10),
        state: active ? (queued && !running ? 'waiting' : 'active') : 'idle',
      };
    })
    .sort((a, b) => b.active - a.active || b.queued - a.queued || a.name.localeCompare(b.name));
}

export const passRate = (runs: readonly Pick<RunRow, 'state'>[]): number =>
  Math.round((runs.filter((r) => r.state === 'passed').length / Math.max(1, runs.length)) * 100);

// ------------------------------------------------------------------------------------------ filters

/** What the lists filter by (the address's `?repo=&machine=&runner=&result=&state=&q=`). */
export interface ListFilter {
  repo?: string;
  machine?: string;
  runner?: string;
  result?: string;
  state?: string;
  q?: string;
}

const API_RESULT: Record<string, Schemas['JobResult']> = {
  passed: 'success',
  failed: 'failure',
  'timed out': 'timed_out',
  cancelled: 'cancelled',
};

/** The jobs query of a filter. `ready` is false until a named repository is found; `unknown` when it is not on the list. */
export function useListQuery(
  filter: ListFilter,
  repos: readonly Repository[] | undefined,
): { query: JobsQuery; ready: boolean; unknown: boolean } {
  return useMemo(() => {
    const query: JobsQuery = {};
    if (filter.machine) query.machine_id = filter.machine;
    if (filter.runner) query.runner = filter.runner.includes('/') ? (filter.runner.split('/')[1] ?? filter.runner) : filter.runner;
    const result = filter.result ? API_RESULT[filter.result] : undefined;
    if (result) query.result = result;
    if (filter.q?.trim()) query.q = filter.q.trim();
    let ready = true;
    let unknown = false;
    if (filter.repo) {
      if (repos === undefined) ready = false;
      else {
        const found = repos.find((r) => r.full_name === filter.repo);
        if (found) query.repository_id = found.id;
        else unknown = true;
      }
    }
    return { query, ready, unknown };
  }, [filter, repos]);
}

/** The repositories the console knows, for the Repository filter and the ids behind it. */
export function useRepositoryList(): Loaded<Schemas['Repository'][]> {
  const client = useClient();
  return useLoad(() => allRepositories(client, {}).then((p) => p.items), []).result;
}

// ------------------------------------------------------------------------------------------ hooks

export interface ListHook<T> {
  rows: readonly T[];
  state: 'loading' | 'ready' | 'failed';
  error: string | undefined;
  total: number | undefined;
  reload: () => void;
  /** More rows after these (history lists); undefined when this is the end. */
  more: (() => void) | undefined;
  busy: boolean;
}

const LIVE_LIMIT = 100;
export const HISTORY_STEP = 50;

function useNowMs(): number {
  // The lists redraw on every reload; the clock of an open row is the shared ClockProvider (ui), read by the pages.
  return Date.now();
}

/** Runs that wait or run now, newest start first. Two reads (queued, running) because the API takes one state. */
export function useLiveRuns(filter: ListFilter, repos: readonly Repository[] | undefined): ListHook<RunRow> {
  const q = useListQuery(filter, repos);
  const base: RunsQuery = { limit: LIVE_LIMIT, ...(q.query.repository_id ? { repository_id: q.query.repository_id } : {}) };
  const off = !q.ready || q.unknown;
  const queued = useRunList({ ...base, state: 'queued' }, true, off);
  const running = useRunList({ ...base, state: 'running' }, true, off);
  const now = useNowMs();
  const both = [queued.result, running.result];
  const failed = both.find((r) => r.state === 'failed');
  const ready = both.every((r) => r.state === 'ready');
  const rows = useMemo(
    () =>
      q.unknown || !ready
        ? []
        : [...(queued.result.state === 'ready' ? queued.result.data.items : []), ...(running.result.state === 'ready' ? running.result.data.items : [])]
            .map((r) => runRow(r, now))
            .sort((a, b) => b.startAt - a.startAt),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queued.result, running.result, q.unknown, ready],
  );
  return {
    rows,
    state: failed ? 'failed' : ready || q.unknown ? 'ready' : 'loading',
    error: failed && failed.state === 'failed' ? failed.error.message : undefined,
    total: rows.length,
    reload: () => {
      queued.reload();
      running.reload();
    },
    more: undefined,
    busy: false,
  };
}

/** Pages a cursor list: the first page from `first`, the rest by "Show more". A new filter starts again. */
function usePaged<TItem, TPage extends { items: TItem[]; next_cursor?: string; total?: number }>(
  key: string,
  first: Loaded<TPage>,
  fetchMore: (cursor: string) => Promise<TPage>,
): { items: TItem[]; cursor: string | undefined; more: (() => void) | undefined; busy: boolean; error: string | undefined } {
  const [extra, setExtra] = useState<{ key: string; items: TItem[]; cursor: string | undefined }>({ key, items: [], cursor: undefined });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  useEffect(() => {
    setExtra({ key, items: [], cursor: undefined });
    setError(undefined);
  }, [key]);
  const mine = extra.key === key ? extra : { key, items: [] as TItem[], cursor: undefined };
  const head = first.state === 'ready' ? first.data : undefined;
  const cursor = mine.items.length ? mine.cursor : head?.next_cursor;
  const more = cursor
    ? () => {
        setBusy(true);
        setError(undefined);
        fetchMore(cursor)
          .then((page) => setExtra({ key, items: [...mine.items, ...page.items], cursor: page.next_cursor }))
          .catch((e: unknown) => setError(e instanceof Error ? e.message : 'The next rows could not be read.'))
          .finally(() => setBusy(false));
      }
    : undefined;
  return { items: [...(head?.items ?? []), ...mine.items], cursor, more, busy, error };
}

/** Finished runs, newest first, filtered; "Show more" pages over the cursor. */
export function useFinishedRuns(filter: ListFilter, repos: readonly Repository[] | undefined): ListHook<RunRow> {
  const client = useClient();
  const q = useListQuery(filter, repos);
  const off = !q.ready || q.unknown;
  const query: RunsQuery = {
    state: 'done',
    limit: HISTORY_STEP,
    ...(q.query.repository_id ? { repository_id: q.query.repository_id } : {}),
    ...(q.query.result ? { result: q.query.result } : {}),
  };
  const key = JSON.stringify(query);
  const first = useRunList(query, false, off);
  const paged = usePaged<RunSummary, Schemas['RunPage']>(key, first.result, (cursor) =>
    unwrap(client.GET('/api/v1/runs', { params: { query: { ...query, cursor } } })),
  );
  const now = useNowMs();
  const rows = useMemo(
    () => (q.unknown ? [] : paged.items.map((r) => runRow(r, now))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paged.items, q.unknown],
  );
  const res = first.result;
  return {
    rows,
    state: res.state === 'failed' ? 'failed' : res.state === 'ready' || q.unknown ? 'ready' : 'loading',
    error: res.state === 'failed' ? res.error.message : paged.error,
    total: q.unknown ? 0 : res.state === 'ready' ? res.data.total : undefined,
    reload: first.reload,
    more: paged.more,
    busy: paged.busy,
  };
}

/** Jobs that wait or run now, running first. */
export function useLiveJobs(filter: ListFilter, repos: readonly Repository[] | undefined): ListHook<JobRow> {
  const q = useListQuery(filter, repos);
  const off = !q.ready || q.unknown;
  const base: JobsQuery = { ...q.query, limit: LIVE_LIMIT };
  const wantRunning = filter.state !== 'waiting';
  const wantQueued = filter.state !== 'running';
  const queued = useJobList({ ...base, state: 'queued' }, true, off || !wantQueued);
  const running = useJobList({ ...base, state: 'running' }, true, off || !wantRunning);
  const now = useNowMs();
  const parts = [wantQueued ? queued.result : undefined, wantRunning ? running.result : undefined].filter(
    (r): r is Loaded<Schemas['JobPage']> => r !== undefined,
  );
  const failed = parts.find((r) => r.state === 'failed');
  const ready = parts.every((r) => r.state === 'ready');
  const rows = useMemo(
    () =>
      q.unknown || !ready
        ? []
        : parts
            .flatMap((r) => (r.state === 'ready' ? r.data.items : []))
            .map((j) => jobRow(j, now))
            .sort((a, b) => Number(b.state === 'running') - Number(a.state === 'running') || b.waited - a.waited),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queued.result, running.result, q.unknown, ready, wantQueued, wantRunning],
  );
  return {
    rows,
    state: failed ? 'failed' : ready || q.unknown ? 'ready' : 'loading',
    error: failed && failed.state === 'failed' ? failed.error.message : undefined,
    total: rows.length,
    reload: () => {
      queued.reload();
      running.reload();
    },
    more: undefined,
    busy: false,
  };
}

/** The query of the finished jobs of a filter (also the History CSV export's query). */
export function finishedJobsQuery(query: JobsQuery): JobsQuery {
  return { ...query, state: 'done', limit: HISTORY_STEP };
}

/** Finished jobs, newest first, filtered; "Show more" pages over the cursor. */
export function useFinishedJobs(
  filter: ListFilter,
  repos: readonly Repository[] | undefined,
): ListHook<JobRow> & { query: JobsQuery } {
  const client = useClient();
  const q = useListQuery(filter, repos);
  const off = !q.ready || q.unknown;
  const query = finishedJobsQuery(q.query);
  const key = JSON.stringify(query);
  const first = useJobList(query, false, off);
  const paged = usePaged<Job, Schemas['JobPage']>(key, first.result, (cursor) =>
    unwrap(client.GET('/api/v1/jobs', { params: { query: { ...query, cursor } } })),
  );
  const now = useNowMs();
  const rows = useMemo(
    () => (q.unknown ? [] : paged.items.map((j) => jobRow(j, now))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paged.items, q.unknown],
  );
  const res = first.result;
  return {
    rows,
    query,
    state: res.state === 'failed' ? 'failed' : res.state === 'ready' || q.unknown ? 'ready' : 'loading',
    error: res.state === 'failed' ? res.error.message : paged.error,
    total: q.unknown ? 0 : res.state === 'ready' ? res.data.total : undefined,
    reload: first.reload,
    more: paged.more,
    busy: paged.busy,
  };
}

/** The jobs of the runs on a timeline: one read of `/jobs?run_id=` per run (the runs of a picker, at most a few). */
export function useRunsJobs(runIds: readonly number[]): { jobs: ReadonlyMap<number, readonly JobRow[]>; state: 'loading' | 'ready' | 'failed' } {
  const client = useClient();
  const key = runIds.join(',');
  const loaded = useLoad(
    (signal) =>
      Promise.all(
        runIds.map(async (id) => {
          const page = await unwrap(client.GET('/api/v1/jobs', { params: { query: { run_id: id, limit: 100 } }, signal }));
          return [id, page.items] as const;
        }),
      ),
    [key],
    [],
  );
  const now = useNowMs();
  const jobs = useMemo(
    () => new Map((loaded.result.state === 'ready' ? loaded.result.data : []).map(([id, items]) => [id, items.map((j) => jobRow(j, now))] as const)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded.result],
  );
  return { jobs, state: loaded.result.state === 'failed' ? 'failed' : loaded.result.state === 'ready' ? 'ready' : 'loading' };
}

/** CRSP728: the controller's repository activity (live counts and last runs per repository). Not in this contract yet:
 * the screens use `repoRows` over the lists, and read this seam first so the API replaces it without a page change. */
export function activityFromApi(): undefined {
  return undefined;
}

/** CRSP729/730: runs filters `q`, workflow and actor. Not in this contract yet; the Runs filter bar hides them. */
export const RUNS_TEXT_FILTERS: undefined = undefined;
