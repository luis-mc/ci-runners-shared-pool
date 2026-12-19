// LOOK430 (D768): the numbers of a machine's budget the page shows: what the PC has, what the share keeps for CI, and the jobs at
// once that follow. Pure functions over the machine, so the slider can show the numbers while the handle moves.
import type { Schemas } from '../../../../api/api';
import { deriveShare, limitsFor, type System } from '../../../runnermodel/shareModel';
import { MACHINE_ONE_WORDS as W, SYSTEM_WORD } from '../../../runnermodel/words';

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

/** "1 Linux and 1 Windows job", Linux first, from the limits of a share. */
export function jobsPhrase(limits: Partial<Record<System, number>>): string {
  const order = (['linux', 'windows', 'macos'] as const).filter(
    (os) => (limits[os] ?? 0) > 0,
  );
  return W.jobsPhrase(order.map((os) => ({ n: limits[os] ?? 0, os: SYSTEM_WORD[os] })));
}

/** The share's numbers for `pct` of this PC. */
export const shareOf = (m: Machine, pct: number) =>
  deriveShare(pct, pcTotals(m), systemsOf(m));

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

export { limitsFor };
