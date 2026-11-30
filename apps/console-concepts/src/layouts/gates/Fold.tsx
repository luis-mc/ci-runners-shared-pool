// The folded form of the Gate Board for the 120-machine pool (`graph.big`): one counted node per group that carries
// its worst state, the machine grid (one cell per machine, grouped by system) and a filter. Opens on demand.
import { useMemo, useState } from 'react';
import type { ConceptProps, GateId, JobNode, MachineNode } from '../../screens.ts';
import { shapeOf, reasonGlyph } from './model.ts';

type FoldBy = 'system' | 'repository';

interface Worst {
  glyph: string;
  tone: 'ok' | 'warn' | 'problem';
  rank: number;
}

function machineWorst(m: MachineNode): Worst & { over: boolean } {
  const over = m.load !== null && m.load > m.loadBudget;
  if (m.state === 'offline') return { glyph: '✕', tone: 'problem', rank: 3, over };
  if (over) return { glyph: '✕', tone: 'problem', rank: 3, over };
  if (m.state === 'drained' || m.state === 'paused')
    return { glyph: '◷', tone: 'warn', rank: 2, over };
  return { glyph: '✓', tone: 'ok', rank: 0, over };
}

export function FoldedBoard({
  ui,
  data,
}: {
  ui: ConceptProps['ui'];
  data: ConceptProps['data'];
}) {
  const g = ui.graph;
  const big = data.graph.big;
  const shape = useMemo(() => shapeOf(big), [big]);
  const [by, setBy] = useState<FoldBy>('system');
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [filter, setFilter] = useState('');
  const toggle = (k: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const q = filter.trim().toLowerCase();

  // Jobs stopped at each gate, folded by repository or by the system they ask for.
  const stops = big.stops;
  const sysName = (j: JobNode) =>
    shape.systems.find((s) => s.os === j.target)?.name ?? g.nodeKind.system;
  const gates = data.graph.gates.order.map((gate) => {
    const here = stops.filter((s) => s.gate === gate.id);
    const groups = new Map<
      string,
      { key: string; name: string; ids: string[]; reasons: Set<string> }
    >();
    for (const s of here) {
      const j = shape.byId.get(s.job) as JobNode | undefined;
      if (!j) continue;
      const name = by === 'repository' ? (shape.repoOf(s.job)?.name ?? '') : sysName(j);
      const grp = groups.get(name) ?? {
        key: `${gate.id}:${name}`,
        name,
        ids: [],
        reasons: new Set(),
      };
      grp.ids.push(s.job);
      grp.reasons.add(s.reason);
      groups.set(name, grp);
    }
    return { gate, count: here.length, groups: [...groups.values()] };
  });

  // Machines grouped by system, worst state showing.
  const bySystem = shape.systems.map((s) => {
    const ms = shape.machines.filter((m) => m.parent === s.id);
    const w = ms.map(machineWorst);
    return {
      s,
      ms,
      offline: ms.filter((m) => m.state === 'offline').length,
      over: w.filter((x) => x.over && x.rank === 3).length,
      drained: ms.filter((m) => m.state === 'drained').length,
      worst: w.reduce<Worst | null>((a, b) => (!a || b.rank > a.rank ? b : a), null),
    };
  });

  return (
    <div className="c12-fold">
      <div className="c12-fold__bar">
        <span className="c12-dim">{g.fold.by}</span>
        <div role="group" aria-label={g.fold.by} className="c12-seg">
          {(['system', 'repository'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={by === k}
              onClick={() => setBy(k)}
            >
              {g.fold[k]}
            </button>
          ))}
        </div>
        <label className="c12-find">
          <span className="kit-sr">{g.search.label}</span>
          <span aria-hidden="true">❯</span>
          <input
            type="search"
            value={filter}
            placeholder={g.search.placeholder}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>

      <ol className="c12-fold__gates" aria-label={g.gatesTitle}>
        {gates.map(({ gate, count, groups }) => (
          <li key={gate.id} className="c12-gate" data-n={gate.id}>
            <p className="c12-gate__head c12-gate__head--static">
              <span className="c12-gate__no" aria-hidden="true">
                {gate.id}
              </span>
              <span className="c12-gate__name">{gate.name}</span>
              <span className="c12-gate__count" data-n={count}>
                {count}
              </span>
            </p>
            <ul className="c12-fold__groups">
              {groups.length === 0 ? (
                <li className="c12-gate__none">
                  <span aria-hidden="true">·</span> {g.noJobs}
                </li>
              ) : (
                groups.map((grp) => {
                  const k = grp.key;
                  const isOpen = open.has(k);
                  const reasons = [...grp.reasons];
                  return (
                    <li key={k}>
                      <button
                        type="button"
                        className="c12-fold__node"
                        aria-expanded={isOpen}
                        onClick={() => toggle(k)}
                      >
                        <span className="c12-fold__line">
                          <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span> {grp.name}
                        </span>
                        <span
                          className="c12-fold__meta"
                          data-tone={gate.id === 1 ? 'problem' : 'warn'}
                        >
                          <span aria-hidden="true">
                            {reasonGlyph(reasons[0] as never)}
                          </span>{' '}
                          {grp.ids.length} {g.fold.jobs}
                        </span>
                      </button>
                      {isOpen ? (
                        <ul className="c12-fold__jobs">
                          {grp.ids.slice(0, 12).map((id) => (
                            <li key={id}>{shape.byId.get(id)?.name}</li>
                          ))}
                          {grp.ids.length > 12 ? (
                            <li className="c12-dim">+{grp.ids.length - 12}</li>
                          ) : null}
                        </ul>
                      ) : null}
                    </li>
                  );
                })
              )}
            </ul>
          </li>
        ))}
      </ol>

      <div className="c12-fold__machines">
        {bySystem.map(({ s, ms, offline, over, drained, worst }) => {
          const isOpen = open.has(s.id);
          return (
            <section key={s.id} className="c12-foldsys" data-tone={worst?.tone}>
              <button
                type="button"
                className="c12-fold__node c12-fold__node--sys"
                aria-expanded={isOpen}
                onClick={() => toggle(s.id)}
              >
                <span className="c12-fold__line">
                  <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span>{' '}
                  <strong>{s.name}</strong>
                </span>
                <span className="c12-fold__meta">
                  {ms.length} {g.fold.machines}
                  {offline ? (
                    <span data-tone="problem">
                      {' '}
                      · <span aria-hidden="true">✕</span> {offline}{' '}
                      {g.machineState.offline}
                    </span>
                  ) : null}
                  {over ? (
                    <span data-tone="problem">
                      {' '}
                      · <span aria-hidden="true">✕</span> {over} {g.fold.overBudget}
                    </span>
                  ) : null}
                  {drained ? (
                    <span data-tone="warn">
                      {' '}
                      · <span aria-hidden="true">◷</span> {drained}{' '}
                      {g.machineState.drained}
                    </span>
                  ) : null}
                </span>
              </button>
              <ul className="c12-cells" data-open={isOpen ? 'true' : 'false'}>
                {(isOpen
                  ? ms
                  : ms.filter((m) => machineWorst(m).rank > 0).slice(0, 24)
                ).map((m) => {
                  const w = machineWorst(m);
                  const dim = q && !m.name.toLowerCase().includes(q);
                  return (
                    <li key={m.id}>
                      <span
                        className="c12-cell"
                        tabIndex={0}
                        data-tone={w.tone}
                        data-dim={dim ? 'true' : undefined}
                        role="img"
                        aria-label={`${m.name}, ${w.over ? g.fold.overBudget : g.machineState[m.state]}`}
                        title={`${m.name} · ${w.over ? g.fold.overBudget : g.machineState[m.state]}`}
                      >
                        {w.glyph}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        <p className="c12-legend">
          <span>
            <span aria-hidden="true">✓</span> {g.machineState.online}
          </span>
          <span>
            <span aria-hidden="true">◷</span> {g.machineState.drained}
          </span>
          <span>
            <span aria-hidden="true">✕</span> {g.machineState.offline} ·{' '}
            {g.fold.overBudget}
          </span>
        </p>
      </div>
    </div>
  );
}

export type { GateId };
