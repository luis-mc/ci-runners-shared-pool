// LOOK196/LOOK198: the job timeline of one run (the shared Waterfall): one bar per job on one time axis counted from the
// run's start, queue wait light, run solid, red when it failed, a forecast bracket while it runs; a bar names the machine
// and runner the job took and opens the job page. The lists that use it are in reporting11.tsx; the demo data is in
// runlists10.ts. Shared parts only (CORE-1 to CORE-7).
import { useNavigate } from 'react-router-dom';
import { Waterfall, type StatusKind, type WaterfallRow } from '@crsp/ui';
import { dur } from './data';
import { jobPath } from './pool';
import {
  GITHUB_HOSTED,
  jobStateAt,
  machineLabel,
  runEndSec,
  type JobAt,
  type RunStateAt,
  type TRun,
} from './runlists10';

export const RUNS_PATH = '/runs';

export const KIND: Record<RunStateAt, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  failing: 'failed',
  passed: 'ok',
  failed: 'failed',
  cancelled: 'off',
};

const machineName = machineLabel;

/** One job as a bar: queue wait light, run solid, red when it failed, a forecast bracket while it runs. */
function waterfallRow(a: JobAt, nav: (to: string) => void): WaterfallRow | null {
  if (a.state === 'hidden') return null;
  const j = a.job;
  const status: StatusKind =
    a.state === 'waiting'
      ? 'waiting'
      : a.state === 'running'
        ? 'running'
        : a.state === 'passed'
          ? 'ok'
          : a.state === 'failed'
            ? 'failed'
            : 'off';
  const startSec = a.state === 'waiting' ? a.endSec : j.startSec;
  const forecastEnd = Math.max(j.startSec + typical(j.name), a.endSec + 30);
  const detail =
    a.state === 'waiting'
      ? `waiting ${dur(a.waited)} in the queue for ${j.machine === GITHUB_HOSTED ? 'a GitHub-hosted runner' : `a runner on ${machineName(j.machine)}`}`
      : a.state === 'running'
        ? `running ${dur(a.ran)}, waited ${dur(a.waited)}; forecast ${dur(forecastEnd * 0.92 - j.startSec)} to ${dur(forecastEnd * 1.08 - j.startSec)}`
        : `${a.state} after ${dur(a.ran)}, waited ${dur(a.waited)}`;
  return {
    id: j.id,
    label: j.name,
    sublabel: `${j.machine === GITHUB_HOSTED ? 'GitHub-hosted' : `${j.runner} on ${machineName(j.machine)}`}, queue ${dur(a.state === 'waiting' ? a.waited : j.startSec - j.queueSec)}`,
    status,
    startSec,
    endSec: a.endSec,
    waitFromSec: j.queueSec,
    forecast:
      a.state === 'running'
        ? { loSec: forecastEnd * 0.92, hiSec: forecastEnd * 1.08 }
        : undefined,
    value: a.state === 'waiting' ? `waits ${dur(a.waited)}` : dur(a.ran),
    detail,
    onOpen: () => nav(`${jobPath(j.link)}?job=${j.id}`),
  };
}

/** How long a live job usually takes, for its forecast bracket: the base of its name in the demo. */
function typical(name: string): number {
  if (name.startsWith('e2e') || name.startsWith('web e2e')) return 330;
  if (name === 'plugin tests') return 110;
  if (name === 'link check') return 75;
  return 200;
}

/** The job timeline of a run: one bar per job on one time axis counted from the run's start. */
export function RunTimeline({
  run,
  t,
  dense = false,
}: {
  run: TRun;
  t: number;
  dense?: boolean;
}) {
  const nav = useNavigate();
  const live = run.result === undefined;
  const age = live ? t - run.startT : runEndSec(run);
  const rows = run.jobs
    .map((j) => waterfallRow(jobStateAt(j, age), (to) => void nav(to)))
    .filter((r): r is WaterfallRow => r !== null)
    // The dense timeline sits beside the jobs table, which already opens each job (LOOK199).
    .map((r) => (dense ? { ...r, onOpen: undefined } : r));
  return (
    <Waterfall
      label={`Jobs of ${run.workflow} #${run.number}`}
      rows={rows}
      nowSec={live ? age : undefined}
      emptyText="No job is queued yet."
      dense={dense}
    />
  );
}
