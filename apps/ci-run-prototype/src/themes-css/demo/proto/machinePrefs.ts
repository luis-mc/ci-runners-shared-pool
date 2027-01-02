// LOOK413 (owner D768 to D771): the fake controller side of the simplified machine page. Every change of a machine saves at once
// (`PATCH machines/{id}`), keeps what it needs for the page, and writes a line in the audit log (the machine's Events tab):
//   share      the share of the PC for CI (both budget shares), and the jobs at once that follow from it
//   work       Take jobs, Pause until, Pause on battery (mode, battery switch, pause)
//   advanced   the time to finish running jobs, the job-started hook wait, the CPU cap and the free disk to keep
// The WSL memory cap needs no hand work (D769): when the share changes on a PC whose Linux jobs run in WSL 2, crsp writes
// `.wslconfig` (with a backup) and restarts WSL when no Linux job runs; the demo says so with one Events line.
// This file is installed after the runner model, so its PATCH replaces the one there and does its budget and limits work too.
import { MACHINES } from '../../../fleet';
import { log } from '../../../store';
import type { Mock } from '../fixtures';
import {
  BUDGET_SAVED,
  apiMachine,
  cpuBudgetOf,
  machineOf,
  memoryBudgetOf,
  type Schemas,
} from './build';
import { isoOf, protoClock } from './clock';
import { setLimits } from './runnerLimits';

type System = 'linux' | 'windows' | 'macos';
type Body = {
  budget_cpu_pct?: number;
  budget_memory_pct?: number;
  job_limits?: Partial<Record<System, number>>;
  mode?: Schemas['MachineMode'];
  pause_on_battery?: boolean;
  pause?: 'none' | 'one_hour';
  drain_timeout_minutes?: number;
  gate_max_wait_minutes?: number;
  cpu_cap_pct?: number;
  disk_floor_gib?: number;
};
interface Prefs {
  mode?: Schemas['MachineMode'];
  pause_on_battery?: boolean;
  pause_until?: string;
  drain_timeout_minutes?: number;
  gate_max_wait_minutes?: number;
  cpu_cap_pct?: number;
  disk_floor_gib?: number;
}

const prefs = new Map<string, Prefs>();
type P = Record<string, string>;

/** The GB of memory a PC can spare for WSL 2 (the jobs model's `wsl.spare_gb`): the cap never goes above it. */
const WSL_SPARE: Record<string, number> = { gameroompc: 37 };

/** D768: one share. A machine's CPU and memory budget start at the same share, so the slider says one thing. */
function seedShares(): void {
  for (const m of MACHINES)
    if (!BUDGET_SAVED.has(m.id))
      BUDGET_SAVED.set(m.id, { cpu: m.cpuBudget, memory: m.cpuBudget });
}

function withPrefs(m: Schemas['Machine']): Schemas['Machine'] {
  const p = prefs.get(m.id);
  if (!p) return m;
  const paused =
    p.mode === 'paused' ||
    (p.pause_until !== undefined &&
      Date.parse(p.pause_until) > Date.parse(isoOf(protoClock.t)));
  const held =
    m.taking.reason === 'offline'
      ? {}
      : paused
        ? {
            taking: {
              taking_jobs: false,
              reason:
                p.mode === 'paused' ? ('mode_paused' as const) : ('stopped' as const),
            },
            accepting: false,
          }
        : {};
  return {
    ...m,
    ...held,
    settings: {
      ...m.settings,
      ...(p.mode ? { mode: p.mode } : {}),
      ...(p.pause_on_battery !== undefined
        ? { pause_on_battery: p.pause_on_battery }
        : {}),
      ...(p.pause_until && p.mode !== 'paused' ? { pause_until: p.pause_until } : {}),
      ...(p.drain_timeout_minutes
        ? { drain_timeout_minutes: p.drain_timeout_minutes }
        : {}),
      ...(p.gate_max_wait_minutes
        ? { gate_max_wait_minutes: p.gate_max_wait_minutes }
        : {}),
      ...(p.cpu_cap_pct ? { cpu_cap_pct: p.cpu_cap_pct as Schemas['CpuCapPct'] } : {}),
      ...(p.disk_floor_gib ? { disk_floor_gib: p.disk_floor_gib } : {}),
    },
  } as Schemas['Machine'];
}

const personLog = (text: string, code: string) =>
  log({ who: 'luis-mc', kind: 'person', text, code: `${code} actor=luis-mc` });

export function installMachinePrefs(mock: Mock): void {
  seedShares();
  mock
    .on('GET', '/api/v1/machines', () => ({
      items: MACHINES.map((m) => withPrefs(apiMachine(m, protoClock.t))),
    }))
    .on('GET', '/api/v1/machines/:id', (_c: unknown, p: P) => {
      const m = machineOf(decodeURIComponent(p.id ?? ''));
      return m
        ? withPrefs(apiMachine(m, protoClock.t))
        : { status: 404, error: { code: 'not_found', message: 'No such machine' } };
    })
    .on('PATCH', '/api/v1/machines/:id', (c: { body?: Body }, p: P) => {
      const m = machineOf(decodeURIComponent(p.id ?? ''));
      if (!m)
        return { status: 404, error: { code: 'not_found', message: 'No such machine' } };
      const b = c.body ?? {};
      const code = `machine.settings machine=${m.id}`;
      // The share: the budgets and the jobs at once that follow from it.
      if (b.budget_cpu_pct !== undefined || b.budget_memory_pct !== undefined) {
        const next = {
          cpu: b.budget_cpu_pct ?? cpuBudgetOf(m),
          memory: b.budget_memory_pct ?? memoryBudgetOf(m),
        };
        BUDGET_SAVED.set(m.id, next);
        const cpus = Math.round((m.cores * next.cpu) / 100);
        const gb = Math.round((m.memoryGb * next.memory) / 100);
        if (b.budget_cpu_pct !== undefined && b.budget_cpu_pct === b.budget_memory_pct)
          personLog(
            `luis-mc set the share of ${m.name} for CI to ${next.cpu}% (${cpus} of ${m.cores} CPUs, ${gb} of ${m.memoryGb} GB).`,
            `${code} key=share new=${next.cpu}`,
          );
        else
          personLog(
            `luis-mc set the CPUs and memory for jobs on ${m.name} by hand (${cpus} of ${m.cores} CPUs, ${gb} of ${m.memoryGb} GB).`,
            `${code} key=budget`,
          );
        const spare = WSL_SPARE[m.id];
        if (spare !== undefined)
          log({
            who: 'crsp',
            kind: 'machine',
            text: `crsp set the WSL memory cap on ${m.name} to ${Math.min(gb, spare)} GB (.wslconfig saved with a backup). WSL restarts when no Linux job runs.`,
            code: `wsl.cap machine=${m.id} cap=${Math.min(gb, spare)}GB actor=system`,
          });
      }
      if (b.job_limits) setLimits(m.id, b.job_limits);
      const q = prefs.get(m.id) ?? {};
      const next: Prefs = { ...q };
      const name = m.name;
      if (
        b.mode !== undefined ||
        b.pause !== undefined ||
        b.pause_on_battery !== undefined
      ) {
        if (b.mode !== undefined) next.mode = b.mode;
        if (b.pause_on_battery !== undefined) next.pause_on_battery = b.pause_on_battery;
        if (b.pause === 'one_hour') next.pause_until = isoOf(protoClock.t + 3600);
        if (b.pause === 'none') delete next.pause_until;
        const text =
          next.mode === 'paused'
            ? `luis-mc paused ${name} until it is resumed.`
            : b.pause === 'one_hour'
              ? `luis-mc paused ${name} for 1 hour.`
              : next.pause_on_battery === true
                ? `luis-mc set ${name} to pause on battery.`
                : `luis-mc set ${name} to take jobs.`;
        personLog(text, `${code} key=work`);
      }
      const adv: [keyof Body & keyof Prefs, string][] = [
        [
          'drain_timeout_minutes',
          `the time to finish running jobs to ${b.drain_timeout_minutes} min`,
        ],
        [
          'gate_max_wait_minutes',
          `the wait for the job-started hook to ${b.gate_max_wait_minutes} min`,
        ],
        ['cpu_cap_pct', `the CPU cap while someone uses the PC to ${b.cpu_cap_pct}%`],
        ['disk_floor_gib', `the free disk to keep to ${b.disk_floor_gib} GB`],
      ];
      for (const [key, what] of adv)
        if (b[key] !== undefined) {
          (next as Record<string, number>)[key] = b[key] as number;
          personLog(`luis-mc set ${what} on ${name}.`, `${code} key=${key}`);
        }
      prefs.set(m.id, next);
      return withPrefs(apiMachine(m, protoClock.t));
    }) // Remove from the pool: without a yes the server says what goes and changes nothing (the page asks); with a yes the demo writes the
    // line in Events and keeps the machine in the one demo world, so every other page stays whole.
    .on('DELETE', '/api/v1/machines/:id', (c: { query: URLSearchParams }, p: P) => {
      const m = machineOf(decodeURIComponent(p.id ?? ''));
      if (!m)
        return { status: 404, error: { code: 'not_found', message: 'No such machine' } };
      if (c.query.get('confirm') !== 'true')
        return {
          status: 409,
          error: {
            code: 'needs_confirmation',
            message: 'Name what goes.',
            details: [{ kind: 'machine', id: m.id, text: m.name }],
          },
        };
      personLog(
        `luis-mc removed ${m.name} from the pool`,
        `machine.remove machine=${m.id}`,
      );
      return withPrefs(apiMachine(m, protoClock.t));
    });
}
