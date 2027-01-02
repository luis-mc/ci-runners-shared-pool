// The terms that carry their own help in the console (LOOK44, UX-93; CRSP740: they link to the topics of Help). The
// word is the trigger; each term has a short answer and the Help topic it links to. English only (content.md, Help words).
export const TERMS = {
  slot: {
    term: 'Slots',
    to: '/help/limits#slots',
    answer:
      'Room for one job at a time on a machine. Pool size makes slots: you set memory and CPUs on Pool size, and crsp turns that into slots, the number of jobs that run at once.',
  },
  budget: {
    term: 'CI budget',
    to: '/help/limits#budgets',
    answer:
      'The CPUs and GB of a machine that jobs may use, for example 10 of 16 CPUs and 24 of 32 GB. At the limit, new jobs wait.',
  },
  queue: {
    term: 'Queue',
    to: '/help/how-crsp-picks#why-wait',
    answer:
      'Jobs wait in a queue, one for each machine, until a slot is free. The job first in the order takes it (Help, How crsp picks a machine, Order).',
  },
  runnerType: {
    term: 'How jobs run',
    to: '/help/runner-kinds#types',
    answer:
      'Linux jobs run in a fresh container each time. Windows and macOS jobs run on a persistent runner, cleaned between jobs. There is no type to pick.',
  },
  elsewhere: {
    term: 'Run elsewhere',
    to: '/help/words',
    answer:
      'Another runner runs the job, not your pool, for example a GitHub-hosted runner.',
  },
} as const;

export type TermKey = keyof typeof TERMS;
