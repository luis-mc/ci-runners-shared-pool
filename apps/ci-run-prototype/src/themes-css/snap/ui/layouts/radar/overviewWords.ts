// The words of the Radar Overview (CRSP508). The words the console already has are used as they are (the short forms
// of a wait reason, Open, Close, Queued, Running); the others are listed in content.md under "Radar overview words".
import type { GateId, StepId } from './orbitData';

export const WORDS = {
  title: 'The pool as a map',
  view: {
    label: 'View',
    map: 'Map',
    tree: 'Tree',
    table: 'Table',
  },
  live: {
    pause: 'Pause',
    resume: 'Resume',
    paused: 'PAUSED',
    held: 'events waiting',
    saved: 'Minutes saved',
  },
  gatesTitle: 'Gates: where a job waits',
  /** LOOK320: the Radar's bands by state, outside in, and the mark of a waiting job that needs the owner or has waited long. */
  bands: { waiting: 'Waiting', running: 'Running', done: 'Done' },
  stuck: 'stuck',
  /** LOOK320: the DONE ring round crsp: what it is, and one line per finished job. */
  done: {
    list: (n: number) => `Done: ${n} finished ${n === 1 ? 'job' : 'jobs'}, by the machine they ran on`,
    result: {
      success: 'passed',
      failure: 'failed',
      timed_out: 'timed out',
      cancelled: 'cancelled',
      skipped: 'skipped',
    } as Readonly<Record<string, string>>,
    offLegend: 'cancelled or skipped',
    justNow: 'just now',
    minAgo: (n: number) => `${n} min ago`,
    mark: (name: string, repo: string, result: string, ago: string, machine: string) =>
      `${name} (${repo}): ${result}, ended ${ago} on ${machine}`,
    legend: (ok: number, failed: number) =>
      `Done ring, round crsp: each finished job by the machine it ran on, for ${ok} min (failed ${failed} min).`,
  },
  gateWord: 'Gate',
  noJobs: 'none',
  supply: 'Supply tree: what you own',
  demand: 'Demand tree: what asks for work',
  kind: {
    system: 'System',
    machine: 'Machine',
    slot: 'Slot',
    repository: 'Repository',
    job: 'Job',
  },
  columns: { kind: 'Kind', state: 'State', why: 'Why' },
  pane: { title: 'Details', pick: 'Pick a node', open: 'Open', close: 'Reset' },
  facts: {
    load: 'Load',
    slots: 'Slots',
    labels: 'Labels',
    machine: 'Machine',
    repository: 'Repository',
    gate: 'Gate',
    machines: 'Machines',
    jobs: 'Jobs',
    waiting: 'Waiting',
    running: 'Running',
    system: 'System',
  },
  of: 'of',
  overBudget: 'over budget',
  /** LOOK321: the load bar under a machine's name says which load it shows (the one closest to its limit). */
  load: {
    cpu: 'CPU',
    memory: 'Mem',
    cpuShort: 'C',
    memoryShort: 'M',
    cpuLong: 'CPU',
    memoryLong: 'Memory',
    over: 'over',
    unknown: 'Load not reported',
    text: (metric: string, pct: number, over: boolean) => `${metric} ${Math.round(pct)}%${over ? '▲' : ''}`,
    tip: (metric: string, pct: number, limit: number | null, over: boolean) => {
      if (limit === null) return `${metric} ${Math.round(pct)}%, no limit set`;
      const l = Math.round(limit);
      const an = /^(8|11|18)/.test(String(l)) ? 'an' : 'a';
      return `${metric} ${Math.round(pct)}% of ${an} ${l}% limit${over ? ' — over' : ' for crsp'}`;
    },
  },
  machineState: {
    online: 'Taking jobs',
    busy: 'Busy',
    drained: 'Not taking jobs',
    offline: 'Offline',
    paused: 'Paused',
  },
  jobState: { queued: 'waiting', running: 'running' },
  slotFree: 'free',
  slotHeldBy: 'held by',
  board: {
    title: 'Where the jobs are',
    view: { label: 'View', board: 'Board', tree: 'Tree', table: 'Table' },
    status: (running: number, waiting: number, finished: number) =>
      `crsp: ${running} running, ${waiting} waiting, ${finished} finished`,
    jobs: (n: number) => `${n} ${n === 1 ? 'job' : 'jobs'}`,
    more: (n: number) => `+${n}`,
    empty: 'Nothing here',
    columns: { job: 'Job', step: 'Step', update: 'Latest update' },
    joined: 'joined the queue',
    finishedAfter: (result: string | undefined, time: string) =>
      `${result === 'success' ? 'succeeded' : result === 'cancelled' ? 'cancelled' : 'failed'} after ${time}`,
    runningFor: (time: string, machine: string | undefined) =>
      machine ? `running ${time} on ${machine}` : `running ${time}`,
  },
  timeline: {
    title: 'Jobs over time',
    hint: 'Each row is a slot of a machine. Scroll left for the past, right for the forecast.',
    label: 'Jobs of the pool',
    nowAt: (time: string) => `now ${time}`,
    slot: (n: number) => `slot ${n}`,
    waiting: 'waiting',
    legendTitle: 'States',
    states: {
      running: 'running',
      waiting_runner: 'waiting for a runner',
      waiting_room: 'waiting for room',
      reserved: 'reserved',
      forecast: 'forecast',
      no_runner_fits: 'no runner fits',
      timer_ran_out: 'timer ran out',
      done: 'done',
      failed: 'failed',
    },
    keys: 'Left and Right arrows scroll. Home follows now (Auto). End goes to the end of the forecast.',
    showAsTable: 'Show as table',
    columns: {
      slot: 'Slot',
      job: 'Job',
      state: 'State',
      start: 'Start',
      end: 'End or forecast',
    },
    about: (lo: string, hi: string) => `about ${lo} to ${hi}`,
    now: 'now',
    notKnown: 'not known',
  },
  cards: {
    title: 'Machines',
    cli: 'crsp machine list',
    cpu: 'CPU',
    memory: 'Memory',
    notKnown: 'not known',
    of: (used: string, total: string) => `${used} of ${total}`,
    size: (cpus: number, gib: number) => `${cpus} CPU / ${gib} GiB`,
    offline: 'offline',
    notTaking: 'not taking jobs',
    open: 'Open in Pool > Machines',
  },
} as const;

export const GATE_NAMES: Readonly<Record<GateId, string>> = {
  1: 'Labels',
  2: 'Machine',
  3: 'Room',
  4: 'Reservation',
  5: 'Queue order',
  6: 'Slot',
  7: 'Starting',
};

/** What a job needs to pass each gate (the title of a gate button). */
export const GATE_PASSES: Readonly<Record<GateId, string>> = {
  1: 'one runner carries every label of the job',
  2: 'the machine is online, taking jobs and of the job’s system',
  3: 'the job fits the pool size, under the load budget',
  4: 'no bigger job holds the room',
  5: 'its turn by priority and fair share, under the parallel limit',
  6: 'a free slot of the job’s kind',
  7: 'the smallest runner that holds the job starts it',
};

export const STEP_NAMES: Readonly<Record<StepId, string>> = {
  queued: 'Queued',
  finding: 'Finding a runner',
  room: 'Waiting for room',
  starting: 'Starting',
  running: 'Running',
  finished: 'Finished',
};

export const STEP_HINTS: Readonly<Record<StepId, string>> = {
  queued: 'The job has just arrived.',
  finding: 'crsp looks for a runner with the labels, on a machine that takes jobs.',
  room: 'The job waits for room on the machine, for its turn and for a free slot.',
  starting: 'The runner is coming up.',
  running: 'The job is running.',
  finished: 'The job is over.',
};

/** The short form of a wait reason: the console's one-line row words (content.md, One-line row words). */
export const REASON_SHORT: Readonly<Record<string, string>> = {
  free_slot: 'waits for a slot',
  reserved: 'reserved',
  load_over_budget: 'machine load too high',
  no_runner_with_labels: 'no runner with its labels',
  repository_parallel_limit: 'repository limit',
  machine_drained: 'machine not taking jobs',
  load_not_measured: 'load not measured yet',
  paused: 'machine paused',
  on_battery: 'machine on battery',
  over_memory: 'over memory',
  starting: 'starting',
  unknown: 'a runner is starting for it',
};
