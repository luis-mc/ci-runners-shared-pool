// CRSP734 (prototype `pool11.MODES`): the counts of "My machines" (LOOK407: the four modes are gone). No React.
import type { Schemas } from '../../../../api/api';

/** How many machines the pool has and how many job slots they give together. */
export function machineCounts(machines: readonly Schemas['Machine'][]): {
  machines: number;
  slots: number;
} {
  return {
    machines: machines.length,
    slots: machines.reduce((n, m) => n + m.settings.job_slots, 0),
  };
}
