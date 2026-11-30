// Tree: the folded form of the big pool (graph.big): machines grouped by system, size or repository, the worst state
// of each group showing. Round-two code, unchanged; it reads the shared clock of the parts.
import { useMemo, useState } from 'react';
import type { Ui } from '../../data.ts';
import { indexGraph } from '../../graph.ts';
import { GLYPH, type Tone } from '../../parts/PoolTree/cells.tsx';
import { machineWorst, worstOf, type Worst } from '../../parts/PoolTree/model.ts';
import { useLive, type PartEnv } from '../../parts/live.tsx';
import type { MachineNode, PoolGraph } from '../../screens.ts';

type P = Pick<PartEnv, 'data' | 'ui' | 'href'>;

type FoldBy = 'system' | 'size' | 'repository';

interface Group {
  id: string;
  name: string;
  machines: MachineNode[];
  jobs: number;
  worst: Worst;
  over: number;
  offline: number;
}

const SIZE_ORDER = ['small', 'medium', 'large', 'xl'] as const;

function groupBig(graph: PoolGraph, by: FoldBy, ui: Ui): Group[] {
  const big = graph.big;
  const idx = indexGraph(big);
  const machines = big.nodes.filter((n): n is MachineNode => n.kind === 'machine');
  const machineOfJob = new Map<string, string>();
  for (const e of big.edges) {
    if (e.kind === 'ticket') machineOfJob.set(e.from, e.to);
    if (e.kind === 'holds') machineOfJob.set(e.to, e.from.replace(/-s\d+$/, ''));
  }
  const jobsOfMachine = new Map<string, number>();
  for (const m of machineOfJob.values())
    jobsOfMachine.set(m, (jobsOfMachine.get(m) ?? 0) + 1);
  const groups = new Map<string, Group>();
  const touch = (id: string, name: string) => {
    let gr = groups.get(id);
    if (!gr) {
      gr = { id, name, machines: [], jobs: 0, worst: 'online', over: 0, offline: 0 };
      groups.set(id, gr);
    }
    return gr;
  };
  const add = (gr: Group, m: MachineNode) => {
    gr.machines.push(m);
    gr.jobs += jobsOfMachine.get(m.id) ?? 0;
    const w = machineWorst(m);
    gr.worst = worstOf(gr.worst, w);
    if (w === 'over') gr.over += 1;
    if (w === 'offline') gr.offline += 1;
  };
  if (by === 'system') {
    for (const m of machines) {
      const sys = m.parent ? idx.byId.get(m.parent) : undefined;
      add(touch(sys?.id ?? 'none', sys?.name ?? ''), m);
    }
  } else if (by === 'size') {
    for (const m of machines) {
      const sizes = (idx.children.get(m.id) ?? [])
        .filter((n) => n.kind === 'runner')
        .map((n) => (n.kind === 'runner' ? n.size : null));
      let top = -1;
      for (const s of sizes) if (s) top = Math.max(top, SIZE_ORDER.indexOf(s));
      const key = top < 0 ? 'none' : SIZE_ORDER[top]!;
      add(
        touch(key, top < 0 ? '—' : ui.graph.size[key as (typeof SIZE_ORDER)[number]]),
        m,
      );
    }
  } else {
    // by repository: a machine belongs to the repository that holds most of its jobs
    const repoOfJob = metaRepo(big);
    const best = new Map<string, Map<string, number>>();
    for (const [job, m] of machineOfJob) {
      const r = repoOfJob.get(job);
      if (!r) continue;
      const per = best.get(m) ?? new Map<string, number>();
      per.set(r, (per.get(r) ?? 0) + 1);
      best.set(m, per);
    }
    for (const m of machines) {
      const per = best.get(m.id);
      const top = per
        ? [...per.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
        : undefined;
      const repo = top ? idx.byId.get(top) : undefined;
      add(touch(repo?.id ?? 'none', repo?.name ?? '—'), m);
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function metaRepo(body: PoolGraph['big']): Map<string, string> {
  const idx = indexGraph(body);
  const out = new Map<string, string>();
  for (const n of body.nodes) {
    if (n.kind !== 'job') continue;
    const run = n.parent ? idx.byId.get(n.parent) : undefined;
    const wf = run?.parent ? idx.byId.get(run.parent) : undefined;
    if (wf?.parent) out.set(n.id, wf.parent);
  }
  return out;
}

const WORST_TONE: Record<Worst, Tone> = {
  offline: 'problem',
  over: 'problem',
  drained: 'warn',
  busy: 'info',
  online: 'ok',
};

export function FoldedPool({ p, id }: { p: P; id: string }) {
  const { ui } = p;
  const g = ui.graph;
  const { graph } = useLive();
  const [by, setBy] = useState<FoldBy>('system');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const groups = useMemo(() => groupBig(graph, by, ui), [graph, by, ui]);
  const big = graph.big;
  const total = big.nodes.filter((n) => n.kind === 'machine').length;
  const jobs = big.nodes.filter((n) => n.kind === 'job').length;
  const word = (w: Worst) =>
    w === 'over'
      ? g.fold.overBudget
      : w === 'offline'
        ? g.machineState.offline
        : w === 'drained'
          ? g.machineState.drained
          : w === 'busy'
            ? g.machineState.busy
            : g.machineState.online;
  return (
    <section className="c11-fold" aria-labelledby={`${id}-h`}>
      <header className="c11-map__bar">
        <h2 id={`${id}-h`} className="c11-map__title">
          <span aria-hidden="true">├─ </span>
          {g.fold.folded}{' '}
          <span className="c11-dim">
            {total} {g.fold.machines} · {jobs} {g.fold.jobs}
          </span>
        </h2>
        <div role="group" aria-label={g.fold.by} className="c11-seg">
          {(['system', 'size', 'repository'] as const).map((b) => (
            <button
              key={b}
              type="button"
              className="c11-seg__b"
              aria-pressed={by === b}
              onClick={() => setBy(b)}
            >
              {g.fold[b]}
            </button>
          ))}
        </div>
      </header>
      <ul className="c11-groups">
        {groups.map((gr) => {
          const isOpen = open[`${by}:${gr.id}`] ?? false;
          const tone = WORST_TONE[gr.worst];
          return (
            <li key={gr.id} className="c11-group" data-tone={tone}>
              <button
                type="button"
                className="c11-group__head"
                aria-expanded={isOpen}
                onClick={() => setOpen((o) => ({ ...o, [`${by}:${gr.id}`]: !isOpen }))}
              >
                <span aria-hidden="true" className="c11-caret">
                  {isOpen ? '▾' : '▸'}
                </span>
                <span className="c11-name">{gr.name}</span>
                <span className="c11-meta">
                  {gr.machines.length} {g.fold.machines} · {gr.jobs} {g.fold.jobs}
                </span>
                <span className="c11-word" data-tone={tone}>
                  <span aria-hidden="true">{GLYPH[tone]}</span> {g.fold.worst}:{' '}
                  {word(gr.worst)}
                  {gr.over > 0 ? ` · ${gr.over} ${g.fold.overBudget}` : ''}
                  {gr.offline > 0 ? ` · ${gr.offline} ${g.machineState.offline}` : ''}
                </span>
                <span className="c11-dim c11-group__open">
                  {isOpen ? g.pane.close : g.fold.open}
                </span>
              </button>
              {isOpen ? (
                <ul className="c11-cells">
                  {gr.machines.map((m) => {
                    const w = machineWorst(m);
                    const t = WORST_TONE[w];
                    return (
                      <li key={m.id} data-tone={t} title={`${m.name}: ${word(w)}`}>
                        <span aria-hidden="true">{GLYPH[t]}</span> {m.name}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
