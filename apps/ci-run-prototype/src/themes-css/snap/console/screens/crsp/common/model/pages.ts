// CRSP733 WP-B: the page hooks of the run page and the job page. Each gives the controller's own record (for the console
// features the prototype pages have no place for: Why it waits, annotations, follow-ups) and the prototype's view of it
// (`RunView`, `JobView`) built from that one record, so the page makes one request per thing and both always agree.
// Times are seconds since 1970 from the shared clock; the seams of data the controller does not report yet are filled in
// here (`seams.ts`) and stay `undefined` until CRSP728 joins.
import { runKey } from '../../../../api/cache';
import { useMemo } from 'react';
import type { Schemas } from '../../../../api/api';
import type { Loaded } from '../../../../api/hooks';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { useJobDetail, useRun, useTick } from '../../../jobs/api';
import { diskWrittenOf, loadAtStartOf, runnerPreparedOf } from './seams';
import { jobItemOf, jobViewOf, runViewOfItem } from './map';
import { mapLoaded, useNowSeconds } from './hooks';
import type { JobView, RunView } from './types';

type RunItem = Schemas['RunItem'];
type JobDetail = Schemas['JobDetail'];

export interface RunPageData {
  raw: RunItem;
  view: RunView;
}

/** One run attempt: the record and its view. `runId` is the id of the page; `attempt` an earlier attempt. */
export function useRunPage(
  runId: number,
  attempt: number | undefined,
): { result: Loaded<RunPageData>; reload: () => void } {
  const now = useNowSeconds();
  const { result, reload } = useRun(runId, attempt, true);
  const mapped = useMemo(
    () => mapLoaded(result, (raw: RunItem) => ({ raw, view: runViewOfItem(raw, now) })),
    [result, Math.floor(now / 2)],
  );
  return { result: mapped, reload };
}

/** The run record of a job's page; asks nothing while the job is not loaded (its run id is not known yet). */
function useRunRecord(
  runId: number | undefined,
  attempt: number | undefined,
): Loaded<RunItem> {
  const client = useClient();
  const v = useVersion('jobs');
  const tick = useTick();
  return useLoad(
    (signal) =>
      runId === undefined
        ? new Promise<RunItem>(() => undefined)
        : unwrap(
            client.GET('/api/v1/runs/{runId}', {
              params: { path: { runId }, query: attempt ? { attempt } : {} },
              signal,
            }),
          ),
    [runId, attempt],
    [v, tick],
    { cache: runId === undefined ? undefined : runKey(runId, attempt) },
  ).result;
}

/** The run of a job when the run record is not here (yet): the job alone, so the actions still know the run's id. */
function runOfJobAlone(job: JobView): RunView {
  const j = job.state;
  const state: RunView['state'] =
    j === 'running'
      ? 'running'
      : j === 'waiting' || j === 'upcoming'
        ? 'waiting'
        : j === 'failed' || j === 'timed out'
          ? 'failed'
          : j === 'cancelled'
            ? 'cancelled'
            : 'passed';
  return {
    def: { ...job.run, jobs: [job.def.id] },
    jobs: [job],
    state,
    elapsed: job.elapsed,
    startAt: job.def.queuedAt,
    ...(job.endedAt !== undefined ? { endedAt: job.endedAt } : {}),
  };
}

export interface JobPageData {
  raw: JobDetail;
  view: JobView;
  /** The run the job belongs to, with all its jobs (the Prev job and Next job steps and the Cancel run action). */
  run: RunView;
  runRaw: RunItem | undefined;
}

/** One job with its steps and the run it belongs to. */
export function useJobPage(jobId: number): {
  result: Loaded<JobPageData>;
  reload: () => void;
} {
  const now = useNowSeconds();
  const detail = useJobDetail(jobId);
  const runId = detail.result.state === 'ready' ? detail.result.data.run_id : undefined;
  const attempt =
    detail.result.state === 'ready' ? detail.result.data.run_attempt : undefined;
  const run = useRunRecord(runId, attempt);
  const runReady = run.state === 'ready' ? run.data : undefined;
  const result = useMemo(
    () =>
      mapLoaded(detail.result, (raw: JobDetail): JobPageData => {
        const runView = runReady ? runViewOfItem(runReady, now) : undefined;
        const base = jobViewOf(raw, runView?.def ?? jobItemOf(raw, now).run, now);
        const load = loadAtStartOf(raw.id);
        const prepared = runnerPreparedOf(raw.id);
        const disk = diskWrittenOf(raw.id);
        const view: JobView = {
          ...base,
          ...(load ? { loadAtStart: load } : {}),
          ...(prepared ? { runnerPrepared: prepared } : {}),
          ...(disk !== undefined ? { diskWrittenMb: disk } : {}),
        };
        return { raw, view, run: runView ?? runOfJobAlone(view), runRaw: runReady };
      }),
    [detail.result, runReady, Math.floor(now / 2)],
  );
  return { result, reload: detail.reload };
}
