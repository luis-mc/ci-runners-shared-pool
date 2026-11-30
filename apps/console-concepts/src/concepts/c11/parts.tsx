// Concept 11 Tree: small shared parts, glyphs, and the text of a row. Every word comes from the data (`ui`).
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { indexGraph } from '../../graph.ts';
import type { Ui } from '../../data.ts';
import type {
  GateId,
  GraphClock,
  GraphLive,
  GraphNode,
  MachineNode,
  PoolGraph,
  RunnerNode,
  SlotNode,
} from '../../screens.ts';
import { meter, metaOf, runnerOf, type Row } from './model.ts';

export type Tone = 'ok' | 'info' | 'warn' | 'problem' | 'off' | 'time';

export const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
};

// ------------------------------------------------------------------------------------------ live context

export interface LiveValue {
  graph: PoolGraph;
  live: GraphLive;
  fresh: GraphClock['fresh'];
  paused: boolean;
  held: number;
  reduced: boolean;
  toggle: () => void;
}

const LiveContext = createContext<LiveValue | null>(null);

export interface Jump {
  id: string;
  n: number;
}
/** A request from the command line: centre and select this node. */
export const JumpContext = createContext<Jump | null>(null);

export function useLive(): LiveValue {
  const v = useContext(LiveContext);
  if (!v) throw new Error('no live clock');
  return v;
}

/** Holds the clock. The page below is passed as children, so a tick of the clock re-renders only the consumers. */
export function LiveRoot({
  graph,
  useClock,
  children,
}: {
  graph: PoolGraph;
  useClock: (g: PoolGraph) => GraphClock;
  children: ReactNode;
}) {
  const c = useClock(graph);
  const value = useMemo<LiveValue>(
    () => ({
      graph,
      live: c.live,
      fresh: c.fresh,
      paused: c.paused,
      held: c.held,
      reduced: c.reduced,
      toggle: c.toggle,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [graph, c.live, c.fresh, c.paused, c.held, c.reduced],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

// ------------------------------------------------------------------------------------------ media

export function useMedia(query: string): boolean {
  const get = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(query).matches;
  const [on, setOn] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const q = window.matchMedia(query);
    const fn = () => setOn(q.matches);
    fn();
    q.addEventListener('change', fn);
    return () => q.removeEventListener('change', fn);
  }, [query]);
  return on;
}

export function remember(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function keep(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* private window: the page works without it */
  }
}

// ------------------------------------------------------------------------------------------ rows

export interface Cell {
  glyph: string;
  tone: Tone;
  name: string;
  /** Second text, dimmer. */
  meta: string;
  /** The state word. */
  word: string;
  /** For the typeahead and the accessible name. */
  label: string;
  /** A load meter, for a machine. */
  meter?: { bar: string; mark: number; over: boolean; text: string } | undefined;
  /** The labels of a job, with the loose ones marked. */
  labels?: readonly { text: string; loose: boolean }[] | undefined;
  /** Where the job goes, in words (the tree and the table show it inline). */
  to?: { tone: Tone; text: string } | undefined;
  /** The held job of a slot. */
  held?: { id: string; name: string } | undefined;
  faded?: boolean | undefined;
}

export const RESULT_TONE = {
  success: 'ok',
  failure: 'problem',
  cancelled: 'off',
  timed_out: 'problem',
  lost: 'problem',
} as const;

export function machineTone(
  m: MachineNode,
  over: boolean,
  state: MachineNode['state'],
): Tone {
  if (state === 'offline' || over) return 'problem';
  if (state === 'drained' || state === 'paused') return 'warn';
  return state === 'busy' ? 'info' : 'ok';
}

export function describe(row: Row, graph: PoolGraph, live: GraphLive, ui: Ui): Cell {
  const g = ui.graph;
  const idx = indexGraph(graph);
  const node = idx.byId.get(row.id) as GraphNode | undefined;
  const meta = metaOf(graph);
  if (row.kind === 'finished')
    return {
      glyph: GLYPH.ok,
      tone: 'ok',
      name: `${g.jobState.done} ${row.count ?? 0}`,
      meta: '',
      word: '',
      label: `${g.jobState.done} ${row.count ?? 0}`,
      faded: true,
    };
  if (!node)
    return {
      glyph: GLYPH.off,
      tone: 'off',
      name: row.id,
      meta: '',
      word: '',
      label: row.id,
    };
  switch (node.kind) {
    case 'job': {
      const jm = meta.jobs.get(node.id)!;
      const jl = live.jobs[node.id]!;
      const run = `${jm.workflow} #${jm.runId}`;
      const labels = node.labels.map((l) => ({ text: l, loose: meta.loose.has(l) }));
      const tail = jl.machine ? (idx.byId.get(jl.machine)?.name ?? '') : '';
      let tone: Tone = 'off';
      let word: string = g.jobState[jl.state];
      let to: Cell['to'];
      if (jl.state === 'done') {
        tone = jl.result ? RESULT_TONE[jl.result] : 'ok';
        word = jl.result ? g.result[jl.result] : g.jobState.done;
      } else if (jl.state === 'running') {
        tone = 'info';
        const slot = jl.slot
          ? (idx.byId.get(jl.slot) as SlotNode | undefined)
          : undefined;
        to = { tone, text: `${tail}${slot ? ` ${slot.n}` : ''}` };
      } else if (jl.state === 'starting') {
        tone = 'time';
        const slot = jl.slot
          ? (idx.byId.get(jl.slot) as SlotNode | undefined)
          : undefined;
        to = { tone, text: `${tail}${slot ? ` ${slot.n}` : ''}` };
      } else if (jl.state === 'queued') {
        const reason = jl.reason ? graph.gates.reasons[jl.reason] : null;
        tone = jl.gate === 1 ? 'problem' : 'warn';
        word = reason ? reason.short : g.jobState.queued;
        to = {
          tone,
          text: `${jl.gate ?? ''} ${reason?.short ?? ''}${tail ? ` ▸ ${tail}` : ''}${jl.place ? ` #${jl.place}` : ''}`,
        };
      }
      return {
        glyph: GLYPH[tone],
        tone,
        name: node.name,
        meta: run,
        word,
        label: `${node.name}, ${word}`,
        labels,
        to,
        faded: jl.state === 'absent',
      };
    }
    case 'machine': {
      const ml = live.machines[node.id]!;
      const over = ml.overBudget;
      const tone = machineTone(node, over, ml.state);
      const m = meter(ml.load, node.loadBudget);
      const word = over ? g.fold.overBudget : g.machineState[ml.state];
      return {
        glyph: GLYPH[tone],
        tone,
        name: node.name,
        meta: `${ml.slotsUsed}/${node.slots}`,
        word,
        label: `${node.name}, ${word}`,
        meter:
          ml.load === null
            ? undefined
            : { ...m, over, text: `${ml.load}/${node.loadBudget}%` },
        faded: ml.state === 'offline',
      };
    }
    case 'slot': {
      const job = live.slots[node.id];
      const runner = runnerOf(graph, node);
      const rs = runner ? (live.runners[runner.id] as RunnerNode['state']) : null;
      const held = job ? idx.byId.get(job) : undefined;
      const tone: Tone = job ? 'info' : 'off';
      const rword = rs ? g.runnerState[rs] : '';
      return {
        glyph: job ? '■' : '□',
        tone,
        name: `${node.n} ${g.slot.kind[node.slotKind]}`,
        meta: runner ? `${runner.name} ${rword}` : '',
        word: job ? '' : g.slot.free,
        label: `${g.nodeKind.slot} ${node.n}, ${job ? (held?.name ?? '') : g.slot.free}`,
        held: held ? { id: held.id, name: held.name } : undefined,
        faded: rs === 'offline',
      };
    }
    case 'repository': {
      const tone: Tone = node.poolOn ? 'ok' : 'off';
      return {
        glyph: GLYPH[tone],
        tone,
        name: node.name,
        meta: `${node.poolOn ? ui.poolOn : ui.poolOff} · ${ui.priority[node.priority]}${node.parallelLimit ? ` · ${node.parallelLimit}` : ''}`,
        word: g.routing[node.routing],
        label: `${node.name}, ${node.poolOn ? ui.poolOn : ui.poolOff}`,
        faded: !node.poolOn,
      };
    }
    case 'system':
      return {
        glyph: '▾',
        tone: 'off',
        name: node.name,
        meta: `${row.count ?? 0} ${g.fold.machines}`,
        word: '',
        label: node.name,
      };
    case 'pool':
      return {
        glyph: '◆',
        tone: 'ok',
        name: node.name,
        meta: node.label,
        word: '',
        label: node.name,
      };
    default:
      return {
        glyph: GLYPH.off,
        tone: 'off',
        name: node.name,
        meta: '',
        word: '',
        label: node.name,
      };
  }
}

export function GateWord({ gate }: { gate: GateId | null }) {
  return gate ? <span className="c11-gate">{gate}</span> : null;
}
