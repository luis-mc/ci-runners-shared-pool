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
    open: '/pool/configuration/machines/gameroompc',
  },
  {
    id: 'doctor-disk',
    t: 310,
    flags: ['disk'],
    note: 'Doctor with the Linux server disk nearly full',
    open: '/pool/configuration/machines/linuxsrv',
  },
  {
    id: 'doctor-ready-review',
    t: 290,
    flags: ['docker', 'ready=ready-to-review'],
    note: 'Get this machine ready, on its Review step',
    open: '/pool/configuration/machines/gameroompc',
  },
  {
    id: 'doctor-ready-running',
    t: 290,
    flags: ['docker', 'ready=running'],
    note: 'Get this machine ready, installing',
    open: '/pool/configuration/machines/gameroompc',
  },
  {
    id: 'doctor-ready-failed',
    t: 290,
    flags: ['docker', 'ready=failed'],
    note: 'Get this machine ready, stopped on a failed step',
    open: '/pool/configuration/machines/gameroompc',
  },
  {
    id: 'doctor-ready-done',
    t: 290,
    flags: ['docker', 'ready=done'],
    note: 'Get this machine ready, done',
    open: '/pool/configuration/machines/gameroompc',
  },
  {
    id: 'doctor-leftovers',
    t: 255,
    flags: ['leftovers'],
    note: 'Doctor with the leftovers confirm open',
    open: '/pool/configuration/machines/linuxsrv',
  },
  {
    id: 'setup-shared',
    t: 290,
    flags: ['docker', 'webhook'],
    note: 'Setup > Shared services: cloud connectors, image registry, images, GitHub App',
    open: '/pool/shared',
  },
  {
    id: 'setup-repositories',
    t: 290,
    flags: [],
    note: 'Setup > Repositories with padevia on Needs you',
    open: '/pool/repositories',
  },
  {
    id: 'setup-repository-problem',
    t: 290,
    flags: [],
    note: 'One repository (padevia) with its problem and Fix',
    open: '/pool/repositories/luis-mc/padevia',
  },
  {
    id: 'setup-repository-machine',
    t: 560,
    flags: [],
    note: 'A repository that waits for the one Mac: the problem links the machine',
    open: '/pool/repositories/luis-mc/moobable',
  },
  {
    id: 'setup-pool',
    t: 310,
    flags: ['disk', 'docker'],
    note: 'Setup > Pool configuration with the machines that need you first, runners and slots, sizes, Add runners',
    open: '/pool/configuration',
  },
  {
    id: 'setup-machine-problem',
    t: 310,
    flags: ['disk', 'runners'],
    note: 'One machine (Linux server) with a disk problem and a runner problem',
    open: '/pool/configuration/machines/linuxsrv',
  },
  {
    id: 'setup-runner-problem',
    t: 290,
    flags: ['service'],
    note: 'One runner (Windows build box, native-1) whose service did not start',
    open: '/pool/configuration/machines/winbuild/runners/native-1',
  },
  {
    id: 'setup-sizes',
    t: 290,
    flags: [],
    note: 'Setup > Pool configuration > Sizes and backends',
    open: '/pool/configuration/sizes',
  },
  {
    id: 'setup-registry',
    t: 290,
    flags: [],
    note: 'Setup > Shared services > Images, its Images tab',
    open: '/pool/configuration/images',
  },
  {
    id: 'setup-registry-problem',
    t: 290,
    flags: ['registry=problem'],
    note: 'Images with a failed scan, a critical finding and the custom budget near full',
    open: '/pool/configuration/images',
  },
  {
    id: 'setup-registry-empty',
    t: 290,
    flags: ['registry=empty'],
    note: 'Images before any image was pushed',
    open: '/pool/configuration/images',
  },
  {
    id: 'setup-registry-many',
    t: 290,
    flags: ['registry=many'],
    note: 'Images with 44 images',
    open: '/pool/configuration/images',
  },
  {
    id: 'setup-registry-cleaning',
    t: 290,
    flags: ['registry=cleaning'],
    note: 'Images while a cleanup runs (read-only)',
    open: '/pool/configuration/images',
  },
  {
    id: 'setup-registry-viewer',
    t: 290,
    flags: ['viewer'],
    note: 'Images as a viewer: every action locked with its reason',
    open: '/pool/configuration/images',
  },
  {
    id: 'setup-images',
    t: 290,
    flags: [],
    note: 'Setup > Shared services > Images',
    open: '/pool/configuration/images',
  },
  {
    id: 'setup-cloud',
    t: 290,
    flags: [],
    note: 'Setup > Shared services > Cloud connectors',
    open: '/pool/configuration/cloud',
  },
  {
    id: 'setup-github-problem',
    t: 290,
    flags: ['webhook'],
    note: 'GitHub App page with a webhook that does not answer',
    open: '/pool/configuration/github',
  },
  {
    id: 'setup-github-empty',
    t: 290,
    flags: ['github=empty'],
    note: 'GitHub App page with no repository yet',
    open: '/pool/configuration/github',
  },
  {
    id: 'setup-github-app-problem',
    t: 290,
    flags: ['github=problem', 'webhook'],
    note: 'GitHub App with a webhook that does not answer, a missing permission and failed deliveries',
    open: '/pool/configuration/github',
  },
  {
    id: 'setup-images-problem',
    t: 290,
    flags: ['images=problem'],
    note: 'Images with a failed macOS build and Build again',
    open: '/pool/configuration/images',
  },
  {
    id: 'setup-images-many',
    t: 290,
    flags: ['images=many'],
    note: 'Images with 28 builds',
    open: '/pool/configuration/images',
  },
  {
    id: 'setup-cloud-on',
    t: 290,
    flags: ['cloud=on'],
    note: 'Cloud connectors on, with money used and jobs sent away',
    open: '/pool/configuration/cloud',
  },
  {
    id: 'setup-cloud-problem',
    t: 290,
    flags: ['cloud=problem'],
    note: 'Cloud connectors near the monthly limit',
    open: '/pool/configuration/cloud',
  },
  {
    id: 'setup-services-viewer',
    t: 290,
    flags: ['viewer'],
    note: 'Images, GitHub App and Cloud connectors as a viewer: every action locked',
    open: '/pool/configuration/images',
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
