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
