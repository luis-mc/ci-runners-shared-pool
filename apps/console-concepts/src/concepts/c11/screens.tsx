// Concept 11 Tree: the eight screens. Overview and Pool lead with the map. Every other screen shows the local piece
// of the map for its subject, then the real sections of its page (the shared plain bodies, restyled by style.css).
import { Link } from 'react-router-dom';
import { SCREEN_BODIES } from '../../baseline/Screens.tsx';
import { indexGraph } from '../../graph.ts';
import type { ConceptProps, RunnerNode } from '../../screens.ts';
import { FoldedPool, TreeMap } from './map.tsx';
import { GLYPH, useLive } from './parts.tsx';
import { poolRows, type Scope } from './model.ts';
import { TreeList } from './tree.tsx';
import { describe } from './parts.tsx';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

const POOL_SCOPE: Scope = { kind: 'all' };
const WORK_SCOPE: Scope = { kind: 'all' };

// ------------------------------------------------------------------------------------------ needs you

function NeedsYou({ p }: { p: P }) {
  const { data, ui, href } = p;
  const items = data.needsYou;
  return (
    <section
      className="c11-needs"
      aria-labelledby="c11-needs-h"
      data-empty={items.length === 0 ? 'true' : undefined}
    >
      <h2 id="c11-needs-h" className="c11-needs__h">
        <span aria-hidden="true">{GLYPH.warn}</span> {ui.shell.needsYou}{' '}
        <span className="c11-count">{items.length}</span>
      </h2>
      {items.length === 0 ? (
        <p className="c11-dim">{ui.empty.needsYou}</p>
      ) : (
        <ul className="c11-needs__list">
          {items.map((n) => (
            <li key={n.id}>
              <span className="c11-needs__t">{n.text}</span>
              <Link className="c11-btn c11-btn--primary" to={href(n.screen)}>
                {n.action} <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ------------------------------------------------------------------------------------------ repositories

/** Repositories to labels to runners: the demand side meets the supply side at the label. */
function RepoLabels({ p }: { p: P }) {
  const { ui } = p;
  const g = ui.graph;
  const { graph } = useLive();
  const idx = indexGraph(graph);
  const repos = graph.nodes
    .filter((n) => n.kind === 'repository')
    .sort((a, b) => a.order - b.order);
  const labelNodes = graph.nodes.filter((n) => n.kind === 'label');
  const runners = graph.nodes.filter((n): n is RunnerNode => n.kind === 'runner');
  const wanted = useMemo(() => {
    const out = new Map<string, Set<string>>();
    const repoOfJob = new Map<string, string>();
    for (const n of graph.nodes) {
      if (n.kind !== 'job') continue;
      const run = n.parent ? idx.byId.get(n.parent) : undefined;
      const wf = run?.parent ? idx.byId.get(run.parent) : undefined;
      if (wf?.parent) repoOfJob.set(n.id, wf.parent);
    }
    for (const e of graph.edges) {
      if (e.kind !== 'wants') continue;
      const r = repoOfJob.get(e.from);
      if (!r) continue;
      const s = out.get(r) ?? new Set<string>();
      s.add(e.to);
      out.set(r, s);
    }
    return out;
  }, [graph, idx]);
  return (
    <section className="c11-local" aria-labelledby="c11-rl-h">
      <h2 id="c11-rl-h" className="c11-map__title">
        <span aria-hidden="true">┌─ </span>
        {g.nodeKind.repository} <span aria-hidden="true">▸</span> {g.nodeKind.label}{' '}
        <span aria-hidden="true">▸</span> {g.nodeKind.runner}
      </h2>
      <ul className="c11-rl">
        {repos.map((r) => {
          const ls = labelNodes.filter((l) => wanted.get(r.id)?.has(l.id));
          return (
            <li
              key={r.id}
              className="c11-rl__repo"
              data-off={r.kind === 'repository' && !r.poolOn ? 'true' : undefined}
            >
              <p className="c11-rl__name">
                <span aria-hidden="true">
                  {r.kind === 'repository' && r.poolOn ? GLYPH.ok : GLYPH.off}
                </span>{' '}
                <strong>{r.name}</strong>{' '}
                <span className="c11-dim">
                  {r.kind === 'repository' ? (r.poolOn ? ui.poolOn : ui.poolOff) : ''}
                </span>
              </p>
              {ls.length === 0 ? null : (
                <ul>
                  {ls.map((l, i) => {
                    const carriers = runners.filter((x) => x.labels.includes(l.name));
                    const byMachine = new Map<string, number>();
                    for (const c of carriers)
                      byMachine.set(
                        c.parent ?? '',
                        (byMachine.get(c.parent ?? '') ?? 0) + 1,
                      );
                    const loose = carriers.length === 0;
                    return (
                      <li key={l.id} data-loose={loose ? 'true' : undefined}>
                        <span aria-hidden="true" className="c11-guide">
                          {i === ls.length - 1 ? '└─ ' : '├─ '}
                        </span>
                        <span className="c11-lab" data-loose={loose ? 'true' : undefined}>
                          {l.name}
                        </span>{' '}
                        <span aria-hidden="true">{loose ? '──✕' : '──▸'}</span>{' '}
                        {loose ? (
                          <span className="c11-loose">
                            <span aria-hidden="true">{GLYPH.problem} </span>
                            {g.looseLabel}
                          </span>
                        ) : (
                          <span className="c11-dim">
                            {g.carriedBy} {carriers.length}:{' '}
                            {[...byMachine.entries()]
                              .map(([m, n]) => `${idx.byId.get(m)?.name ?? m} ×${n}`)
                              .join(', ')}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------------------------------ suggestions

function suggestionMarks(p: P): Record<string, string> {
  const { data, ui } = p;
  void ui;
  const out: Record<string, string> = {};
  const add = (id: string, text: string) => {
    out[id] = out[id] ? `${out[id]} ${text}` : text;
  };
  for (const s of data.suggestions.rows) {
    const repo = data.graph.nodes.find(
      (n) => n.kind === 'repository' && n.name === s.repository,
    );
    if (repo) add(repo.id, `${s.rank}`);
    for (const m of data.graph.nodes)
      if (m.kind === 'machine' && (s.fix.includes(m.name) || s.title.includes(m.name)))
        add(m.id, `${s.rank}`);
  }
  return out;
}

// ------------------------------------------------------------------------------------------ add a machine

/** The new machine joining the tree: its steps as children of a row that sits among the machines. */
function JoinTree({ p }: { p: P }) {
  const { data, ui, wizardState } = p;
  const g = ui.graph;
  const st = data.wizard.states[wizardState];
  const { graph, live } = useLive();
  const [fold, setFold] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      graph.nodes.filter((n) => n.kind === 'machine').map((n) => [n.id, false]),
    ),
  );
  const rows = useMemo(() => poolRows(graph, fold, POOL_SCOPE), [graph, fold]);
  const cells = useMemo(
    () => rows.map((r) => describe(r, graph, live, ui)),
    [rows, graph, live, ui],
  );
  const tone = (s: string) =>
    s === 'done' ? 'ok' : s === 'active' ? 'time' : s === 'failed' ? 'problem' : 'off';
  const glyph = (s: string) => GLYPH[tone(s)];
  return (
    <section className="c11-local" aria-labelledby="c11-join-h">
      <h2 id="c11-join-h" className="c11-map__title">
        <span aria-hidden="true">┌─ </span>
        {g.supply}
      </h2>
      <div className="c11-join">
        <TreeList
          label={g.supply}
          rows={rows}
          cells={cells}
          sel={null}
          onSelect={() => undefined}
          onToggle={(r) =>
            setFold((f) => ({ ...f, [r.id]: !(f[r.id] ?? (r.open as boolean)) }))
          }
          onFocusId={() => undefined}
        />
        <div className="c11-join__new" data-state={st.id}>
          <p className="c11-join__line">
            <span aria-hidden="true">└─ </span>
            <span
              aria-hidden="true"
              className="c11-glyph"
              data-tone={
                st.id === 'failed' ? 'problem' : st.id === 'done' ? 'ok' : 'time'
              }
            >
              {st.id === 'failed' ? GLYPH.problem : st.id === 'done' ? GLYPH.ok : '+'}
            </span>{' '}
            <strong>{st.label}</strong> <span className="c11-dim">{st.line}</span>
          </p>
          <ol className="c11-join__steps">
            {st.progress.map((q, i) => (
              <li key={q.name} data-tone={tone(q.status)} data-status={q.status}>
                <span aria-hidden="true" className="c11-guide">
                  {i === st.progress.length - 1 ? '   └─ ' : '   ├─ '}
                </span>
                <span aria-hidden="true">{glyph(q.status)}</span> {q.name}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------ the page

/** The real sections of the page. A table restacks on a phone: each cell is led by its column name. */
function Page({ children, screen }: { children: ReactNode; screen: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    for (const table of ref.current?.querySelectorAll('table') ?? []) {
      const heads = [...table.querySelectorAll('thead th')].map(
        (th) => th.textContent ?? '',
      );
      for (const tr of table.querySelectorAll('tbody tr'))
        [...tr.children].forEach((cell, i) => {
          if (cell.tagName === 'TD' && heads[i])
            cell.setAttribute('data-label', heads[i]!);
        });
    }
  }, [screen]);
  return (
    <div ref={ref} className="c11-page">
      {children}
    </div>
  );
}

// ------------------------------------------------------------------------------------------ the screens

export function ScreenBody({ p, screen }: { p: P; screen: ConceptProps['screen'] }) {
  const Body = SCREEN_BODIES[screen];
  const body = (
    <Body
      data={p.data}
      ui={p.ui}
      href={p.href}
      wizardHref={p.wizardHref}
      wizardState={p.wizardState}
    />
  );
  switch (screen) {
    case 'overview':
      return (
        <>
          <NeedsYou p={p} />
          <TreeMap p={p} id="c11-map" scope={WORK_SCOPE} />
          <FoldedPool p={p} id="c11-fold" />
          <Page screen={screen}>{body}</Page>
        </>
      );
    case 'pool':
      return (
        <>
          <TreeMap p={p} id="c11-map" scope={WORK_SCOPE} />
          <FoldedPool p={p} id="c11-fold" />
          <Page screen={screen}>{body}</Page>
        </>
      );
    case 'machines':
      return (
        <>
          <TreeMap p={p} id="c11-local" only="pool" compact scope={POOL_SCOPE} />
          <Page screen={screen}>{body}</Page>
        </>
      );
    case 'machine':
      return (
        <>
          <TreeMap
            p={p}
            id="c11-local"
            compact
            scope={{ kind: 'machine', id: p.data.machinePage.machineId }}
          />
          <Page screen={screen}>{body}</Page>
        </>
      );
    case 'jobs':
      return (
        <>
          <TreeMap p={p} id="c11-local" only="work" compact scope={WORK_SCOPE} />
          <Page screen={screen}>{body}</Page>
        </>
      );
    case 'repositories':
      return (
        <>
          <RepoLabels p={p} />
          <Page screen={screen}>{body}</Page>
        </>
      );
    case 'suggestions':
      return (
        <>
          <TreeMap
            p={p}
            id="c11-local"
            compact
            marks={suggestionMarks(p)}
            scope={WORK_SCOPE}
          />
          <Page screen={screen}>{body}</Page>
        </>
      );
    case 'add-machine':
      return (
        <>
          <JoinTree p={p} />
          <Page screen={screen}>{body}</Page>
        </>
      );
  }
}
