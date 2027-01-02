// LOOK413 (owner D768): what crsp works out from the share of a PC for CI. The person sets one share; the CPUs, the GB and the jobs at
// once of each system follow from it and from the size of the jobs crsp measured. Pure functions, so the page can show the
// numbers while the handle moves and the controller (the demo's fake one) can use the same rule.
export type System = 'linux' | 'windows' | 'macos';

/** What one job of this machine uses, from its past runs (the measured typical job). */
export const MEASURED_JOB = { cpus: 2, gb: 4 } as const;

export interface ShareNumbers {
  cpus: number;
  gb: number;
  /** The most jobs of each system at once, Linux first in the words. */
  limits: Partial<Record<System, number>>;
}

const part = (total: number, pct: number) => Math.max(1, Math.round((total * pct) / 100));

/** The jobs at once that fit `cpus` and `gb`: one slot per measured job; the persistent systems get a third, at least one each. */
export function limitsFor(
  cpus: number,
  gb: number,
  systems: readonly System[],
): Partial<Record<System, number>> {
  const slots = Math.max(
    1,
    Math.min(Math.floor(cpus / MEASURED_JOB.cpus), Math.floor(gb / MEASURED_JOB.gb)),
  );
  const kept = systems.filter((s) => s !== 'linux');
  const out: Partial<Record<System, number>> = {};
  if (kept.length === 0) return { linux: slots };
  if (!systems.includes('linux')) {
    for (const s of kept) out[s] = Math.max(1, Math.floor(slots / kept.length));
    return out;
  }
  const keptEach = Math.max(1, Math.floor(slots / 3 / kept.length));
  for (const s of kept) out[s] = keptEach;
  out.linux = Math.max(1, slots - keptEach * kept.length);
  return out;
}

/** The numbers of a share: CPUs, GB and the limits. `systems` are the systems the machine runs jobs for. */
export function deriveShare(
  pct: number,
  total: { cpus: number; gb: number },
  systems: readonly System[],
): ShareNumbers {
  const cpus = part(total.cpus, pct);
  const gb = part(total.gb, pct);
  return { cpus, gb, limits: limitsFor(cpus, gb, systems) };
}

/** A share in whole percent for `value` of `total` (1 to 100). */
export const pctOf = (value: number, total: number): number =>
  total > 0 ? Math.min(100, Math.max(1, Math.round((value / total) * 100))) : 100;
