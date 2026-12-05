// LOOK141: named demo states for the pages that were restored (Doctor, Header, Now > History, Analytics). A preset is
// `?preset=<id>`: it sets the simulated second (like the timeline presets in sim.tsx) and turns some demo flags on.
// `?problem=<a,b>` still works and adds flags. Demo data only; it never calls a controller.

export interface DemoPreset {
  id: string;
  /** The second of the simulated timeline. */
  t: number;
  flags: readonly string[];
  note: string;
  /** LOOK153: the page the preset opens when the address is `/?preset=<id>`: a problem preset opens its element. */
  open?: string;
}

export const DEMO_PRESETS: readonly DemoPreset[] = [
  {
    id: 'doctor-problems',
    t: 290,
    flags: ['docker', 'webhook', 'service', 'update'],
    note: 'Doctor with Docker down, a failing webhook, the runner service banner and an update line',
    open: '/setup/machines/gameroompc',
  },
  {
    id: 'doctor-disk',
    t: 310,
    flags: ['disk'],
    note: 'Doctor with the Linux server disk nearly full',
    open: '/setup/machines/linuxsrv',
  },
  {
    id: 'doctor-ready-review',
    t: 290,
    flags: ['docker', 'ready=ready-to-review'],
    note: 'Get this machine ready, on its Review step',
    open: '/setup/machines/gameroompc',
  },
  {
    id: 'doctor-ready-running',
    t: 290,
    flags: ['docker', 'ready=running'],
    note: 'Get this machine ready, installing',
    open: '/setup/machines/gameroompc',
  },
  {
    id: 'doctor-ready-failed',
    t: 290,
    flags: ['docker', 'ready=failed'],
    note: 'Get this machine ready, stopped on a failed step',
    open: '/setup/machines/gameroompc',
  },
  {
    id: 'doctor-ready-done',
    t: 290,
    flags: ['docker', 'ready=done'],
    note: 'Get this machine ready, done',
    open: '/setup/machines/gameroompc',
  },
  {
    id: 'doctor-leftovers',
    t: 255,
    flags: ['leftovers'],
    note: 'Doctor with the leftovers confirm open',
    open: '/setup/machines/linuxsrv',
  },
  {
    id: 'setup-hub',
    t: 290,
    flags: ['docker', 'webhook'],
    note: 'Setup hub: Repositories and Machines boxes with their problems, Pool settings',
    open: '/setup',
  },
  {
    id: 'setup-repositories',
    t: 290,
    flags: [],
    note: 'Setup > Repositories with padevia on Needs you',
    open: '/setup/repositories',
  },
  {
    id: 'setup-repository-problem',
    t: 290,
    flags: [],
    note: 'One repository (padevia) with its problem and Fix',
    open: '/setup/repositories/luis-mc/padevia',
  },
  {
    id: 'setup-repository-machine',
    t: 560,
    flags: [],
    note: 'A repository that waits for the one Mac: the problem links the machine',
    open: '/setup/repositories/luis-mc/moobable',
  },
  {
    id: 'setup-machines',
    t: 310,
    flags: ['disk', 'docker'],
    note: 'Setup > Machines with the machines that need you first',
    open: '/setup/machines',
  },
  {
    id: 'setup-machine-problem',
    t: 310,
    flags: ['disk', 'runners'],
    note: 'One machine (Linux server) with a disk problem and a runner problem',
    open: '/setup/machines/linuxsrv',
  },
  {
    id: 'setup-runner-problem',
    t: 290,
    flags: ['service'],
    note: 'One runner (Windows build box, native-1) whose service did not start',
    open: '/setup/machines/winbuild/runners/native-1',
  },
  {
    id: 'setup-github-problem',
    t: 290,
    flags: ['webhook'],
    note: 'GitHub App page with a webhook that does not answer',
    open: '/setup/github',
  },
  {
    id: 'now-queue',
    t: 560,
    flags: [],
    note: 'Now with place in line and expected start on each waiting job (Mac queue)',
  },
  {
    id: 'history',
    t: 330,
    flags: [],
    note: 'Now > History: search, filters, group by, CSV',
  },
  {
    id: 'history-filtered',
    t: 330,
    flags: ['history=failed'],
    note: 'Now > History with the failed filter on and grouped by repository',
  },
  {
    id: 'analytics-tests',
    t: 330,
    flags: [],
    note: 'Analytics with its Tests and Guardrails tables',
  },
  {
    id: 'suggestion-review',
    t: 330,
    flags: ['review=cache-node'],
    note: 'Suggestions with the review (now, after) open on one suggestion',
  },
];

const q = new URLSearchParams(window.location.search);
const preset = DEMO_PRESETS.find((p) => p.id === q.get('preset'));

/** The second the preset opens at, when `?preset=` names one of these. */
export const DEMO_T: number | undefined = preset?.t;

/** The page a preset opens at `/` (LOOK153), when `?preset=` names one that has one. */
export const DEMO_OPEN: string | undefined = preset?.open;

const FLAGS: readonly string[] = [
  ...(preset?.flags ?? []),
  ...(q.get('problem') ?? '').split(',').filter(Boolean),
  ...(q.get('show') ?? '').split(',').filter(Boolean),
];

/** Whether a demo flag is on (`docker`, `disk`, `webhook`, `service`, `update`, `leftovers`). */
export const demoOn = (name: string): boolean => FLAGS.includes(name);

/** The value of a `name=value` flag (`ready=running`, `history=failed`), or ''. */
export function demoValue(name: string): string {
  const hit = FLAGS.find((f) => f.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : '';
}
