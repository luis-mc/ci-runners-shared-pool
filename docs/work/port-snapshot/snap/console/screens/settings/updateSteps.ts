// The named steps of an update or a restart as words (CRSP423): what each step is, what it waits on and how long it has
// run, read from the `steps` the service sends. The page passes this data to the shared Facts and Status parts.
import { formatDuration, formatSize, type StatusKind } from '@snap/ui';
import type { Schemas } from '../../api/api';

type UpdateStatus = Schemas['UpdateStatus'];
type UpdateStep = Schemas['UpdateStep'];
type UpdateJob = Schemas['UpdateJob'];

export function jobLine(j: UpdateJob): string {
  return `${j.repository}${j.workflow ? ` ${j.workflow}` : ''}, run ${j.run_id}, job ${j.job}`;
}

const STEP_NAMES: Record<UpdateStep['key'], string> = {
  download: 'Download',
  verify: 'Check the download',
  wait_for_jobs: 'Wait for running jobs to end',
  install: 'Run the installer',
  restart: 'Restart the service',
  self_test: 'Test the new version',
};

export interface StepRow {
  key: UpdateStep['key'];
  name: string;
  kind: StatusKind;
  word: string;
  /** What the step does or waits on, with how long it has run. Empty when there is nothing more to say. */
  detail: string;
  /** The running jobs a wait_for_jobs step waits for, one line each. */
  jobs: string[];
}

/** Seconds a step ran: from began_at to ended_at, or to the service's clock while it runs. */
export function stepSeconds(
  s: UpdateStep,
  serverTime: string | undefined,
): number | undefined {
  if (!s.began_at) return undefined;
  const start = Date.parse(s.began_at);
  const end = s.ended_at
    ? Date.parse(s.ended_at)
    : s.state === 'running'
      ? Date.parse(serverTime ?? '') || Date.now()
      : NaN;
  return Number.isFinite(start) && Number.isFinite(end)
    ? Math.max(0, (end - start) / 1000)
    : undefined;
}

function runningDetail(s: UpdateStep): string {
  switch (s.key) {
    case 'download':
      return s.bytes_done === undefined
        ? 'Downloading the release.'
        : s.bytes_total
          ? `${formatSize(s.bytes_done)} of ${formatSize(s.bytes_total)}.`
          : `${formatSize(s.bytes_done)} so far.`;
    case 'verify':
      return 'Checking the signature and the checksum.';
    case 'wait_for_jobs': {
      const n = s.jobs?.length ?? 0;
      if (s.waiting_on === 'machine')
        return 'The machine does not answer. crsp asks it again every 30 seconds.';
      if (n === 0)
        return s.waiting_on === 'jobs'
          ? 'Waiting for the running jobs to end. They are never stopped.'
          : 'No job is running. Checking that the machine is idle.';
      return n === 1
        ? 'Waiting for 1 running job to end. It is never stopped.'
        : `Waiting for ${n} running jobs to end. They are never stopped.`;
    }
    case 'install':
      if (s.waiting_on === 'installer')
        return s.waiting_name
          ? `Waiting for ${s.waiting_name} to finish installing. Windows installs one program at a time.`
          : 'Waiting for another installer to finish. Windows installs one program at a time.';
      return s.percent === undefined ? 'Installing.' : `Installing, ${s.percent}%.`;
    case 'restart':
      return 'Waiting for the service to come back.';
    case 'self_test':
      return 'Testing the new version.';
  }
}

/** One row per step, by name, from the real data. Nothing is invented: a step without times says only its state. */
export function stepRows(u: UpdateStatus): StepRow[] {
  return (u.steps ?? []).map((s) => {
    const secs = stepSeconds(s, u.server_time);
    const time = secs === undefined ? '' : formatDuration(secs);
    const base = { key: s.key, name: STEP_NAMES[s.key], jobs: [] as string[] };
    switch (s.state) {
      case 'todo':
        return { ...base, kind: 'off', word: 'Not started', detail: '' };
      case 'done':
        return {
          ...base,
          kind: 'ok',
          word: 'Done',
          detail: time ? `Took ${time}.` : '',
        };
      case 'failed':
        return {
          ...base,
          kind: 'failed',
          word: 'Failed',
          detail: time ? `Stopped after ${time}.` : '',
        };
      case 'running': {
        const detail = runningDetail(s);
        return {
          ...base,
          kind: s.waiting_on ? 'waiting' : 'running',
          word: s.waiting_on ? 'Waiting' : 'Running',
          detail: time ? `${detail} Running for ${time}.` : detail,
          jobs: s.key === 'wait_for_jobs' ? (s.jobs ?? []).map(jobLine) : [],
        };
      }
    }
  });
}
