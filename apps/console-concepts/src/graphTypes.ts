// Types of the pool graph (LOOK77): nodes, edges, gates, live events and the state the helper in graph.ts returns.
// The graph is derived from the same demo pool as the screens (data.ts); see POOL-GRAPH.md for the model.
import type { OsKind, Priority, RunnerBackend } from './data.ts';

export type GraphNodeKind =
  | 'pool'
  | 'system'
  | 'machine'
  | 'backend'
  | 'runner'
  | 'slot'
  | 'label'
  | 'repository'
  | 'workflow'
  | 'run'
  | 'job';

export type GraphEdgeKind =
  'contains' | 'carries' | 'wants' | 'holds' | 'needs' | 'ticket';

/** `paused` is a machine the owner stopped; the other four are the states of the demo pool. */
export type GraphMachineState = 'online' | 'busy' | 'drained' | 'offline' | 'paused';
export type RunnerState = 'idle' | 'busy' | 'starting' | 'offline' | 'failed';
export type RunnerSize = 'small' | 'medium' | 'large' | 'xl';
export type RunnerIsolation = 'container' | 'vm' | 'microvm' | 'persistent';
export type GraphJobState = 'absent' | 'queued' | 'starting' | 'running' | 'done';
export type GraphResult = 'success' | 'failure' | 'cancelled' | 'timed_out' | 'lost';
export type SlotKind = 'ci' | 'light' | 'heavy';
export type Routing = 'crsp' | 'hosted' | 'waiting';

/** The seven gates, in the fixed order a job meets them. */
export type GateId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type GateKey =
  'labels' | 'machine' | 'room' | 'reservation' | 'queue_order' | 'slot' | 'runner';

/** Every wait reason of POOL-GRAPH.md. Each belongs to exactly one gate. */
export type GraphReason =
  | 'no_runner_with_labels'
  | 'machine_drained'
  | 'paused'
  | 'on_battery'
  | 'load_over_budget'
  | 'load_not_measured'
  | 'over_memory'
  | 'reserved'
  | 'repository_parallel_limit'
  | 'free_slot'
  | 'starting';

interface NodeBase {
  /** Stable id: a node never changes id or place (rule 7 of POOL-GRAPH.md). */
  id: string;
  name: string;
  /** The parent in its tree (supply or demand), or null for a root. */
  parent: string | null;
  /** Place among siblings; order by identity, never by state. */
  order: number;
}

export interface PoolNode extends NodeBase {
  kind: 'pool';
  /** The one runner label of the pool. */
  label: string;
}
export interface SystemNode extends NodeBase {
  kind: 'system';
  os: OsKind;
  arch: string;
}
export interface MachineNode extends NodeBase {
  kind: 'machine';
  os: OsKind;
  arch: string;
  state: GraphMachineState;
  battery: boolean;
  /** Load now in percent; null when not measured. */
  load: number | null;
  loadBudget: number;
  /** What the pool may use of the machine; null when the pool size is not set. */
  poolSize: { cpus: number; memoryGib: number } | null;
  slots: number;
}
export interface BackendNode extends NodeBase {
  kind: 'backend';
  backend: RunnerBackend;
  present: boolean;
  usable: boolean;
  allowed: boolean;
}
export interface RunnerNode extends NodeBase {
  kind: 'runner';
  persistence: 'persistent' | 'ephemeral';
  backend: RunnerBackend;
  isolation: RunnerIsolation;
  size: RunnerSize | null;
  state: RunnerState;
  managed: boolean;
  labels: readonly string[];
  /** The slot number on its machine this runner usually serves. */
  slot: number;
}
export interface SlotNode extends NodeBase {
  kind: 'slot';
  n: number;
  slotKind: SlotKind;
  /** The job that holds it at the start of the script, or null. */
  job: string | null;
}
export interface LabelNode extends NodeBase {
  kind: 'label';
  /** How many runners carry it. 0 is a wire that ends in the air. */
  carriedBy: number;
  /** How many jobs of the pool and the script ask for it. */
  wantedBy: number;
}
export interface RepositoryNode extends NodeBase {
  kind: 'repository';
  poolOn: boolean;
  leftInstallation: boolean;
  priority: Priority;
  parallelLimit: number | null;
  routing: Routing;
}
export interface WorkflowNode extends NodeBase {
  kind: 'workflow';
}
export interface RunNode extends NodeBase {
  kind: 'run';
  runId: number;
  attempt: number;
}
export interface JobNode extends NodeBase {
  kind: 'job';
  /** The state at time 0 of the script. `absent`: the job appears later, on a `queued` event. */
  state: GraphJobState;
  result: GraphResult | null;
  labels: readonly string[];
  /** The system the job targets, from its labels. */
  target: OsKind | null;
  branch: string;
  /** Queue order: lower first. Null for a job that is not queued at time 0 and never was. */
  queueOrder: number;
  /** True for a job that only the live script brings (not in the screens' job table). */
  scripted: boolean;
}

export type GraphNode =
  | PoolNode
  | SystemNode
  | MachineNode
  | BackendNode
  | RunnerNode
  | SlotNode
  | LabelNode
  | RepositoryNode
  | WorkflowNode
  | RunNode
  | JobNode;

export type NodeOfKind<K extends GraphNodeKind> = Extract<GraphNode, { kind: K }>;

interface EdgeBase {
  /** `kind:from>to` */
  id: string;
  from: string;
  to: string;
}
export interface ContainsEdge extends EdgeBase {
  kind: 'contains';
}
export interface CarriesEdge extends EdgeBase {
  kind: 'carries';
}
export interface WantsEdge extends EdgeBase {
  kind: 'wants';
}
export interface HoldsEdge extends EdgeBase {
  kind: 'holds';
  /** The runner that runs the job in this slot, or null when the slot names none. */
  runner: string | null;
}
export interface NeedsEdge extends EdgeBase {
  kind: 'needs';
}
export interface TicketEdge extends EdgeBase {
  kind: 'ticket';
  /** Place in that machine's line, 1 is first. */
  place: number;
  reason: GraphReason;
  gate: GateId;
}
export type GraphEdge =
  ContainsEdge | CarriesEdge | WantsEdge | HoldsEdge | NeedsEdge | TicketEdge;

/** A gate with its words. */
export interface GateInfo {
  id: GateId;
  key: GateKey;
  /** The column title. */
  name: string;
  /** When a job passes it. */
  passes: string;
  /** The reasons that stop a job here. */
  reasons: readonly GraphReason[];
}

export interface ReasonInfo {
  gate: GateId;
  /** The short word on a wire or a column. */
  short: string;
  /** The full sentence part, like the real console's `waits for a free slot`. */
  long: string;
}

/** The gate that stops a queued job at time 0, and the reason word. */
export interface GateStop {
  job: string;
  gate: GateId;
  reason: GraphReason;
}

// ---------------------------------------------------------------------------------------------- events

interface EventBase {
  /** Seconds in the loop, 0 up to (not including) `graph.loop`. */
  t: number;
}
export type GraphEvent =
  | (EventBase & {
      kind: 'queued';
      job: string;
      reason: GraphReason;
      /** The machine whose line the job joins (its ticket), or null before the label gate. */
      machine: string | null;
    })
  | (EventBase & {
      kind: 'waiting';
      job: string;
      reason: GraphReason;
      machine: string | null;
    })
  | (EventBase & {
      kind: 'started';
      job: string;
      machine: string;
      slot: string;
      runner: string;
    })
  | (EventBase & { kind: 'finished'; job: string; result: GraphResult })
  | (EventBase & { kind: 'load'; machine: string; load: number | null })
  | (EventBase & {
      kind: 'machine';
      machine: string;
      state: GraphMachineState;
      battery: boolean;
    })
  | (EventBase & { kind: 'runner'; runner: string; state: RunnerState });

export type GraphEventKind = GraphEvent['kind'];

// ---------------------------------------------------------------------------------------------- graph

/** Nodes and edges at time 0, and where each queued job is stopped. */
export interface GraphBody {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
  stops: readonly GateStop[];
}

/** The pool graph. `big` is built when first read. */
export interface PoolGraph extends GraphBody {
  gates: {
    order: readonly GateInfo[];
    /** For every queued job of the start: the gate that stops it and the reason. */
    stops: readonly GateStop[];
    reasons: Record<GraphReason, ReasonInfo>;
  };
  /** Length of the looped script in seconds. */
  loop: number;
  /** Minutes saved today at time 0 (the screens' number); the live state adds to it. */
  savedMinutes: number;
  /** About 40 timed events, in time order. */
  events: readonly GraphEvent[];
  /** The 120-machine pool for the folded form: three systems, runners, slots, about 300 jobs. */
  readonly big: GraphBody;
}

// ---------------------------------------------------------------------------------------------- live state

export interface MachineLive {
  state: GraphMachineState;
  battery: boolean;
  load: number | null;
  overBudget: boolean;
  slotsUsed: number;
  /** Queued jobs with a ticket on this machine. */
  tickets: number;
}
export interface JobLive {
  state: GraphJobState;
  result: GraphResult | null;
  /** The reason it is stopped; null when it is not queued. */
  reason: GraphReason | null;
  /** The gate that stops it; null when it is not queued. */
  gate: GateId | null;
  /** The machine of its ticket (queued) or of its slot (starting, running); null before the label gate. */
  machine: string | null;
  /** Place in the machine's line, 1 is first; null without a ticket. */
  place: number | null;
  slot: string | null;
  runner: string | null;
  /** Queue order, lower first (the node's `queueOrder`). */
  order: number;
}
export interface GraphLive {
  /** Second of the last event applied (0 before any). */
  t: number;
  machines: Record<string, MachineLive>;
  runners: Record<string, RunnerState>;
  /** Slot id to the job that holds it, or null when free. */
  slots: Record<string, string | null>;
  jobs: Record<string, JobLive>;
  /** Queued jobs in queue order. */
  queue: readonly string[];
  /** Job ids stopped at each gate. */
  stopped: Record<GateId, readonly string[]>;
  /** The live tickets, as edges. */
  tickets: readonly TicketEdge[];
  /** Minutes saved today, ticking up as jobs finish well. */
  savedMinutes: number;
  /** How many events are applied. */
  applied: number;
}

/** What `useGraphClock` returns. */
export interface GraphClock {
  /** Seconds in the loop that the picture shows. Stands still when paused or under reduced motion. */
  t: number;
  /** The graph state at `t`. Same object until an event changes it. */
  live: GraphLive;
  /** How many full loops have run. */
  loop: number;
  paused: boolean;
  /** True when the user asked for reduced motion: time stands still at a fixed moment, nothing travels. */
  reduced: boolean;
  /** Events that happened while paused and are not shown yet. */
  held: number;
  /** The events that arrived since the last tick (for one token to travel), empty when none. */
  fresh: readonly GraphEvent[];
  pause: () => void;
  resume: () => void;
  toggle: () => void;
}
