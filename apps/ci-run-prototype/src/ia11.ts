// LOOK198 (D303-D306): the machine and runner facts the Machines and Runners lists filter by (kind, size, OS).
// LOOK212 (WP-M): the runs, jobs, metrics and list helpers this file used to make on its own clock moved to the ONE
// model (model.ts); they are re-exported here for the pages that still import them from ia11 (pool11, runner12).
import { runnerShort, type MachineDef, type RunnerDef } from './data';

export {
  MACHINE_CHOICES,
  RUNNER_CHOICES,
  endAt,
  isLiveJob,
  jobItems,
  jobsOnMachine,
  matchesWhere,
  metricsOf,
  runnerKey,
  type JobItem,
  type JobMetrics,
} from './model';

// ---------------------------------------------------------------------------------------------------------------
// Machine and runner facts

export type MachineKind = 'docker' | 'tart' | 'host' | 'native' | 'vm' | 'mix';
export const KIND_WORD: Record<MachineKind, string> = {
  docker: 'Docker containers',
  tart: 'Tart VMs',
  host: 'Host runners',
  native: 'Native Windows',
  vm: 'Virtual machines',
  mix: 'Mixed',
};

export function kindOf(m: MachineDef): MachineKind {
  const kinds = new Set(m.runners.map((r) => r.backend));
  if (kinds.size > 1) return 'mix';
  const k = [...kinds][0];
  return k === 'container'
    ? 'docker'
    : k === 'tart-vm'
      ? 'tart'
      : k === 'kvm-vm' || k === 'hyperv-vm'
        ? 'vm'
        : (k ?? 'host');
}

export const backendKind = (r: RunnerDef): Exclude<MachineKind, 'mix'> =>
  r.backend === 'container'
    ? 'docker'
    : r.backend === 'tart-vm'
      ? 'tart'
      : r.backend === 'kvm-vm' || r.backend === 'hyperv-vm'
        ? 'vm'
        : r.backend;

export type MachineSize = 'small' | 'medium' | 'large';
export const SIZE_WORD: Record<MachineSize, string> = {
  small: 'Small (under 16 GB)',
  medium: 'Medium (16 to 63 GB)',
  large: 'Large (64 GB and more)',
};
export const sizeOf = (m: MachineDef): MachineSize =>
  m.memoryGb < 16 ? 'small' : m.memoryGb < 64 ? 'medium' : 'large';

export const OS_WORD = { windows: 'Windows', macos: 'macOS', linux: 'Linux' } as const;

/** The runner of a machine by its short name. */
export const runnerOf = (m: MachineDef, short: string): RunnerDef | undefined =>
  m.runners.find((r) => runnerShort(r.name, m.id) === short);
