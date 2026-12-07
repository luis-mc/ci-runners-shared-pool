// LOOK196/LOOK198: the job timeline of one run (the shared Waterfall): one bar per job on one time axis counted from the
// run's start, queue wait light, run solid, red when it failed, a forecast bracket while it runs; a bar names the machine
// and runner the job took and opens the job page. The lists that use it are in reporting11.tsx; the demo data is in
// runlists10.ts. Shared parts only (CORE-1 to CORE-7).
// LOOK204: the run's jobs are drawn by the shared RowTimeline (rowtimeline.tsx), one line per job, details on press.
import type { StatusKind } from '@crsp/ui';
import { dur } from './data';
import { RowTimeline } from './rowtimeline';
import { runItems } from './runstimeline204';
import { runEndSec, type RunStateAt, type TRun } from './runlists10';

export const RUNS_PATH = '/runs';

export const KIND: Record<RunStateAt, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  failing: 'failed',
  passed: 'ok',
  failed: 'failed',
  'timed out': 'failed',
  cancelled: 'off',
};

/** The job timeline of a run: one line per job on one time axis counted from the run's start. */
export function RunTimeline({
  run,
  t,
  dense = false,
}: {
  run: TRun;
  t: number;
  dense?: boolean;
}) {
  const live = run.result === undefined;
  const age = live ? t - run.startT : runEndSec(run);
  return (
    <RowTimeline
      label={`Jobs of ${run.workflow} #${run.number}`}
      groups={[{ id: run.id, items: runItems(run, t) }]}
      from={0}
      now={live ? age : undefined}
      tick={(x) => (x <= 0 ? '0 s' : `+${dur(x)}`)}
      emptyText="No job is queued yet."
      legend="Press a job to see its details."
      dense={dense}
    />
  );
}
