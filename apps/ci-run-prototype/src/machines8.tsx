// LOOK140 (D217), LOOK198: the rows of the Machines table, one per machine: what each cell shows, from the clock and what
// the machine reports. The screen itself is Setup > Machines (pool11.tsx).
import { type StatusKind } from '@crsp/ui';
import {
  MACHINES,
  clock,
  machineLoadAt,
  machineStateAt,
  machineWindowAt,
  type MachineDef,
} from './data';
import { driveRows, problemsOf } from './machine7';
import { MACHINE_KIND } from './pages5';
import { machineHealthAt, type useStore } from './store';

export interface MachineRow {
  m: MachineDef;
  state: string;
  kind: StatusKind;
  /** Why it needs a look, or nothing when it is fine. */
  problem: string | undefined;
  busy: number;
  total: number;
  cpu: number | undefined;
  mem: number | undefined;
  diskUsed: number | undefined;
  version: string;
  seen: string;
}

/** One row per machine: what the table shows, from the clock and what the machine reports. */
export function machineRows(t: number, s: ReturnType<typeof useStore>): MachineRow[] {
  const rows = MACHINES.map((m): MachineRow => {
    const state = machineStateAt(m, t);
    const h = machineHealthAt(m.id, t, s);
    const load = machineLoadAt(m, t);
    const win = machineWindowAt(m, t);
    const drives = driveRows(h);
    const worst = drives.length
      ? Math.max(
          ...drives.map((d) => Math.round(((d.sizeGb - d.freeGb) / d.sizeGb) * 100)),
        )
      : undefined;
    const issues = problemsOf(m, h);
    const problem =
      state === 'offline'
        ? `Offline since ${clock(win?.from ?? t)}: ${win?.why ?? 'no heartbeat'}.`
        : state === 'draining'
          ? `Draining: ${win?.why ?? 'finishing its jobs'}.`
          : issues[0]?.reason;
    return {
      m,
      state,
      kind: state === 'online' && !problem ? 'ok' : (MACHINE_KIND[state] ?? 'off'),
      problem,
      busy: load.busy,
      total: m.runners.length,
      cpu: state === 'offline' ? undefined : load.cpu,
      mem: state === 'offline' ? undefined : load.memory,
      diskUsed: worst,
      version: h.agent ?? 'unknown',
      seen:
        state === 'offline' || h.reportAge
          ? (h.reportAge ?? clock(win?.from ?? t))
          : 'just now',
    };
  });
  const rank = (r: MachineRow) =>
    r.state === 'offline' ? 0 : r.problem ? 1 : r.state === 'draining' ? 2 : 3;
  return rows.sort((a, b) => rank(a) - rank(b));
}
