// CRSP511 wave 4: the model of the Bulletin pool map (part 1): the seven gates a job passes, where each waiting job
// stopped, the demand tree (repositories and their jobs) and the supply tree (systems, machines and their slots), all
// from the live pool the console hands the Pool template. No data is made up: what the console does not know (the
// runner kind of a slot, the finished jobs of a repository) is not drawn.
import type { OverviewScreenData, ScreenJob, ScreenMachine } from '../../registry';

export type GateKey =
  'labels' | 'machine' | 'room' | 'reservation' | 'queue_order' | 'slot' | 'runner';

export const GATES: readonly GateKey[] = [
  'labels',
  'machine',
  'room',
  'reservation',
  'queue_order',
  'slot',
  'runner',
];

/** The gate a wait reason stops a job at (the prototype's order: 1 Labels to 7 Runner). */
export const GATE_OF: Readonly<Record<string, GateKey>> = {
  no_runner_with_labels: 'labels',
  machine_drained: 'machine',
  paused: 'machine',
  on_battery: 'machine',
  load_over_budget: 'room',
  over_memory: 'room',
  load_not_measured: 'room',
  reserved: 'reservation',
  repository_parallel_limit: 'queue_order',
  free_slot: 'slot',
};

export type JobTone = 'warn' | 'time' | 'info';

export interface DemandJob {
  readonly id: number;
  readonly name: string;
  readonly tone: JobTone;
  /** 1 to 7 for a waiting job that stopped at a gate. */
  readonly gate?: number | undefined;
  /** The wait reason key, or `starting` / `running`. */
  readonly word: string;
}

export interface DemandRepo {
  readonly name: string;
  readonly jobs: readonly DemandJob[];
}

export interface SupplySlot {
  readonly n: number;
  readonly job?: string | undefined;
}

export interface SupplyMachine {
  readonly id: string;
  readonly name: string;
  readonly online: boolean;
  readonly used: number;
  readonly total: number;
  readonly slots: readonly SupplySlot[];
}

export interface SupplySystem {
  readonly os: string;
  readonly arch: string;
  readonly machines: readonly SupplyMachine[];
}

export interface PoolMapModel {
  readonly gates: readonly { key: GateKey; n: number; count: number }[];
  readonly demand: readonly DemandRepo[];
  readonly supply: readonly SupplySystem[];
}

function demandJob(j: ScreenJob): DemandJob {
  if (j.state === 'running') {
    const starting = !j.started_at;
    return {
      id: j.id,
      name: j.job_name,
      tone: starting ? 'time' : 'info',
      word: starting ? 'starting' : 'running',
    };
  }
  const gate = j.wait_reason ? GATE_OF[j.wait_reason] : undefined;
  return {
    id: j.id,
    name: j.job_name,
    tone: 'warn',
    gate: gate ? GATES.indexOf(gate) + 1 : undefined,
    word: j.wait_reason ?? 'unknown',
  };
}

const OS_ORDER = ['linux', 'windows', 'macos'];

export function poolMap(data: OverviewScreenData): PoolMapModel {
  const counts = new Map<GateKey, number>();
  for (const j of data.queued) {
    const g = j.wait_reason ? GATE_OF[j.wait_reason] : undefined;
    if (g) counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  const repos = new Map<string, DemandJob[]>();
  for (const j of [...data.queued, ...data.running]) {
    const list = repos.get(j.repository) ?? [];
    list.push(demandJob(j));
    repos.set(j.repository, list);
  }
  const demand = [...repos.entries()]
    .map(([name, jobs]) => ({ name, jobs }))
    .sort((a, b) => b.jobs.length - a.jobs.length || a.name.localeCompare(b.name));

  const byMachine = new Map<string, string[]>();
  for (const j of data.running)
    if (j.machine_id)
      byMachine.set(j.machine_id, [...(byMachine.get(j.machine_id) ?? []), j.job_name]);
  const machine = (m: ScreenMachine): SupplyMachine => {
    const jobs = byMachine.get(m.id) ?? [];
    const total = Math.max(m.settings.job_slots, jobs.length);
    return {
      id: m.id,
      name: m.name,
      online: m.online,
      used: m.online ? Math.max(m.slots_used, jobs.length) : 0,
      total,
      slots: m.online
        ? Array.from({ length: total }, (_, i) => ({ n: i + 1, job: jobs[i] }))
        : [],
    };
  };
  const systems = new Map<string, SupplySystem & { machines: SupplyMachine[] }>();
  for (const m of data.machines) {
    const key = `${m.os} ${m.arch}`;
    const s = systems.get(key) ?? { os: m.os, arch: m.arch, machines: [] };
    s.machines.push(machine(m));
    systems.set(key, s);
  }
  const supply = [...systems.values()].sort(
    (a, b) =>
      b.machines.length - a.machines.length ||
      OS_ORDER.indexOf(a.os) - OS_ORDER.indexOf(b.os),
  );
  return {
    gates: GATES.map((key, i) => ({ key, n: i + 1, count: counts.get(key) ?? 0 })),
    demand,
    supply,
  };
}
