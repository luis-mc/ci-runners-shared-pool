// CRSP733 WP-B: the page hooks of the run page and the job page. Each gives the controller's own record (for the console
// features the prototype pages have no place for: Why it waits, annotations, follow-ups) and the prototype's view of it
// (`RunView`, `JobView`) built from that one record, so the page makes one request per thing and both always agree.
// Times are seconds since 1970 from the shared clock; the seams of data the controller does not report yet are filled in
// here (`seams.ts`) and stay `undefined` until CRSP728 joins.
import { useMemo } from 'react';
import type { Schemas } from '../../../../api/api';
import type { Loaded } from '../../../../api/hooks';
import { useJobDetail, useRun } from '../../../jobs/api';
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

export interface JobPageData {
  raw: JobDetail;
  view: JobView;
  /** The run the job belongs to, with all its jobs (the Prev job and Next job steps and the Cancel run action). */
  run: RunView | undefined;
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
  const run = useRun(runId ?? 0, attempt, true);
  const runReady =
    runId !== undefined && run.result.state === 'ready' ? run.result.data : undefined;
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
        return { raw, view, run: runView, runRaw: runReady };
      }),
    [detail.result, runReady, Math.floor(now / 2)],
  );
  return { result, reload: detail.reload };
}
