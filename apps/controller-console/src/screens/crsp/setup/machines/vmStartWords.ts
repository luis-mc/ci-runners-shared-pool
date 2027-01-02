// CRSP928 (CRSP921 prototype, owner D292 to D296): the words of the "Start time" pane on the machine page. They are in
// docs/design-system/next-version/content.md, "Start time on the machine page (CRSP928)". The part names are the Doctor's
// (machine.vm.start), in sentence case.
const STAGE_WORD: Record<string, string> = {
  disk: 'Making the job disk',
  create: 'Creating the VM',
  fence: 'Closing the network',
  boot: 'Booting Windows',
  guest: 'Waiting for the runner service in the VM',
};
export const stageWord = (name: string): string => STAGE_WORD[name] ?? name;

export const VM_START_WORDS = {
  title: 'Start time',
  lead: 'Each Windows job starts its own virtual machine. This is where that wait goes.',
  usual: 'Usual start',
  aim: 'Aim',
  longest: 'Longest part',
  basedOn: 'Read from',
  starts: (n: number) => `the last ${n} ${n === 1 ? 'start' : 'starts'} on this machine`,
  againstAim: 'Against the aim',
  withinAim: 'Within the aim',
  overAim: 'Over the aim',
  /** The usual time is a median; it is read from this many starts at least (runners R6.5). */
  fewBelow: 10,
  few: (n: number) =>
    `Only ${n} ${n === 1 ? 'start' : 'starts'} so far. The usual time firms up from 10 starts.`,
  slow: (part: string) =>
    `Windows jobs start slower than the aim. The longest part is ${part}. The cause is the image, the disk or this machine, so there is nothing to press here.`,
  none: 'No Windows job has started a virtual machine on this machine yet. The times show here after the first one.',
  whereTitle: 'Where the start time goes',
  latestTitle: 'Latest starts',
  started: 'Started',
  job: 'Job',
  repository: 'Repository',
  total: 'Total',
  stageShort: {
    disk: 'Disk',
    create: 'Create',
    fence: 'Network',
    boot: 'Boot',
    guest: 'Runner',
  },
} as const;
