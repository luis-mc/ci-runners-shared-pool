// LOOK424 (LOOK414 round 4, R3-4, D807, D781): the runners Turn on plans on a Windows or macOS machine. Apply records them; a runner is made
// the moment its machine is Ready (a machine still joining gets it later, with no second Turn on), so the machine list, the machine page and
// the Runners card show it, and a job that "starts when <machine> is ready" turns to placed.
import { MACHINES, type MachineDef, type RunnerDef } from '../../../fleet';
import { isReadyMachine } from './machineState';

const KEY = 'crsp-proto-planned-runners';

const read = (): string[] => {
  try {
    return JSON.parse(window.sessionStorage.getItem(KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};

/** Apply: crsp sets up this machine's runner (sized by itself) as soon as the machine is Ready. */
export function planRunner(machineId: string): void {
  const now = read();
  if (!now.includes(machineId)) {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify([...now, machineId]));
    } catch {
      // A tab without storage keeps nothing; the runner is made now if the machine is Ready.
    }
  }
  syncPlannedRunners([...new Set([...now, machineId])]);
}

/** The planned runner of a machine: a Windows machine keeps one runner; a Mac runs its jobs in Tart VMs, two at a time. */
const runnersOf = (m: MachineDef): RunnerDef[] => {
  const labels = [m.os, m.arch === 'arm64' ? 'arm64' : 'x64', 'crsp-pool'];
  const base = (n: number, backend: RunnerDef['backend'], note: string): RunnerDef => ({
    name: `${m.id}-${backend}-${n}-r${1298251000 + n}`,
    machineId: m.id,
    slot: n,
    backend,
    labels,
    note,
  });
  return m.os === 'macos'
    ? [
        base(1, 'tart-vm', 'Tart VM, cleaned before each job'),
        base(2, 'tart-vm', 'Tart VM, cleaned before each job'),
      ]
    : [base(1, 'native', 'Runs on the machine; workspace wiped before each job')];
};

/** Makes the runner of each planned machine that is Ready and has none yet. Safe to call at any time. */
export function syncPlannedRunners(ids: readonly string[] = read()): void {
  for (const id of ids) {
    const m = MACHINES.find((x) => x.id === id);
    if (!m || !isReadyMachine(id) || m.runners.some((r) => r.backend !== 'container'))
      continue;
    (m as { runners: MachineDef['runners'] }).runners = [...m.runners, ...runnersOf(m)];
  }
}

/** The machines that wait for their runner, for the tests. */
export const plannedRunnerIds = (): string[] => read();

if (typeof window !== 'undefined') window.setInterval(() => syncPlannedRunners(), 1000);
