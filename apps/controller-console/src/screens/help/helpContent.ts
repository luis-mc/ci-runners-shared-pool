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
    term: 'Load budget',
    to: '/help/limits#budgets',
    answer: 'The most memory and CPU a machine may use for jobs. Over it, new jobs wait.',
  },
  queue: {
    term: 'Queue',
    to: '/help/how-crsp-picks#why-wait',
    answer:
      'Jobs wait in a queue, one for each machine, until a slot is free. The job first in the order takes it (Help, How crsp picks a machine, Order).',
  },
  runnerType: {
    term: 'Runner type',
    to: '/help/runner-kinds#types',
    answer:
      'Persistent keeps its tools and caches. Ephemeral is fresh for every job. Linux or Windows is the system, not the type.',
  },
  elsewhere: {
    term: 'Run elsewhere',
    to: '/help/words',
    answer:
      'Another runner runs the job, not your pool, for example a GitHub-hosted runner.',
  },
} as const;

export type TermKey = keyof typeof TERMS;
