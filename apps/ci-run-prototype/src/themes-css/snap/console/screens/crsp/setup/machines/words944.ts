// CRSP944: the words of the disk block, the machine facts and the WSL memory pane. Listed in the CRSP944 report; they go to
// content.md before the console port.
export const DISK_WORDS = {
  title: 'Disk used by crsp',
  table: 'Disk used by crsp',
  colGroup: 'Group',
  colUsed: 'Used',
  group: {
    work: 'Work areas',
    caches: 'Caches',
    images: 'Images and build cache',
    jobs: 'Docker jobs',
    containers: 'Containers',
  } as Record<string, string>,
  total: 'All of crsp',
  other: 'Not made by crsp',
  usedOf: (used: string, limit: string) => `${used} of ${limit}`,
  usedNoLimit: (used: string) => `${used}, no limit`,
  keep: (s: string) => `crsp keeps ${s} free.`,
  split: 'Docker split',
  colPart: 'Part',
  parts: (ours: string, other: string) => `crsp ${ours}, not crsp ${other}`,
  part: {
    images: 'Images',
    build_cache: 'Build cache',
    containers: 'Containers',
    volumes: 'Volumes',
  } as Record<string, string>,
  repos: 'By repository',
  reposSummary: (n: number) => `${n} repositories`,
  colRepo: 'Repository',
  repoHolds: (work: string, cache: string) => `work area ${work}, cache ${cache}`,
  clear: 'Clear the cache of this repository',
  clearing: 'Clearing',
  clearShort: 'Clear cache',
  readAt: (t: string) => `Docker sizes read ${t}. They are read when no job runs.`,
  low: (free: string) => `New jobs wait: the disk has ${free} free; a job needs 10 GB.`,
  homeFull: (repo: string, size: string) =>
    `New jobs of ${repo} wait: its work area holds ${size}; the limit is 10 GB. It is emptied when its running jobs end.`,
  unknown: 'New jobs wait: crsp could not read the free disk three times in a row.',
  seeDisk: 'See the disk',
};
export const VM_WORDS = {
  name: 'Virtual machine',
  yes: (host: string) => `Yes, ${host}`,
  wsl: 'No. Linux jobs run in WSL 2',
  no: 'No',
  lastBoot: 'Last boot',
};
export const WSL_WORDS = {
  title: 'WSL memory cap',
  none: (gb: number) => `WSL may use ${gb} GB. No change is proposed.`,
  hidden: (gb: number, until: string) =>
    `WSL may use ${gb} GB. The proposal is hidden until ${until}.`,
  ask: (now: number, need: number, windows: number, next: number) =>
    `WSL may use ${now} GB. In the last 7 days it needed ${need} GB, and Windows needs ${windows} GB. Change the limit to ${next} GB?`,
  restart: 'WSL and Docker restart once, when no job runs.',
  stops: (names: string) => `These containers are not crsp's and stop too: ${names}.`,
  reclaim: 'The same approval sets autoMemoryReclaim to gradual.',
  approve: 'Approve',
  approving: 'Approving',
  notNow: 'Not now',
  withdraw: 'Withdraw the approval',
  again: 'Propose again',
  waiting: (next: number, jobs: number, until: string) =>
    `Approved: ${next} GB. Waiting until no job runs (${jobs} running now). The approval ends ${until}.`,
  applying: (next: number) =>
    `Restarting WSL to set the limit to ${next} GB. This machine takes no new jobs until it is back.`,
  done: (now: number, before: number) =>
    `WSL may now use ${now} GB (was ${before} GB), read back after the restart.`,
  doneReclaim: (before: string) => `autoMemoryReclaim is gradual (was ${before}).`,
  who: (by: string, at: string) => `Approved by ${by} ${at}.`,
  applied: (at: string) => `Applied ${at}.`,
  failed: (why: string, now: number) =>
    `The limit was not changed. ${why} The old .wslconfig was put back. WSL keeps ${now} GB; it reads the file at its next restart.`,
  jobArrived: (until: string) =>
    `Stopped: a job arrived before WSL restarted. Nothing was changed. crsp tries again when no job runs, until ${until}.`,
  expired: (at: string) =>
    `The approval ended ${at} before the machine was idle. Nothing was changed.`,
  sliderNote:
    'A new memory share only proposes a WSL limit. You approve it under WSL memory cap.',
  see: 'See WSL memory cap',
  steps: [
    'Back up .wslconfig',
    'Write the new limit',
    'Restart WSL and Docker',
    'Read the limit back',
  ],
};
