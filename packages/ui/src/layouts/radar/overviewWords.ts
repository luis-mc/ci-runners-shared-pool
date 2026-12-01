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
  gatesTitle: 'Gates: where a job waits',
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
  pane: { title: 'Details', pick: 'Pick a node', open: 'Open', close: 'Close' },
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
    status: (running: number, waiting: number) =>
      `crsp: ${running} running, ${waiting} waiting`,
    jobs: (n: number) => `${n} ${n === 1 ? 'job' : 'jobs'}`,
    more: (n: number) => `+${n}`,
    empty: 'Nothing here',
    columns: { job: 'Job', step: 'Step', update: 'Latest update' },
    joined: 'joined the queue',
    runningFor: (time: string, machine: string | undefined) =>
      machine ? `running ${time} on ${machine}` : `running ${time}`,
  },
} as const;

export const GATE_NAMES: Readonly<Record<GateId, string>> = {
  1: 'Labels',
  2: 'Machine',
  3: 'Room',
  4: 'Reservation',
  5: 'Queue order',
  6: 'Slot',
  7: 'Runner',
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
  unknown: 'reason not known yet',
};
