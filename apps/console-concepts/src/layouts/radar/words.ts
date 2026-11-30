// Orbit: the one line every view writes for a node (glyph, tone, state word, why), from the data words only.
import type { Ui } from '../../data.ts';
import type {
  GateId,
  GraphLive,
  GraphNode,
  GraphReason,
  LabelNode,
  PoolGraph,
} from '../../graphTypes.ts';
import { jobFacts, machineFacts, runnerFacts, GATE_GLYPH } from './model.ts';
import type { Tone } from './model.ts';

export interface NodeLine {
  id: string;
  kind: GraphNode['kind'];
  glyph: string;
  tone: Tone;
  kindWord: string;
  name: string;
  /** The state as a word. */
  state: string;
  /** Why it waits, or what is notable; null when nothing. */
  why: string | null;
  gate: GateId | null;
}

/** The labels of a job that no runner carries. */
export function looseLabels(graph: PoolGraph, labels: readonly string[]): string[] {
  const carried = new Map(
    graph.nodes
      .filter((n): n is LabelNode => n.kind === 'label')
      .map((n) => [n.name, n.carriedBy]),
  );
  return labels.filter((l) => (carried.get(l) ?? 1) === 0);
}

export function gateName(graph: PoolGraph, gate: GateId): string {
  return graph.gates.order.find((g) => g.id === gate)?.name ?? '';
}

export function reasonWords(graph: PoolGraph, reason: GraphReason): string {
  return graph.gates.reasons[reason].short;
}

export function describe(
  ui: Ui,
  graph: PoolGraph,
  live: GraphLive,
  n: GraphNode,
): NodeLine {
  const g = ui.graph;
  const base = {
    id: n.id,
    kind: n.kind,
    kindWord: g.nodeKind[n.kind],
    name: n.name,
    gate: null,
  };
  switch (n.kind) {
    case 'machine': {
      const f = machineFacts(n, live);
      const l = live.machines[n.id];
      const over = l?.overBudget ? ui.overBudget : null;
      return {
        ...base,
        ...f,
        state: g.machineState[l?.state ?? n.state],
        why: [over, l?.battery ? g.battery : null].filter(Boolean).join(' · ') || null,
      };
    }
    case 'runner': {
      const f = runnerFacts(n, live);
      return {
        ...base,
        ...f,
        state: g.runnerState[live.runners[n.id] ?? n.state],
        why: null,
      };
    }
    case 'slot': {
      const job = live.slots[n.id] ?? null;
      const held = job ? graph.nodes.find((x) => x.id === job)?.name : null;
      return {
        ...base,
        glyph: job ? '■' : '□',
        tone: job ? 'info' : 'off',
        state: job ? `${g.slot.heldBy} ${held ?? job}` : g.slot.free,
        why: g.slot.kind[n.slotKind],
      };
    }
    case 'label': {
      const loose = n.carriedBy === 0 && n.wantedBy > 0;
      return {
        ...base,
        glyph: loose ? '⊘' : '◇',
        tone: loose ? 'problem' : 'ok',
        state: `${g.carriedBy} ${n.carriedBy} · ${g.wantedBy} ${n.wantedBy}`,
        why: loose ? g.looseLabel : null,
      };
    }
    case 'repository':
      return {
        ...base,
        glyph: n.poolOn ? '●' : '○',
        tone: n.poolOn ? 'ok' : 'off',
        state: n.poolOn ? ui.poolOn : ui.poolOff,
        why: null,
      };
    case 'job': {
      const j = live.jobs[n.id];
      const f = jobFacts(n, live);
      const state = j ? g.jobState[j.state] : g.jobState.absent;
      const result = j?.state === 'done' && j.result ? ` ${g.result[j.result]}` : '';
      let why: string | null = null;
      if (j?.state === 'queued' && j.gate && j.reason) {
        const loose = j.gate === 1 ? looseLabels(graph, n.labels) : [];
        why = `${g.gateWord} ${j.gate} ${gateName(graph, j.gate)} · ${reasonWords(graph, j.reason)}${
          loose.length > 0 ? ` · ${loose.join(', ')}: ${g.looseLabel}` : ''
        }`;
      }
      return {
        ...base,
        glyph: f.glyph,
        tone: f.tone,
        state: `${state}${result}`,
        why,
        gate: j?.state === 'queued' ? j.gate : null,
      };
    }
    default:
      return { ...base, glyph: '◦', tone: 'off', state: '', why: null };
  }
}

export { GATE_GLYPH };

/** What a person may type to reach a node: the kind word and the name, as the command line takes it. */
export function nodeKey(ui: Ui, n: GraphNode): string {
  return `${ui.graph.nodeKind[n.kind]} ${n.name}`.toLowerCase();
}
