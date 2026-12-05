// The live numbers and values Help shows (LOOK48, LOOK132): the machines, the queue, the limits, the runs-on lines
// of this pool, read from the API. Help never fails because of them: a part with no data shows the
// words of the prototype and no number (content.md, How do I: the values are the live ones of the pool).
import type { Schemas } from '../../api/api';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useMachines } from '../../api/machines';
import { useVersion } from '../../live/LiveProvider';

export interface HelpData {
  online: number;
  machines: number;
  running: number;
  /** Jobs waiting, and why: the four reasons of How crsp decides. */
  waiting: {
    total: number;
    slot: number;
    memory: number;
    machine: number;
    labels: number;
  };
  /** The share of each machine jobs may use, as the pool has it; undefined with no machine. */
  memoryPct: string | undefined;
  cpuPct: string | undefined;
  /** The job and run timers of the pool (`timer-settings`), or undefined while unknown. */
  timers: { jobMinutes: number; runMinutes: number; enforce: boolean } | undefined;
  /** The labels of the Linux and of the macOS runners of this pool: the value of CRSP_RUNS_ON_LINUX and CRSP_RUNS_ON_MACOS. */
  linuxLabels: string;
  macLabels: string;
  /** The one command that adds a Linux machine, without a join code; undefined while unknown. */
}

const range = (values: number[]): string | undefined => {
  if (values.length === 0) return undefined;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return lo === hi ? `${lo}%` : `${lo}% to ${hi}%`;
};

/** The value crsp writes in a CRSP_RUNS_ON_<OS> variable: a JSON list of labels. */
const labelList = (labels: readonly string[] | undefined, fallback: string[]): string =>
  JSON.stringify(labels && labels.length > 0 ? labels : fallback);

export function useHelpData(): HelpData {
  const client = useClient();
  const machinesList = useMachines().result;
  const jv = useVersion('jobs');
  const rv = useVersion('runners');
  const overview = useLoad(
    (signal) => unwrap(client.GET('/api/v1/overview', { signal })),
    [],
    [jv],
  ).result;
  const runners = useLoad(
    (signal) => unwrap(client.GET('/api/v1/runners', { signal })),
    [],
    [rv],
  ).result;
  const timers = useLoad(
    (signal) => unwrap(client.GET('/api/v1/timer-settings', { signal })),
    [],
  ).result;

  const machines: readonly Schemas['Machine'][] =
    machinesList.state === 'ready' ? machinesList.data.items : [];
  const o = overview.state === 'ready' ? overview.data : undefined;
  const queued = o?.queued ?? [];
  const by = (...reasons: string[]) =>
    queued.filter((j) => j.wait_reason && reasons.includes(j.wait_reason)).length;
  const runnerList = runners.state === 'ready' ? runners.data.items : [];
  const labelsOf = (os: string) => runnerList.find((r) => r.os === os)?.labels;

  return {
    online: machines.filter((m) => m.online).length,
    machines: machines.length,
    running: o?.running.length ?? 0,
    waiting: {
      total: o?.queued_count ?? 0,
      slot: by('free_slot'),
      memory: by('over_memory', 'load_over_budget'),
      machine: by('machine_drained'),
      labels: by('no_runner_with_labels'),
    },
    memoryPct: range(machines.map((m) => m.settings.budget_memory_pct)),
    cpuPct: range(machines.map((m) => m.settings.budget_cpu_pct)),
    timers:
      timers.state === 'ready'
        ? {
            jobMinutes: timers.data.job_minutes,
            runMinutes: timers.data.run_minutes,
            enforce: timers.data.enforce,
          }
        : undefined,
    linuxLabels: labelList(labelsOf('linux'), ['self-hosted', 'linux', 'x64']),
    macLabels: labelList(labelsOf('macos'), ['self-hosted', 'macos', 'arm64']),
  };
}
