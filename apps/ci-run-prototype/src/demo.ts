// LOOK141: named demo states for the pages that were restored (Doctor, Header, Now > History, Analytics). A preset is
// `?preset=<id>`: it sets the simulated second (like the timeline presets in sim.tsx) and turns some demo flags on.
// `?problem=<a,b>` still works and adds flags. Demo data only; it never calls a controller.

export interface DemoPreset {
  id: string;
  /** The second of the simulated timeline. */
  t: number;
  flags: readonly string[];
  note: string;
}

export const DEMO_PRESETS: readonly DemoPreset[] = [
  {
    id: 'doctor-problems',
    t: 290,
    flags: ['docker', 'webhook', 'service', 'update'],
    note: 'Doctor with Docker down, a failing webhook, the runner service banner and an update line',
  },
  {
    id: 'doctor-disk',
    t: 310,
    flags: ['disk'],
    note: 'Doctor with the Linux server disk nearly full',
  },
  {
    id: 'doctor-ready-review',
    t: 290,
    flags: ['docker', 'ready=ready-to-review'],
    note: 'Get this machine ready, on its Review step',
  },
  {
    id: 'doctor-ready-running',
    t: 290,
    flags: ['docker', 'ready=running'],
    note: 'Get this machine ready, installing',
  },
  {
    id: 'doctor-ready-failed',
    t: 290,
    flags: ['docker', 'ready=failed'],
    note: 'Get this machine ready, stopped on a failed step',
  },
  {
    id: 'doctor-ready-done',
    t: 290,
    flags: ['docker', 'ready=done'],
    note: 'Get this machine ready, done',
  },
  {
    id: 'doctor-leftovers',
    t: 255,
    flags: ['leftovers'],
    note: 'Doctor with the leftovers confirm open',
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
