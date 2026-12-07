// CRSP734 (prototype `pool11.MODES`): the four ways the pool can take jobs, and the counts of "My machines". No React.
import type { Schemas } from '../../../../api/api';

export type PoolMode = 'mine' | 'aws' | 'github' | 'mix';

export const POOL_MODES: readonly {
  value: PoolMode;
  label: string;
  description: string;
}[] = [
  {
    value: 'mine',
    label: 'Only my machines',
    description: 'Every job runs on a machine you own.',
  },
  {
    value: 'aws',
    label: 'Only AWS',
    description: 'Every job runs on an AWS instance crsp starts and stops.',
  },
  {
    value: 'github',
    label: 'Only GitHub runners',
    description: 'Every job runs on a GitHub-hosted runner.',
  },
  {
    value: 'mix',
    label: 'Mix with priority order and budgets',
    description:
      "Jobs take the first source in your order that has room, until that source's budget is spent.",
  },
];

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
