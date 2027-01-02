// CRSP724 WP0: the adapter's hook half. The prototype read `liveRuns(t)`, `finishedRuns(t)`, `runAt(id, t)` and friends
// from demo records; these hooks give the same shapes from the controller's data, over the console's own hooks
// (`useRunList`, `useJobList`, `useRun`, `useJobDetail`) so live events, refresh dedupe, deadlines and CSRF stay as they
// are. Every hook returns a `Loaded<T>`: a page wraps it once (`Loading`, `Failed`, `Empty`) and its JSX stays as the
// prototype's. `now` is seconds since 1970 from the shared clock.
import { runKey, seeJobs } from '../../../../api/cache';
import { useNow } from '@snap/ui';
import { useMemo } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad, type Loaded } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import {
  useJobDetail,
  useJobList,
  useResolvedFilter,
  useRunList,
  useTick,
  type JobsQuery,
  type RunsQuery,
} from '../../../jobs/api';
import { jobItemOf, jobViewOf, runViewOfItem, runViewOfSummary } from './map';
import type { JobItem, JobView, ListFilter, ListPage, RunView } from './types';

export const useNowSeconds = (): number => useNow() / 1000;

/** Transforms the data of a loaded value; loading and failed pass through. */
export function mapLoaded<A, B>(l: Loaded<A>, f: (a: A) => B): Loaded<B> {
  if (l.state === 'loading') return l;
  if (l.state === 'ready') return { ...l, data: f(l.data) };
  return l.data === undefined
    ? { state: 'failed', error: l.error }
    : {
        state: 'failed',
        error: l.error,
        data: f(l.data),
        ...(l.loadedAt === undefined ? {} : { loadedAt: l.loadedAt }),
      };
}

/** Two loaded values as one: loading while either loads, failed when either failed. */
export function bothLoaded<A, B, C>(
  a: Loaded<A>,
  b: Loaded<B>,
  f: (a: A, b: B) => C,
): Loaded<C> {
  if (a.state === 'failed') return { state: 'failed', error: a.error };
  if (b.state === 'failed') return { state: 'failed', error: b.error };
  if (a.state === 'loading' || b.state === 'loading') return { state: 'loading' };
  return {
    state: 'ready',
    data: f(a.data, b.data),
    loadedAt: Math.min(a.loadedAt, b.loadedAt),
  };
}

/** The list filter as the query of the API (repository by id, the machine by id, the window as ISO times). */
function useQueries(filter: ListFilter) {
  const resolved = useResolvedFilter({
    ...(filter.repo ? { repository: filter.repo } : {}),
    ...(filter.machine ? { machine: filter.machine } : {}),
    ...(filter.runner ? { runner: filter.runner } : {}),
    ...(filter.branch ? { branch: filter.branch } : {}),
  });
  const window = {
    ...(filter.from !== undefined
      ? { from: new Date(filter.from * 1000).toISOString() }
      : {}),
    ...(filter.to !== undefined ? { to: new Date(filter.to * 1000).toISOString() } : {}),
  };
  return { resolved, window };
}

/** Page size of the live runs and jobs lists: the API's JobsLimit maximum (openapi.yaml), never above it. */
export const LIVE_LIMIT = 100;

const page = <T>(rows: readonly T[], total: number): ListPage<T> => ({
  rows,
  total,
  more: total > rows.length,
});

/** Runs that wait or run, newest start first. */
export function useLiveRuns(filter: ListFilter = {}): Loaded<ListPage<RunView>> {
  const now = useNowSeconds();
  const { resolved } = useQueries(filter);
  const base: RunsQuery = {
    ...(resolved.query.repository_id !== undefined
      ? { repository_id: resolved.query.repository_id }
      : {}),
    ...(filter.branch ? { branch: filter.branch } : {}),
    limit: LIVE_LIMIT,
  };
  const off = !resolved.ready;
  const queued = useRunList({ ...base, state: 'queued' }, true, off);
  const running = useRunList({ ...base, state: 'running' }, true, off);
  const both = bothLoaded(queued.result, running.result, (q, r) => [
    ...r.items,
    ...q.items,
  ]);
  return useMemo(
    () =>
      mapLoaded(both, (items) => {
        const rows = items
          .map((r) => runViewOfSummary(r, now))
          .filter((r) => !filter.result || r.state === filter.result)
          .sort((a, b) => b.startAt - a.startAt);
        return page(rows, rows.length);
      }),
    [both, Math.floor(now / 5)],
  );
}

/** Runs that ended, newest end first. */
export function useFinishedRuns(
  filter: ListFilter = {},
  limit = 100,
): Loaded<ListPage<RunView>> {
  const now = useNowSeconds();
  const { resolved, window } = useQueries(filter);
  const query: RunsQuery = {
    state: 'done',
    limit,
    ...(resolved.query.repository_id !== undefined
      ? { repository_id: resolved.query.repository_id }
      : {}),
    ...(filter.branch ? { branch: filter.branch } : {}),
    ...(filter.result
      ? { result: filter.result as NonNullable<RunsQuery['result']> }
      : {}),
    ...window,
  };
  const { result } = useRunList(query, false, !resolved.ready);
  return useMemo(
    () =>
      mapLoaded(result, (p: Schemas['RunPage']) =>
        page(
          p.items.map((r) => runViewOfSummary(r, now)),
          p.total ?? p.items.length,
        ),
      ),
    [result],
  );
}

function jobQuery(
  filter: ListFilter,
  base: JobsQuery,
  window: Record<string, string>,
): JobsQuery {
  return {
    ...base,
    ...(filter.result
      ? { result: filter.result as NonNullable<JobsQuery['result']> }
      : {}),
    ...(filter.q ? { q: filter.q } : {}),
    ...window,
  };
}

/** Jobs that wait or run (queued first by the controller's order). */
export function useLiveJobs(filter: ListFilter = {}): Loaded<ListPage<JobItem>> {
  const now = useNowSeconds();
  const { resolved, window } = useQueries(filter);
  const off = !resolved.ready;
  const queued = useJobList(
    jobQuery(filter, { ...resolved.query, state: 'queued', limit: LIVE_LIMIT }, {}),
    true,
    off,
  );
  const running = useJobList(
    jobQuery(filter, { ...resolved.query, state: 'running', limit: LIVE_LIMIT }, {}),
    true,
    off,
  );
  void window;
  const both = bothLoaded(queued.result, running.result, (q, r) => [
    ...r.items,
    ...q.items,
  ]);
  return useMemo(
    () =>
      mapLoaded(both, (items) => {
        // D7: jobs that other runners took (GitHub-hosted or another pool) stay out of the live list; Analytics shows them.
        const rows = items
          .filter((j) => j.runner_origin !== 'other')
          .map((j) => jobItemOf(j, now))
          .filter((j) => j.state === 'waiting' || j.state === 'running');
        return page(rows, rows.length);
      }),
    [both, Math.floor(now / 5)],
  );
}

/** Jobs that ended, newest end first. */
export function useFinishedJobs(
  filter: ListFilter = {},
  limit = 100,
): Loaded<ListPage<JobItem>> {
  const now = useNowSeconds();
  const { resolved, window } = useQueries(filter);
  const { result } = useJobList(
    jobQuery(filter, { ...resolved.query, state: 'done', limit }, window),
    false,
    !resolved.ready,
  );
  return useMemo(
    () =>
      mapLoaded(result, (p: Schemas['JobPage']) =>
        page(
          p.items.map((j) => jobItemOf(j, now)).sort((a, b) => b.at - a.at),
          p.total ?? p.items.length,
        ),
      ),
    [result],
  );
}

/** One run attempt with its jobs. `runId` undefined asks for nothing (a page whose id is not known yet). */
export function useRunView(runId: number | undefined, attempt?: number): Loaded<RunView> {
  const client = useClient();
  const v = useVersion('jobs');
  const tick = useTick();
  const now = useNowSeconds();
  const loaded = useLoad(
    (signal) =>
      runId === undefined
        ? new Promise<Schemas['RunItem']>(() => undefined)
        : unwrap(
            client.GET('/api/v1/runs/{runId}', {
              params: { path: { runId }, query: attempt ? { attempt } : {} },
              signal,
            }),
          ),
    [runId, attempt],
    [v, tick],
    { cache: runId === undefined ? undefined : runKey(runId, attempt) },
  );
  return useMemo(
    () => mapLoaded(loaded.result, (r: Schemas['RunItem']) => runViewOfItem(r, now)),
    [loaded.result, Math.floor(now / 2)],
  );
}

/** One job with its steps, and the run it belongs to (its jobs make the Prev job and Next job steps). */
export function useJobView(jobId: number): {
  job: Loaded<JobView>;
  run: Loaded<RunView>;
} {
  const now = useNowSeconds();
  const detail = useJobDetail(jobId);
  const runId = detail.result.state === 'ready' ? detail.result.data.run_id : undefined;
  const attempt =
    detail.result.state === 'ready' ? detail.result.data.run_attempt : undefined;
  const run = useRunView(runId, attempt);
  const job = useMemo(
    () =>
      mapLoaded(detail.result, (j: Schemas['JobDetail']) => {
        const def = run.state === 'ready' ? run.data.def : jobItemOf(j, now).run;
        return jobViewOf(j, def, now);
      }),
    [detail.result, run, Math.floor(now / 2)],
  );
  return { job, run };
}

/**
 * The runs of a list with their jobs, for a timeline (a list row carries counts, not jobs). CRSP934: three list reads
 * whatever the number of runs (the jobs that wait, run and ended last, each one page), never one read per run. A run
 * whose jobs are not all in those pages (it has more jobs than the summary found, an old run that still runs) is read
 * by its own id, so a timeline is complete; that read is the exception, at most `MAX_TIMELINE_RUNS` runs.
 */
export const MAX_TIMELINE_RUNS = 12;

export function useRunsWithJobs(runs: readonly RunView[]): Loaded<RunView[]> {
  const client = useClient();
  const v = useVersion('jobs');
  const tick = useTick();
  const now = useNowSeconds();
  const wanted = runs.slice(0, MAX_TIMELINE_RUNS);
  const key = wanted.map((r) => `${r.def.id}:${r.jobTotal ?? ''}`).join(',');
  const loaded = useLoad(
    async (signal) => {
      const page = (state: 'queued' | 'running' | 'done') =>
        unwrap(
          client.GET('/api/v1/jobs', {
            params: { query: { state, limit: LIVE_LIMIT } },
            signal,
          }),
        ).then((p) => p.items);
      const lists = await Promise.all([page('queued'), page('running'), page('done')]);
      const byRun = new Map<number, Schemas['Job'][]>();
      seeJobs(lists.flat());
      for (const j of lists.flat()) {
        const own = byRun.get(j.run_id) ?? [];
        if (!own.some((o) => o.id === j.id)) own.push(j);
        byRun.set(j.run_id, own);
      }
      // A run the three pages do not fully show is read by its own id.
      const missing = wanted.filter(
        (r) => (byRun.get(r.def.id)?.length ?? 0) < (r.jobTotal ?? 0),
      );
      const rest = await Promise.all(
        missing.map((r) =>
          unwrap(
            client.GET('/api/v1/jobs', {
              params: { query: { run_id: r.def.id, limit: LIVE_LIMIT } },
              signal,
            }),
          ).then((p) => [r.def.id, p.items] as const),
        ),
      );
      for (const [id, items] of rest) byRun.set(id, items);
      return wanted.map((r) => [r.def.id, byRun.get(r.def.id) ?? []] as const);
    },
    [key],
    [v, tick],
  );
  return useMemo(
    () =>
      mapLoaded(loaded.result, (pairs: (readonly [number, Schemas['Job'][]])[]) => {
        const byRun = new Map(pairs);
        return runs.map((r) => {
          const items = byRun.get(r.def.id);
          if (!items) return r;
          const jobs = items
            .map((j) => jobViewOf(j, r.def, now))
            .sort((a, b) => a.def.queuedAt - b.def.queuedAt);
          return { ...r, jobs, def: { ...r.def, jobs: jobs.map((j) => j.def.id) } };
        });
      }),
    [loaded.result, runs, Math.floor(now / 2)],
  );
}
