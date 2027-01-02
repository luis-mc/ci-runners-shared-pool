// CRSP500: the one source of the words of the budget and slot fields, shared by Machines (CI budget and slots) and
// Settings, Budgets. The words are listed in docs/design-system/next-version/content.md ("Budget and slot words").
// LOOK372 (owner D646): a machine's CI budget shows and is edited in CPUs and GB of that machine ("Jobs may use 10 of
// 16 CPUs and 24 of 32 GB"), never as a percent. The controller still stores shares; these helpers turn them round.
import type { Schemas } from '../api/api';

type Machine = Schemas['Machine'];

export const BUDGET_WORDS = {
  name: 'CI budget',
  capName: 'CPU cap while someone uses the computer',
  capHelp: 'The most CPU the runner processes may use. The CI budget stays as it is.',
  capUnsupported: 'Not supported on macOS yet. Jobs may use all the CPU of the budget.',
  section: 'CI budget and jobs at once',
  sentence: (cpus: number, totalCpus: number, gb: number, totalGb: number) =>
    `Jobs may use ${cpus} of ${totalCpus} CPUs and ${gb} of ${totalGb} GB.`,
  recommended: (what: string) => `Recommended: ${what}.`,
  newMachine:
    "A new machine's CI budget is set on its own page, in CPUs and GB. Until crsp has measured the machine's own use for 24 hours, new jobs keep to 2 CPUs and 4 GB.",
  memory: {
    label: 'Memory for jobs',
    help: (total: number) =>
      `How many of the ${total} GB of this machine jobs may use. At the limit, new jobs wait.`,
    unit: (total: number) => ` of ${total} GB`,
    range: (total: number) => `Memory for jobs must be from 1 to ${total} GB.`,
  },
  cpu: {
    label: 'CPUs for jobs',
    help: (total: number) =>
      `How many of the ${total} CPUs of this machine jobs may use. At the limit, new jobs wait.`,
    unit: (total: number) => ` of ${total} CPUs`,
    range: (total: number) => `CPUs for jobs must be from 1 to ${total}.`,
  },
  slots: {
    label: 'Job slots',
    help: 'How many jobs run at once. When every slot is busy, new jobs wait.',
  },
  /** LOOK394 (D718, D721): the most jobs of one system at once; the jobs of every system share the one budget above. */
  limit: {
    label: (system: string, wsl: boolean) =>
      `${system} jobs${wsl ? ' (WSL 2)' : ''} at once`,
    help: (system: string) =>
      `The most ${system} jobs that run together. They share the CI budget above with every other job; nothing is reserved for ${system}.`,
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

/** The CI budget in CPUs and GB of the machine. */
export function budgetInUnits(m: Machine): { cpus: number; gb: number } {
  const t = budgetTotals(m);
  return {
    cpus: Math.round((t.cpus * m.settings.budget_cpu_pct) / 100),
    gb: Math.round((t.gb * m.settings.budget_memory_pct) / 100),
  };
}

/** A count of CPUs or GB as the share the controller stores (1 to 100). */
export const shareOf = (value: number, total: number): number =>
  total > 0 ? Math.min(100, Math.max(1, Math.round((value / total) * 100))) : 100;

/** "Jobs may use 14 of 24 CPUs and 109 of 128 GB", or the short "14 of 24 CPUs, 109 of 128 GB" of a list cell. */
export function budgetText(m: Machine, short = false): string {
  const t = budgetTotals(m);
  const b = budgetInUnits(m);
  if (t.cpus === 0 || t.gb === 0) return 'not known yet';
  return short
    ? `${b.cpus} of ${t.cpus} CPUs, ${b.gb} of ${t.gb} GB`
    : BUDGET_WORDS.sentence(b.cpus, t.cpus, b.gb, t.gb).replace(/\.$/, '');
}
