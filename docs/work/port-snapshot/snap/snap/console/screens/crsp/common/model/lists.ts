// CRSP732 (WP-A): what the list screens add to WP0's list hooks (`hooks.ts`): the repository rows (counts and last
// results per repository), the one filter-to-list mapping and the choices of the filter boxes. The run, job and page
// hooks are WP0's; this file never reads the controller's lists a second way.
//
// Repository activity: v1 aggregates the loaded pages (live runs, live jobs, one page of finished runs). When CRSP728's
// repository activity API lands, `useRepoActivity()` (seams.ts) returns it and the rows come from it; a screen needs no change.
import { useMemo } from 'react';
import {
  bothLoaded,
  mapLoaded,
  useFinishedRuns,
  useLiveJobs,
  useLiveRuns,
} from './hooks';
import { useRepoActivity } from './seams';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad, type Loaded } from '../../../../api/hooks';
import { useMachines } from '../../../../api/machines';
import { useResolvedFilter, type JobsQuery } from '../../../jobs/api';
import { allRepositories } from '../../../repositories/plans';
import { repoShort, runnerShort } from '../format';
import type { JobItem, ListFilter, RunState, RunView } from './types';
import type { RepoActivity } from './seams';
import type { RepoState } from '../states';

/** One repository row of Repositories live and history. */
export interface RepoRow {
  repo: string;
  name: string;
  /** Runs that wait or run now. */
  active: number;
  /** Jobs that wait for a runner now. */
  queued: number;
  /** Jobs that run now. */
  running: number;
  /** The results of the last finished runs, newest first (at most 10). */
  last: readonly RunState[];
  /** Mean seconds of the runs in `last`; undefined when the controller does not say. */
  avgSecs: number | undefined;
  /** Seconds since 1970 when the newest finished run ended; undefined when none or unknown. */
  lastEndedAt: number | undefined;
  state: RepoState;
}

const LAST = 10;

const stateOf = (active: number, queued: number, running: number): RepoState =>
  active ? (queued && !running ? 'waiting' : 'active') : 'idle';

const SORT = (a: RepoRow, b: RepoRow): number =>
  b.active - a.active || b.queued - a.queued || a.name.localeCompare(b.name);

/** Rows from the loaded lists: every repository the console knows, plus any repository a loaded run names. */
export function repoRowsFromLists(
  repos: readonly string[],
  live: readonly RunView[],
  liveJobs: readonly JobItem[],
  finished: readonly RunView[],
): RepoRow[] {
  const names = new Set<string>(repos);
  for (const r of [...live, ...finished]) names.add(r.def.repo);
  return [...names]
    .map((repo): RepoRow => {
      const active = live.filter((r) => r.def.repo === repo).length;
      const jobs = liveJobs.filter((j) => j.run.repo === repo);
      const queued = jobs.filter((j) => j.state === 'waiting').length;
      const running = jobs.filter((j) => j.state === 'running').length;
      const last = finished.filter((r) => r.def.repo === repo).slice(0, LAST);
      return {
        repo,
        name: repoShort(repo),
        active,
        queued,
        running,
        last: last.map((r) => r.state),
        avgSecs: last.length
          ? last.reduce((n, r) => n + r.elapsed, 0) / last.length
          : undefined,
        lastEndedAt: last[0]?.endedAt,
        state: stateOf(active, queued, running),
      };
    })
    .sort(SORT);
}

/** Rows from the controller's repository activity (CRSP728), when it is there. */
export function repoRowsFromActivity(
  repos: readonly string[],
  activity: readonly RepoActivity[],
): RepoRow[] {
  const by = new Map(activity.map((a) => [a.repo, a]));
  return [...new Set([...repos, ...activity.map((a) => a.repo)])]
    .map((repo): RepoRow => {
      const a = by.get(repo);
      const active = a ? a.running + a.waiting : 0;
      return {
        repo,
        name: repoShort(repo),
        active,
        queued: a?.waiting ?? 0,
        running: a?.running ?? 0,
        last: (a?.last ?? []).map((s): RunState =>
          s === 'timed out'
            ? 'failed'
            : s === 'passed' || s === 'failed' || s === 'cancelled'
              ? s
              : 'cancelled',
        ),
        avgSecs: undefined,
        lastEndedAt: undefined,
        state: stateOf(active, a?.waiting ?? 0, a?.running ?? 0),
      };
    })
    .sort(SORT);
}

/** The share of the runs that passed, in percent. */
export const passRate = (results: readonly RunState[]): number =>
  Math.round(
    (results.filter((r) => r === 'passed').length / Math.max(1, results.length)) * 100,
  );

export const plural = (n: number, one: string, many: string): string =>
  `${n} ${n === 1 ? one : many}`;

// ------------------------------------------------------------------------------------------ the filters of a list

/** The address values of a list (`?repo=&machine=&runner=&result=&state=&q=`) as WP0's list filter. */
export function listFilterOf(
  f: Readonly<Record<string, string>>,
  extra: ListFilter = {},
): ListFilter {
  return {
    ...(f.repo ? { repo: f.repo } : {}),
    ...(f.machine ? { machine: f.machine } : {}),
    ...(f.runner ? { runner: f.runner } : {}),
    ...(f.result ? { result: apiResult(f.result) } : {}),
    ...(f.q ? { q: f.q } : {}),
    ...extra,
  };
}

/** The result words of the filter chips as the API's result values. */
export function apiResult(word: string): string {
  switch (word) {
    case 'passed':
      return 'success';
    case 'failed':
      return 'failure';
    case 'timed out':
      return 'timed_out';
    default:
      return word;
  }
}

export interface Choice {
  value: string;
  label: string;
}

/** The repositories the console knows (full names). */
export function useRepoNames(): Loaded<string[]> {
  const client = useClient();
  return useLoad(
    (signal) =>
      allRepositories(client, {}, signal).then((p) => p.items.map((r) => r.full_name)),
    [],
  ).result;
}

/** The machine and runner boxes of the filter bar: machines by id, runners by name (`docker-3 on Linux server`). */
export function useWhereChoices(): {
  machines: readonly Choice[];
  runners: readonly (Choice & { machine: string })[];
} {
  const client = useClient();
  const machines = useMachines().result;
  const runners = useLoad(
    (signal) => unwrap(client.GET('/api/v1/runners', { signal })),
    [],
  ).result;
  return useMemo(() => {
    const ms: Schemas['Machine'][] =
      machines.state === 'ready' ? machines.data.items : [];
    const rs: Schemas['Runner'][] = runners.state === 'ready' ? runners.data.items : [];
    return {
      machines: ms.map((m) => ({ value: m.id, label: m.name ?? m.id })),
      runners: rs.map((r) => ({
        value: r.name,
        label: `${runnerShort(r.name, r.machine_name)} on ${r.machine_name}`,
        machine: r.machine_id,
      })),
    };
  }, [machines, runners]);
}

/**
 * The rows of both Repositories screens, from one read: the controller's repository activity when it has it (CRSP728),
 * else the live runs and jobs and one page of finished runs.
 */
export function useRepoRows(): Loaded<RepoRow[]> {
  const names = useRepoNames();
  const live = useLiveRuns();
  const jobs = useLiveJobs();
  const finished = useFinishedRuns({}, 100);
  const activity = useRepoActivity();
  const lists = bothLoaded(
    bothLoaded(live, jobs, (r, j) => ({ r, j })),
    finished,
    (a, f) => ({ ...a, f }),
  );
  return useMemo(() => {
    const withNames = bothLoaded(names, lists, (n, l) => ({ n, l }));
    return mapLoaded(withNames, ({ n, l }) =>
      activity
        ? repoRowsFromActivity(n, activity)
        : repoRowsFromLists(n, l.r.rows, l.j.rows, l.f.rows),
    );
  }, [names, lists, activity]);
}

/** The query of the finished jobs a filter matches, for the CSV export (it reads every page of it). */
export function useJobsExportQuery(
  f: Readonly<Record<string, string>>,
  from: number,
): { query: JobsQuery; ready: boolean } {
  const resolved = useResolvedFilter({
    ...(f.repo ? { repository: f.repo } : {}),
    ...(f.machine ? { machine: f.machine } : {}),
    ...(f.runner ? { runner: f.runner } : {}),
  });
  return {
    ready: resolved.ready,
    query: {
      ...resolved.query,
      state: 'done',
      from: new Date(from * 1000).toISOString(),
      ...(f.result
        ? { result: apiResult(f.result) as NonNullable<JobsQuery['result']> }
        : {}),
      ...(f.q ? { q: f.q } : {}),
    },
  };
}
