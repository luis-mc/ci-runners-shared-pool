// Walks graph.events through the helper and asserts the script is consistent with the nodes. Run:
// node --experimental-strip-types scripts/graph-check.mts
import { data } from '../src/data.ts';
import { applyEvent, graphAt, indexGraph, initialLive, slotMachine } from '../src/graph.ts';

const g = data.graph;
const idx = indexGraph(g);
const errors: string[] = [];
const fail = (m: string) => errors.push(m);

// events name existing nodes of the right kind
const need = (id: string, kind: string, ctx: string) => {
  const n = idx.byId.get(id);
  if (!n || n.kind !== kind) fail(`${ctx}: no ${kind} ${id}`);
};
let last = -1;
for (const [i, e] of g.events.entries()) {
  const ctx = `event ${i} (t=${e.t} ${e.kind})`;
  if (e.t < last) fail(`${ctx}: out of time order`);
  if (e.t < 0 || e.t >= g.loop) fail(`${ctx}: outside the loop`);
  last = e.t;
  if ('job' in e) need(e.job, 'job', ctx);
  if ('machine' in e && e.machine) need(e.machine, 'machine', ctx);
  if (e.kind === 'started') {
    need(e.slot, 'slot', ctx);
    need(e.runner, 'runner', ctx);
    if (slotMachine(e.slot) !== e.machine) fail(`${ctx}: slot not on machine`);
    if (idx.byId.get(e.runner)?.parent !== e.machine) fail(`${ctx}: runner not on machine`);
  }
  if (e.kind === 'runner') need(e.runner, 'runner', ctx);
}

// every edge ends on nodes; every node has a known parent
for (const e of g.edges) {
  if (!idx.byId.has(e.from) || !idx.byId.has(e.to)) fail(`edge ${e.id}: missing end`);
}
for (const n of g.nodes) if (n.parent && !idx.byId.has(n.parent)) fail(`node ${n.id}: parent missing`);

// walk the script
let live = initialLive(g);
const seen = new Set<string>();
const check = (label: string) => {
  for (const [id, j] of Object.entries(live.jobs)) {
    if (j.state === 'queued') {
      if (!j.gate || !j.reason) fail(`${label}: queued ${id} has no gate or reason`);
      else {
        const stops = Object.entries(live.stopped).filter(([, ids]) => ids.includes(id));
        if (stops.length !== 1) fail(`${label}: queued ${id} stopped at ${stops.length} gates`);
        if (g.gates.reasons[j.reason].gate !== j.gate) fail(`${label}: ${id} reason/gate differ`);
        seen.add(j.reason);
      }
      if (j.reason === 'no_runner_with_labels' && j.machine) fail(`${label}: ${id} has a ticket before gate 1`);
      if (j.reason !== 'no_runner_with_labels' && !j.machine) fail(`${label}: ${id} has no ticket`);
      if (j.machine) {
        const m = live.machines[j.machine]!;
        const r = j.reason;
        if (r === 'machine_drained' && m.state !== 'drained') fail(`${label}: ${id} drained but ${j.machine} ${m.state}`);
        if (r === 'paused' && m.state !== 'paused') fail(`${label}: ${id} paused but ${j.machine} ${m.state}`);
        if (r === 'on_battery' && !m.battery) fail(`${label}: ${id} on_battery but not`);
        if (r === 'load_over_budget' && !m.overBudget) fail(`${label}: ${id} over budget but ${j.machine} is not`);
        if (r === 'load_not_measured' && m.load !== null) fail(`${label}: ${id} not measured but load ${m.load}`);
        if (['free_slot', 'starting', 'reserved', 'over_memory', 'repository_parallel_limit'].includes(r!) && (m.state === 'drained' || m.state === 'paused' || m.state === 'offline' || m.battery))
          fail(`${label}: ${id} ${r} on a machine that is ${m.state}`);
      }
    } else if (j.gate || j.reason) fail(`${label}: ${id} not queued but has gate`);
    if (j.state === 'running' || j.state === 'starting') {
      if (!j.slot || live.slots[j.slot] !== id) fail(`${label}: ${id} running but slot ${j.slot} holds ${live.slots[j.slot!]}`);
    }
  }
  for (const [s, job] of Object.entries(live.slots)) {
    if (job && live.jobs[job]?.slot !== s) fail(`${label}: slot ${s} holds ${job} which disagrees`);
    if (job && !['running', 'starting'].includes(live.jobs[job]?.state ?? '')) fail(`${label}: slot ${s} holds ${job} not running`);
  }
  for (const [m, st] of Object.entries(live.machines)) {
    if (st.slotsUsed > (idx.byId.get(m) as { slots: number }).slots) fail(`${label}: ${m} over its slots`);
  }
};
check('t=0');
for (const e of g.events) {
  const before = live;
  try {
    // queued/waiting/started preconditions
    if (e.kind === 'queued' && before.jobs[e.job]!.state !== 'absent') fail(`t=${e.t}: queued ${e.job} already ${before.jobs[e.job]!.state}`);
    if (e.kind === 'waiting' && before.jobs[e.job]!.state !== 'queued') fail(`t=${e.t}: waiting ${e.job} not queued`);
    if (e.kind === 'started') {
      if (before.jobs[e.job]!.state !== 'queued' && before.jobs[e.job]!.state !== 'starting') fail(`t=${e.t}: started ${e.job} not queued`);
      const h = before.slots[e.slot];
      if (h && h !== e.job) fail(`t=${e.t}: slot ${e.slot} held by ${h}`);
      if (before.runners[e.runner] === 'offline' || before.runners[e.runner] === 'failed') fail(`t=${e.t}: runner ${e.runner} ${before.runners[e.runner]}`);
    }
    if (e.kind === 'finished' && !['running', 'starting'].includes(before.jobs[e.job]!.state)) fail(`t=${e.t}: finished ${e.job} not running`);
    live = applyEvent(g, live, e);
  } catch (err) {
    fail(`t=${e.t} ${e.kind}: ${(err as Error).message}`);
  }
  const next = g.events[g.events.indexOf(e) + 1];
  if (!next || next.t !== e.t) check(`t=${e.t}`);
}
// the helper agrees with a replay
const end = graphAt(g, g.loop - 0.001);
if (JSON.stringify(end.jobs) !== JSON.stringify(live.jobs)) fail('graphAt differs from the replay');
// big is the same at every read
if (g.big !== g.big) fail('big changes');

// every wait reason appears: in the events or at the start
for (const s of g.gates.stops) seen.add(s.reason);
for (const r of Object.keys(g.gates.reasons)) if (!seen.has(r as never)) fail(`reason ${r} never appears`);
// a label wanted and carried by no runner
if (!g.nodes.some((n) => n.kind === 'label' && n.carriedBy === 0 && n.wantedBy > 0)) fail('no loose label');
// every initially queued job has exactly one stop
const queued0 = g.nodes.filter((n) => n.kind === 'job' && n.state === 'queued');
for (const n of queued0) if (g.gates.stops.filter((s) => s.job === n.id).length !== 1) fail(`stop count ${n.id}`);
if (queued0.length !== g.gates.stops.length) fail('stops vs queued jobs');

const count = <T extends { kind: string }>(l: readonly T[]) => {
  const c: Record<string, number> = {};
  for (const x of l) c[x.kind] = (c[x.kind] ?? 0) + 1;
  return c;
};
console.log('events', g.events.length, 'of', g.loop, 's');
console.log('nodes', g.nodes.length, JSON.stringify(count(g.nodes)));
console.log('edges', g.edges.length, JSON.stringify(count(g.edges)));
console.log('big nodes', g.big.nodes.length, JSON.stringify(count(g.big.nodes)));
console.log('big edges', g.big.edges.length, JSON.stringify(count(g.big.edges)));
console.log('reasons seen', [...seen].sort().join(' '));
if (errors.length) {
  console.error(`FAIL\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log('graph-check: ok');
