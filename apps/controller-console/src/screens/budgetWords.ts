import type { Schemas } from '../api/api';

type Machine = Schemas['Machine'];

// CRSP500: the one source of the words of the budget and slot fields, shared by Machines (Budget and slots) and
// Settings, Budgets. The words are listed in docs/design-system/next-version/content.md ("Budget and slot words").
export const BUDGET_WORDS = {
  memory: {
    label: 'Memory budget',
    help: 'The share of memory that jobs may use. At the limit, new jobs wait.',
  },
  cpu: {
    label: 'CPU budget',
    help: 'The share of processor time that jobs may use. At the limit, new jobs wait.',
  },
  slots: {
    label: 'Job slots',
    help: 'How many jobs run at once. When every slot is busy, new jobs wait.',
  },
  gate: {
    label: 'Longest wait for a slot',
    help: 'The longest a job waits for a free slot, in minutes. Never more than 2.',
    unit: ' min',
  },
} as const;

const GIB = 2 ** 30;

/** The machine's own CPUs and GB. */
export function budgetTotals(m: Machine): { cpus: number; gb: number } {
  return {
    cpus: m.facts?.cores ?? 0,
    gb: Math.round((m.facts?.memory_bytes ?? 0) / GIB),
  };
}

/** LOOK372 (owner D646): the CI budget in CPUs and GB of the machine; the controller still stores shares. */
export function budgetInUnits(m: Machine): { cpus: number; gb: number } {
  const t = budgetTotals(m);
  return {
    cpus: Math.round((t.cpus * m.settings.budget_cpu_pct) / 100),
    gb: Math.round((t.gb * m.settings.budget_memory_pct) / 100),
  };
}

/** The short "14 of 24 CPUs, 109 of 128 GB" of a list cell. */
export function budgetText(m: Machine): string {
  const t = budgetTotals(m);
  const b = budgetInUnits(m);
  if (t.cpus === 0 || t.gb === 0) return 'not known yet';
  return `${b.cpus} of ${t.cpus} CPUs, ${b.gb} of ${t.gb} GB`;
}
