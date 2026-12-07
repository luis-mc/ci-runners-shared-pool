// Now page (LOOK164, P12): the data. `buildNow` is a pure function of the live overview, the jobs that finished in
// the last 15 minutes and the clock, so the page and its tests read the same numbers. `useNowData` reads them.
import type { FreshnessSource, JobRowData, JobState, RunBlockData } from '@crsp/ui';
import { useVersion, useLiveSelect } from '../../live/LiveProvider';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad, type Loaded } from '../../api/hooks';
import { useOverview } from '../pool/livePool';
import { waitWords } from '../jobs/words';
import {
  FINISHED_WINDOW_MS,
  RUNNER_TOLD_MS,
  SHOWN_FINISHED_RUNS,
  SHOWN_LAST_RUNS,
  jobPath,
  queueWords,
  runMeta,
  runPath,
  stepWords,
  timeWords,
} from './nowWords';

type Job = Schemas['Job'];
type Machine = Schemas['Machine'];

const pad = (n: number): string => String(n).padStart(2, '0');
export const clockWords = (ms: number): string => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

/** Q-N12: a skipped job is hidden; an upcoming job is never seen by the controller. */
export function jobState(j: Job): JobState | undefined {
  if (j.state === 'queued') return 'waiting';
  if (j.state === 'running') return 'running';
  switch (j.result) {
    case 'success':
      return 'passed';
    case 'cancelled':
      return 'cancelled';
    case 'skipped':
      return undefined;
    default:
      return 'failed';
  }
}

export interface NowRun extends RunBlockData {
  key: string;
  /** When the run ended (ms), for a finished run. */
  endedAt: number | undefined;
}

const runKey = (j: Job): string => `${j.repository}#${j.run_id}#${j.run_attempt}`;

function runState(states: readonly JobState[]): JobState {
  if (states.includes('running')) return 'running';
  if (states.includes('waiting')) return 'waiting';
  if (states.includes('failed')) return 'failed';
  if (states.every((s) => s === 'cancelled')) return 'cancelled';
  return 'passed';
}

const machineName = (
  machines: readonly Machine[],
  id: string | undefined,
): string | undefined => machines.find((m) => m.id === id)?.name ?? id;

export function jobRow(
  j: Job,
  state: JobState,
  ctx: { machines: readonly Machine[]; inLine: number; readAt: number; now: number },
): JobRowData {
  const machine = j.runner?.machine_name ?? machineName(ctx.machines, j.machine_id);
  const runner = j.runner?.name ?? j.runner_name;
  const where =
    state === 'waiting'
      ? machine
        ? `for ${machine}`
        : ''
      : runner && machine
        ? `${runner} on ${machine}`
        : (machine ?? '');
  return {
    state,
    name: j.job_name,
    to: jobPath(j.id),
    line: state === 'waiting' ? waitWords(j) : stepWords(j),
    ...(state === 'waiting'
      ? { queue: queueWords(j, ctx.inLine, machine, ctx.readAt) }
      : {}),
    where,
    time: timeWords(j, ctx.now),
  };
}

export interface NowData {
  running: number;
  waiting: number;
  failed: readonly Job[];
  /** Runs with a running or waiting job, in the order of the queue. */
  open: readonly NowRun[];
  /** Runs that finished in the window, newest first. */
  done: readonly NowRun[];
  shownDone: readonly NowRun[];
  /** The latest finished runs, for the idle state. */
  recent: readonly NowRun[];
  /** The waiting jobs, counted by machine name. */
  waitingByMachine: readonly [string, number][];
  slotsAll: number;
  slotsFree: number;
  takers: readonly Machine[];
  offline: readonly Machine[];
  draining: readonly Machine[];
  idle: boolean;
  lastChange: { at: string; by: FreshnessSource } | undefined;
}

const endMs = (j: Job): number => (j.completed_at ? Date.parse(j.completed_at) : 0);

export function buildNow(
  overview: Schemas['Overview'],
  finished: readonly Job[],
  now: number,
  readAt: number,
  lastEventAt: number | undefined,
): NowData {
  const machines = overview.machines;
  // Owner decision D7: Now lists only jobs crsp can run; a job another runner runs is on Analytics > Run elsewhere.
  const queued = (overview.queued ?? [])
    .filter((j) => j.runner_origin !== 'other')
    .sort((a, b) => (a.queue_position ?? 1e9) - (b.queue_position ?? 1e9));
  const recentDone = finished.filter((j) => now - endMs(j) < FINISHED_WINDOW_MS);
  const groups = new Map<string, { jobs: { j: Job; s: JobState }[] }>();
  const add = (j: Job) => {
    const s = jobState(j);
    if (!s) return;
    const g = groups.get(runKey(j)) ?? { jobs: [] };
    g.jobs.push({ j, s });
    groups.set(runKey(j), g);
  };
  [...overview.running, ...queued].forEach(add);
  const openKeys = new Set(groups.keys());
  recentDone.forEach(add);
  const row = (j: Job, s: JobState) =>
    jobRow(j, s, { machines, inLine: queued.length, readAt, now });
  const toRun = ([key, g]: [string, { jobs: { j: Job; s: JobState }[] }]): NowRun => {
    const first = g.jobs[0]!.j;
    const ended = g.jobs.every((x) => x.s !== 'running' && x.s !== 'waiting')
      ? Math.max(...g.jobs.map((x) => endMs(x.j)))
      : undefined;
    return {
      key,
      state: runState(g.jobs.map((x) => x.s)),
      title: first.run_title ?? first.workflow ?? `Run ${first.run_id}`,
      to: runPath(first.run_id),
      meta: runMeta(first),
      jobs: g.jobs.map((x) => row(x.j, x.s)),
      endedAt: ended,
    };
  };
  const all = [...groups.entries()].map(toRun);
  const open = all.filter((r) => openKeys.has(r.key));
  const done = all
    .filter((r) => !openKeys.has(r.key))
    .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0));
  const failed = recentDone.filter((j) => jobState(j) === 'failed');
  const counts = new Map<string, number>();
  for (const j of queued) {
    const n = j.runner?.machine_name ?? machineName(machines, j.machine_id);
    if (n) counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  const takers = machines.filter(
    (m) => m.online && m.taking?.taking_jobs !== false && m.state === 'active',
  );
  const slotsAll = takers.reduce((n, m) => n + m.settings.job_slots, 0);
  const slotsBusy = takers.reduce((n, m) => n + m.slots_used, 0);
  const waiting = overview.queued_count;
  const lastEnd = Math.max(0, ...finished.map(endMs));
  const lastAt = Math.max(lastEventAt ?? 0, lastEnd);
  return {
    running: overview.running.length,
    waiting,
    failed,
    open,
    done,
    shownDone: done.slice(0, SHOWN_FINISHED_RUNS),
    recent: done.slice(0, SHOWN_LAST_RUNS),
    waitingByMachine: [...counts.entries()],
    slotsAll,
    slotsFree: slotsAll - slotsBusy,
    takers,
    offline: machines.filter((m) => !m.online),
    draining: machines.filter((m) => m.online && m.state === 'draining'),
    idle: overview.running.length + waiting === 0 && failed.length === 0,
    lastChange: lastAt
      ? {
          at: clockWords(lastAt),
          by: now - lastAt < RUNNER_TOLD_MS ? 'runner' : 'github',
        }
      : undefined,
  };
}

/** The most the API allows in one page of jobs (1 to 100); a bigger limit is a 400. */
export const JOBS_PAGE_LIMIT = 100;
/** Pages read for the finished window; a pool this busy shows its newest 500 finished jobs. */
const FINISHED_MAX_PAGES = 5;

/** The jobs that finished since `from`, newest first: pages of 100, following the cursor until it ends. */
export async function readFinishedJobs(
  client: ReturnType<typeof useClient>,
  from: string,
  signal?: AbortSignal,
): Promise<Job[]> {
  const items: Job[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < FINISHED_MAX_PAGES; page++) {
    const got = await unwrap(
      client.GET('/api/v1/jobs', {
        params: {
          query: {
            state: 'done',
            from,
            limit: JOBS_PAGE_LIMIT,
            ...(cursor ? { cursor } : {}),
          },
        },
        ...(signal ? { signal } : {}),
      }),
    );
    items.push(...got.items);
    cursor = got.next_cursor ?? undefined;
    if (!cursor || got.items.length === 0) break;
  }
  return items;
}

/** The jobs that finished in the last 15 minutes: one read, again when a job event arrives. */
export function useFinishedJobs(now: number): Loaded<Job[]> {
  const client = useClient();
  const v = useVersion('jobs');
  const { result } = useLoad(
    (signal) =>
      readFinishedJobs(client, new Date(now - FINISHED_WINDOW_MS).toISOString(), signal),
    // The window moves with the clock, the read follows the events (not every second).
    [],
    [v],
  );
  return result;
}

export function useNowData(now: number): {
  overview: Schemas['Overview'] | undefined;
  failed: string | undefined;
  readAt: number;
  finished: Loaded<Job[]>;
  lastEventAt: number | undefined;
} {
  const o = useOverview();
  const finished = useFinishedJobs(now);
  const lastEventAt = useLiveSelect((s) => s.lastEventAt);
  return { ...o, finished, lastEventAt };
}
