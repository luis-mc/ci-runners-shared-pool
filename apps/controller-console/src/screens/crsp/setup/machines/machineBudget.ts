// LOOK430 (D768): the numbers of a machine's budget the page shows: what the PC has, what the share keeps for CI.
// LOOK463 (D824): two sliders, so the numbers are whole CPUs and GB. Pure functions over the machine.
import type { Schemas } from '../../../../api/api';
import type { System } from '../../../runnermodel/shareModel';

type Machine = Schemas['Machine'];
const GIB = 2 ** 30;

/** What the PC has: CPUs and GB (rounded), zero when the agent has not reported them. */
export function pcTotals(m: Machine): { cpus: number; gb: number } {
  return {
    cpus: m.facts?.cores ?? 0,
    gb: Math.round((m.facts?.memory_bytes ?? 0) / GIB),
  };
}

/** The systems whose jobs this machine runs: its own, Linux first when containers run here. */
export function systemsOf(m: Machine): System[] {
  return m.os === 'linux'
    ? ['linux']
    : m.os === 'windows'
      ? ['linux', 'windows']
      : ['macos'];
}

/** CPUs and GB the saved settings keep, each from its own percent (they differ when set by hand under Advanced). */
export function keptUnits(m: Machine): { cpus: number; gb: number } {
  const t = pcTotals(m);
  const part = (total: number, pct: number) =>
    Math.max(1, Math.round((total * pct) / 100));
  return {
    cpus: part(t.cpus, m.settings.budget_cpu_pct),
    gb: part(t.gb, m.settings.budget_memory_pct),
  };
}
