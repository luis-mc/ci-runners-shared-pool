// CRSP511 wave 4: the words of the Bulletin pool map (content.md, Bulletin board words: Pool map). The short wait
// reasons are the console's one-line row words (content.md, One-line row words).
import type { GateKey } from './mapModel';

export const MAP_WORDS = {
  title: 'The pool as a map',
  gatesLabel: 'Gates: jobs stopped at each',
  demand: 'Demand tree: what asks for work',
  gatesTitle: 'Gates: where a job waits',
  supply: 'Supply tree: what you own',
  details: 'Details',
  /** LOOK276 (D512): the fold under the step tabs and the words of a row that opens in place. */
  howTitle: 'How a job finds a runner',
  openJob: 'Open job page',
  openMachine: 'Open machine page',
  run: 'Run',
  state: 'State',
  where: 'Runner',
  time: 'Time',
  waiting: 'waiting',
  runningFor: 'running',
  ranFor: 'ran',
  slot: 'slot',
  free: 'free',
  kind: { persistent: 'Persistent', ephemeral: 'Ephemeral' } as Record<string, string>,
  offline: 'offline',
  machines: (n: number) => (n === 1 ? '1 machine' : `${n} machines`),
  os: { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as Record<string, string>,
  gates: {
    labels: { name: 'Labels', passes: 'one runner carries every label of the job' },
    machine: {
      name: 'Machine',
      passes: 'the machine is online, taking jobs and of the job’s system',
    },
    room: { name: 'Room', passes: 'the job fits the pool size, under the load budget' },
    reservation: { name: 'Reservation', passes: 'no bigger job holds the room' },
    queue_order: {
      name: 'Queue order',
      passes: 'its turn by priority and fair share, under the parallel limit',
    },
    slot: { name: 'Slot', passes: 'a free slot of the job’s kind' },
    runner: {
      name: 'Runner',
      passes: 'the smallest runner that holds the job starts it',
    },
  } satisfies Record<GateKey, { name: string; passes: string }>,
  reasons: {
    free_slot: 'waits for a slot',
    load_over_budget: 'machine load too high',
    no_runner_with_labels: 'no runner with its labels',
    repository_parallel_limit: 'repository limit',
    machine_drained: 'machine not taking jobs',
    load_not_measured: 'load not measured yet',
    paused: 'machine paused',
    on_battery: 'machine on battery',
    unknown: 'reason not known yet',
    reserved: 'reserved',
    over_memory: 'over memory',
    starting: 'starting',
    running: 'running',
  } as Record<string, string>,
};

/** CRSP552: the Runner body adds one word, the label of the folded health sections. */
export const RUNNER_WORDS = { health: 'Health and job stats' } as const;
