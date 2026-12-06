// LOOK177: the three meters of the machine page: memory and CPU against the budget, and the runners that are busy.
import { MeterRow, type MeterRowItem } from '@crsp/ui';
import type { Schemas } from '../../../api/api';

export function metersOf(
  m: Schemas['Machine'],
  runners: readonly Schemas['Runner'][],
): MeterRowItem[] {
  const load = m.online ? m.load : undefined;
  const mem = load?.memory_known ? load.memory_pct : undefined;
  const cpu = load?.cpu_known ? load.cpu_pct : undefined;
  const memBudget = m.settings.budget_memory_pct;
  const cpuBudget = m.settings.budget_cpu_pct;
  const total = runners.length;
  const busy = runners.filter((r) => r.state === 'busy').length;
  return [
    {
      key: 'memory',
      label: 'Memory',
      value: mem ?? 0,
      text:
        mem === undefined
          ? 'Memory no data'
          : `Memory ${Math.round(mem)}% of the ${memBudget}% budget`,
      budget: memBudget,
    },
    {
      key: 'cpu',
      label: 'CPU',
      value: cpu ?? 0,
      text:
        cpu === undefined
          ? 'CPU no data'
          : `CPU ${Math.round(cpu)}% of the ${cpuBudget}% budget`,
      budget: cpuBudget,
    },
    {
      key: 'runners',
      label: 'Runners',
      value: busy,
      max: Math.max(1, total),
      text: `Runners ${busy} of ${total} busy`,
      noLevels: true,
    },
  ];
}

export function LoadMeters({
  m,
  runners,
}: {
  m: Schemas['Machine'];
  runners: readonly Schemas['Runner'][];
}) {
  return <MeterRow meters={metersOf(m, runners)} />;
}
