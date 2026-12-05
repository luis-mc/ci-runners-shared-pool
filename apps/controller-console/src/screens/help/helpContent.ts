// The words of the Help page (LOOK44, LOOK132), in one place: the parts of the job path (the first-run Overview draws
// them), the terms that carry their own help, and the four tabs. Words are content.md, Help words, Part 4.
// English only. Each answer is one or two short sentences (content.md, Help words).
import type { JobPathGroup, JobPathPart } from '@crsp/ui';

export const PATH_GROUPS: readonly JobPathGroup[] = [
  { id: 'github', label: 'On GitHub' },
  { id: 'pool', label: 'In your pool' },
];

export const PATH_PARTS: readonly JobPathPart[] = [
  { id: 'repository', title: 'Repository', line: 'a GitHub project', group: 'github' },
  { id: 'run', title: 'Run', line: 'one start of a workflow', group: 'github' },
  { id: 'job', title: 'Job', line: 'asks for a runner', group: 'github' },
  { id: 'queue', title: 'Queue', line: 'waits for a slot', group: 'pool' },
  { id: 'slot', title: 'Slot', line: 'room for one job', group: 'pool' },
  { id: 'runner', title: 'Runner', line: 'does the work', group: 'pool' },
  { id: 'machine', title: 'Machine', line: 'your computer', group: 'pool' },
];

/** The terms that carry their own help in the console (the word is the trigger, UX-93): the short answer in the popover and the Help section it links to. */
export const TERMS = {
  slot: {
    term: 'Slots',
    to: '/help?tab=decides#limits',
    answer:
      'Room for one job at a time on a machine. Pool size makes slots: you set memory and CPUs on Pool size, and crsp turns that into slots, the number of jobs that run at once.',
  },
  budget: {
    term: 'Load budget',
    to: '/help?tab=decides#limits',
    answer: 'The most memory and CPU a machine may use for jobs. Over it, new jobs wait.',
  },
  queue: {
    term: 'Queue',
    to: '/help?tab=decides#why-waits',
    answer:
      'Jobs wait in a queue, one for each machine, until a slot is free. The job first in the order takes it (Help, How crsp decides, Order).',
  },
  runnerType: {
    term: 'Runner type',
    to: '/help?tab=decides#images',
    answer:
      'Persistent keeps its tools and caches. Ephemeral is fresh for every job. Linux or Windows is the system, not the type.',
  },
  elsewhere: {
    term: 'Run elsewhere',
    to: '/help?tab=words',
    answer:
      'Another runner runs the job, not your pool, for example a GitHub-hosted runner.',
  },
} as const;

export type TermKey = keyof typeof TERMS;

export const TABS = [
  { id: 'what', label: 'What crsp is' },
  { id: 'decides', label: 'How crsp decides' },
  { id: 'how', label: 'How do I…' },
  { id: 'words', label: 'Words' },
] as const;
export type TabId = (typeof TABS)[number]['id'];

export const HELP_WORDS = {
  lead: 'What crsp is, how it decides where a job goes, and how to do the things you do.',
  tabs: 'Help sections',
  what: {
    title: 'What crsp is',
    text: 'crsp turns your own computers into one shared pool of CI runners for all your repositories. A repository sends a job, the job waits in one line, and crsp gives it to a free machine that can run it. You do not tie a runner to a repository.',
    flow: [
      { title: 'Your repositories', text: 'send jobs when you push' },
      { title: 'The pool', text: 'one line, one set of rules' },
      { title: 'Your machines', text: 'run the jobs, one slot each', end: true },
    ],
    youDo: [
      'Add a machine (Setup > Add a machine).',
      'Add a repository and let crsp change its runs-on line.',
      'Push. Watch the job on Now.',
    ],
    crspDoes: [
      'Makes and registers the runners.',
      'Picks the machine and keeps it under your CPU and memory limits.',
      'Shows each step live, and says why a job waits.',
    ],
  },
  decides: {
    flowTitle: 'Where a job goes',
    flow: [
      { title: '1. The job asks', text: 'The labels in its runs-on line.' },
      {
        title: '2. A machine has them?',
        text: 'No: it waits, "no runner with labels".',
        stop: true,
      },
      { title: '3. A slot is free?', text: 'No: it waits for a slot.', stop: true },
      {
        title: '4. Under the limits?',
        text: 'No: it waits for memory or CPU.',
        stop: true,
      },
      { title: '5. It runs', text: 'On a clean runner. Steps show live.', end: true },
    ],
    why: [
      {
        lead: 'For a slot',
        text: 'every runner that fits is busy. The job first in the order below goes first.',
      },
      {
        lead: 'For memory or CPU',
        text: 'the machine is at your limit (Settings → Pool). It starts the job when another ends.',
      },
      {
        lead: 'For a machine',
        text: 'it restarts or is offline. Doctor shows it with its fix.',
      },
      {
        lead: 'For a label',
        text: 'no machine has all the labels. Fix the runs-on line or add a machine.',
      },
    ],
    images: [
      'One image per system: Linux (Docker), macOS (a Tart VM) and none for native Windows.',
      'crsp finds the tools your workflows install (Node, Go, Xcode) and builds them into the image, so jobs start warm.',
      'Every job starts clean: a new container or VM clone, or a wiped folder.',
    ],
    order: [
      'A job goes first when its repository has the higher priority. Then ready pull requests and the default branch go before other pushes. Then, only with Fair share, the repository with the fewest jobs running. Then the job that waited longest.',
      'Settings → Advanced → Queue order picks the last steps. Oldest first: the longest wait goes first. Shortest first: jobs that usually end fast go ahead of the longest wait. Fair share: each repository gets a turn. The first two steps stay.',
      'A newer push to the same branch cancels the older run, so it frees its place.',
    ],
  },
  how: { title: 'How do I', also: 'Also: ' },
  words: {
    title: 'Words',
    items: [
      {
        id: 'run',
        lead: 'Run',
        text: 'one start of a workflow, for a push or a pull request.',
      },
      { id: 'job', lead: 'Job', text: 'one part of a run; it needs one runner.' },
      { id: 'runner', lead: 'Runner', text: 'the program that takes one job at a time.' },
      { id: 'machine', lead: 'Machine', text: 'a computer in the pool; it has slots.' },
      { id: 'slot', lead: 'Slot', text: 'room for one job on a machine.' },
      {
        id: 'label',
        lead: 'Label',
        text: 'a word in runs-on; a job goes to a runner with all its labels.',
      },
      { id: 'limit', lead: 'Limit', text: 'the share of memory and CPU jobs may use.' },
      { id: 'drain', lead: 'Drain', text: 'let a runner finish its job, then stop it.' },
    ],
  },
} as const;

/** The live wait line of How crsp decides: the counts and the sentence (content.md, How crsp decides). */
export function waitLine(c: {
  total: number;
  slot: number;
  memory: number;
  machine: number;
  labels: number;
}): string {
  return `Right now ${c.total} jobs wait: ${c.slot} for a slot, ${c.memory} for memory, ${c.machine} for a machine that restarts, ${c.labels} with no runner that has its labels.`;
}

/** The Timeout line of Limits: the job timer and the run timer of the pool (`timer-settings`, scheduling R5.99). */
export function timerLine(t: {
  jobMinutes: number;
  runMinutes: number;
  enforce: boolean;
}): string {
  const clocks = `the job timer is ${t.jobMinutes} minutes from its first step, the run timer ${t.runMinutes} minutes from the first job's start.`;
  return t.enforce
    ? `${clocks} A job or run that passes its timer is stopped.`
    : `${clocks} crsp only reports a timer that runs out; it does not stop the job.`;
}

/** The `CRSP_RUNS_ON_<OS>` variable crsp writes on a repository, and the line a routed workflow reads. */
export const runsOnVariable = (os: 'linux' | 'macos'): string =>
  `CRSP_RUNS_ON_${os.toUpperCase()}`;
export const runsOnExpression = (os: 'linux' | 'macos', hosted: string): string =>
  `runs-on: \${{ fromJSON(vars.${runsOnVariable(os)} || '"${hosted}"') }}`;
