// Pure helpers over the pool graph (LOOK77): the state of the graph at a time of the looped script, and a small
// index. No React, no words. `graphAt(graph, t)` replays the events up to `t` over the state at time 0.
import type {
  GateId,
  GraphBody,
  GraphEdge,
  GraphEvent,
  GraphLive,
  GraphNode,
  GraphNodeKind,
  JobLive,
  MachineLive,
  NodeOfKind,
  PoolGraph,
  TicketEdge,
} from './graphTypes.ts';

/** The moment shown when the user asks for reduced motion: time stands still here. */
export const REDUCED_AT = 30;

export interface GraphIndex {
  byId: ReadonlyMap<string, GraphNode>;
  /** Tree children by parent id, in `order`. */
  children: ReadonlyMap<string, readonly GraphNode[]>;
  from: ReadonlyMap<string, readonly GraphEdge[]>;
  to: ReadonlyMap<string, readonly GraphEdge[]>;
}

const indexCache = new WeakMap<GraphBody, GraphIndex>();

/** Look-ups over a graph body: node by id, children of a node, edges from and to a node. Cached. */
export function indexGraph(body: GraphBody): GraphIndex {
  const hit = indexCache.get(body);
  if (hit) return hit;
  const byId = new Map<string, GraphNode>(body.nodes.map((n) => [n.id, n]));
  const children = new Map<string, GraphNode[]>();
  for (const n of body.nodes)
    if (n.parent) children.set(n.parent, [...(children.get(n.parent) ?? []), n]);
  for (const list of children.values()) list.sort((a, b) => a.order - b.order);
  const from = new Map<string, GraphEdge[]>();
  const to = new Map<string, GraphEdge[]>();
  for (const e of body.edges) {
    from.set(e.from, [...(from.get(e.from) ?? []), e]);
    to.set(e.to, [...(to.get(e.to) ?? []), e]);
  }
  const index = { byId, children, from, to };
  indexCache.set(body, index);
  return index;
}

/** The nodes of one kind, in graph order. */
export function nodesOf<K extends GraphNodeKind>(
  body: GraphBody,
  kind: K,
): NodeOfKind<K>[] {
  return body.nodes.filter((n): n is NodeOfKind<K> => n.kind === kind);
}

// ---------------------------------------------------------------------------------------------- live state

const GATES: readonly GateId[] = [1, 2, 3, 4, 5, 6, 7];

const clone = (l: GraphLive): GraphLive => ({
  ...l,
  machines: Object.fromEntries(Object.entries(l.machines).map(([k, v]) => [k, { ...v }])),
  runners: { ...l.runners },
  slots: { ...l.slots },
  jobs: Object.fromEntries(Object.entries(l.jobs).map(([k, v]) => [k, { ...v }])),
});

/** Fill in what follows from the rest: queue, places, tickets, stops, slots used, busy or online. */
function derive(graph: PoolGraph, l: GraphLive): GraphLive {
  const queue = Object.entries(l.jobs)
    .filter(([, j]) => j.state === 'queued')
    .sort((a, b) => a[1].order - b[1].order)
    .map(([id]) => id);
  const line: Record<string, number> = {};
  const tickets: TicketEdge[] = [];
  const stopped: Record<GateId, string[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    7: [],
  };
  for (const id of queue) {
    const j = l.jobs[id]!;
    j.place = null;
    if (j.gate) stopped[j.gate].push(id);
    if (j.machine && j.reason && j.gate) {
      line[j.machine] = (line[j.machine] ?? 0) + 1;
      j.place = line[j.machine]!;
      tickets.push({
        kind: 'ticket',
        id: `ticket:${id}>${j.machine}`,
        from: id,
        to: j.machine,
        place: j.place,
        reason: j.reason,
        gate: j.gate,
      });
    }
  }
  for (const [id, m] of Object.entries(l.machines)) {
    m.slotsUsed = Object.entries(l.slots).filter(
      ([s, job]) => job && s.startsWith(`${id}-s`),
    ).length;
    m.tickets = tickets.filter((t) => t.to === id).length;
    if (m.state === 'online' || m.state === 'busy')
      m.state = m.slotsUsed > 0 ? 'busy' : 'online';
  }
  l.queue = queue;
  l.tickets = tickets;
  l.stopped = stopped;
  void graph;
  return l;
}

/** The state at time 0, before any event. */
export function initialLive(graph: PoolGraph): GraphLive {
  const idx = indexGraph(graph);
  const machines: Record<string, MachineLive> = {};
  const runners: GraphLive['runners'] = {};
  const slots: GraphLive['slots'] = {};
  const jobs: Record<string, JobLive> = {};
  const stopOf = new Map(graph.stops.map((s) => [s.job, s]));
  for (const n of graph.nodes) {
    if (n.kind === 'machine')
      machines[n.id] = {
        state: n.state,
        battery: n.battery,
        load: n.load,
        overBudget: n.load !== null && n.load > n.loadBudget,
        slotsUsed: 0,
        tickets: 0,
      };
    else if (n.kind === 'runner') runners[n.id] = n.state;
    else if (n.kind === 'slot') slots[n.id] = n.job;
    else if (n.kind === 'job') {
      const stop = stopOf.get(n.id);
      const ticket = (idx.from.get(n.id) ?? []).find((e) => e.kind === 'ticket');
      const held = (idx.to.get(n.id) ?? []).find((e) => e.kind === 'holds');
      jobs[n.id] = {
        state: n.state,
        result: n.result,
        reason: stop?.reason ?? null,
        gate: stop?.gate ?? null,
        machine: ticket ? ticket.to : held ? slotMachine(held.from) : null,
        place: null,
        slot: held ? held.from : null,
        runner: held && held.kind === 'holds' ? held.runner : null,
        order: n.queueOrder,
      };
    }
  }
  return derive(graph, {
    t: 0,
    machines,
    runners,
    slots,
    jobs,
    queue: [],
    stopped: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] },
    tickets: [],
    savedMinutes: graph.savedMinutes,
    applied: 0,
  });
}

/** The machine id of a slot id (`<machine>-s<n>`). */
export function slotMachine(slot: string): string {
  return slot.replace(/-s\d+$/, '');
}

/** Minutes saved by one job that succeeds, for the counter that ticks. */
export const MINUTES_PER_JOB = 3;

/** Apply one event. Pure: returns a new state. An event that names a missing node throws. */
export function applyEvent(graph: PoolGraph, from: GraphLive, e: GraphEvent): GraphLive {
  const l = clone(from);
  const gateOf = (r: keyof PoolGraph['gates']['reasons']) => graph.gates.reasons[r].gate;
  const job = (id: string) => {
    const j = l.jobs[id];
    if (!j) throw new Error(`no job ${id}`);
    return j;
  };
  const machine = (id: string) => {
    const m = l.machines[id];
    if (!m) throw new Error(`no machine ${id}`);
    return m;
  };
  switch (e.kind) {
    case 'queued':
    case 'waiting': {
      const j = job(e.job);
      if (e.machine) machine(e.machine);
      j.state = 'queued';
      j.reason = e.reason;
      j.gate = gateOf(e.reason);
      j.machine = e.machine;
      break;
    }
    case 'started': {
      const j = job(e.job);
      machine(e.machine);
      if (!(e.slot in l.slots)) throw new Error(`no slot ${e.slot}`);
      if (!(e.runner in l.runners)) throw new Error(`no runner ${e.runner}`);
      j.state = 'running';
      j.reason = null;
      j.gate = null;
      j.place = null;
      j.machine = e.machine;
      j.slot = e.slot;
      j.runner = e.runner;
      l.slots[e.slot] = e.job;
      l.runners[e.runner] = 'busy';
      break;
    }
    case 'finished': {
      const j = job(e.job);
      if (j.slot) l.slots[j.slot] = null;
      if (j.runner && l.runners[j.runner] === 'busy') l.runners[j.runner] = 'idle';
      j.state = 'done';
      j.result = e.result;
      j.reason = null;
      j.gate = null;
      j.slot = null;
      j.runner = null;
      if (e.result === 'success') l.savedMinutes += MINUTES_PER_JOB;
      break;
    }
    case 'load': {
      const m = machine(e.machine);
      const n = graph.nodes.find((x) => x.id === e.machine);
      m.load = e.load;
      m.overBudget = n?.kind === 'machine' && e.load !== null && e.load > n.loadBudget;
      break;
    }
    case 'machine': {
      const m = machine(e.machine);
      const wasOffline = m.state === 'offline';
      m.state = e.state;
      m.battery = e.battery;
      for (const n of graph.nodes) {
        if (n.kind !== 'runner' || n.parent !== e.machine) continue;
        if (e.state === 'offline') l.runners[n.id] = 'offline';
        else if (wasOffline && l.runners[n.id] === 'offline') l.runners[n.id] = 'idle';
      }
      break;
    }
    case 'runner': {
      if (!(e.runner in l.runners)) throw new Error(`no runner ${e.runner}`);
      l.runners[e.runner] = e.state;
      break;
    }
  }
  l.applied += 1;
  return derive(graph, l);
}

/** The first `n` events applied over the state at time 0. */
export function liveAfter(graph: PoolGraph, n: number): GraphLive {
  let l = initialLive(graph);
  for (const e of graph.events.slice(0, n)) l = applyEvent(graph, l, e);
  return l;
}

/** How many events have happened by time `t` (an event at exactly `t` counts). */
export function eventsBy(graph: PoolGraph, t: number): number {
  let n = 0;
  while (n < graph.events.length && graph.events[n]!.t <= t) n += 1;
  return n;
}

/** The state of the graph at time `t` (seconds, taken modulo the loop). */
export function graphAt(graph: PoolGraph, t: number): GraphLive {
  const at = ((t % graph.loop) + graph.loop) % graph.loop;
  return { ...liveAfter(graph, eventsBy(graph, at)), t: at };
}

/** The events in the half-open span (from, to], wrapping past the end of the loop. */
export function eventsBetween(graph: PoolGraph, from: number, to: number): GraphEvent[] {
  const a = ((from % graph.loop) + graph.loop) % graph.loop;
  const b = ((to % graph.loop) + graph.loop) % graph.loop;
  if (to - from >= graph.loop) return [...graph.events];
  if (a <= b) return graph.events.filter((e) => e.t > a && e.t <= b);
  return graph.events.filter((e) => e.t > a || e.t <= b);
}

export const GATE_IDS = GATES;
