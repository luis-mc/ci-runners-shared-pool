// Tree: the screens. Overview and Pool lead with the Pool tree (the shared part); Overview also shows the Step board.
// Setup screens (machines, one machine, pool setup, add a machine) show their page only: Setup configures and shows
// no live jobs. The real sections of every page are the shared plain bodies, restyled by style.css.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SCREEN_BODIES } from '../../baseline/Screens.tsx';
import { GLYPH } from '../../parts/PoolTree/cells.tsx';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import type { LayoutProps } from '../../screens.ts';
import { FoldedPool } from './Fold.tsx';
import { Ux } from './Ux.tsx';

type P = LayoutProps;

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

// ------------------------------------------------------------------------------------------ suggestions

function suggestionMarks(p: P): Record<string, string> {
  const out: Record<string, string> = {};
  const add = (id: string, text: string) => {
    out[id] = out[id] ? `${out[id]} ${text}` : text;
  };
  for (const s of p.data.suggestions.rows) {
    const repo = p.data.graph.nodes.find(
      (n) => n.kind === 'repository' && n.name === s.repository,
    );
    if (repo) add(repo.id, `${s.rank}`);
    for (const m of p.data.graph.nodes)
      if (m.kind === 'machine' && (s.fix.includes(m.name) || s.title.includes(m.name)))
        add(m.id, `${s.rank}`);
  }
  return out;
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
    <div ref={ref} className="c11-page" data-screen={screen}>
      {children}
    </div>
  );
}

// ------------------------------------------------------------------------------------------ run and runner

/** Pool > Jobs > a run: the run board. `?run=r-4118` picks the run; without it the busiest run shows. */
function RunScreen({ p }: { p: P }) {
  const [q] = useSearchParams();
  return (
    <div className="c11-part">
      <StepBoard
        env={p}
        scope="run"
        subject={q.get('run') ?? undefined}
        id="c11-board-run"
      />
    </div>
  );
}

/** A runner: its board, and the board of its machine (one lane per runner of the machine). */
function RunnerScreen({ p }: { p: P }) {
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <PartsLive env={p}>
      <div className="c11-part">
        <StepBoard env={p} scope="runner" subject={runner} id="c11-board-runner" />
      </div>
      <div className="c11-part">
        <StepBoard env={p} scope="machine" subject={machine} id="c11-board-machine" />
      </div>
    </PartsLive>
  );
}

// ------------------------------------------------------------------------------------------ the screens

export function ScreenBody({ p, screen }: { p: P; screen: P['screen'] }) {
  if (screen === 'ux') return <Ux p={p} />;
  if (screen === 'run') return <RunScreen p={p} />;
  if (screen === 'runner') return <RunnerScreen p={p} />;
  const Body = SCREEN_BODIES[screen];
  const body = (
    <Page screen={screen}>
      <Body
        data={p.data}
        ui={p.ui}
        href={p.href}
        wizardHref={p.wizardHref}
        wizardState={p.wizardState}
      />
    </Page>
  );
  switch (screen) {
    case 'overview':
      return (
        <PartsLive env={p}>
          <NeedsYou p={p} />
          <PoolTree env={p} id="c11-map" />
          <FoldedPool p={p} id="c11-fold" />
          <div className="c11-part">
            <StepBoard env={p} scope="overview" id="c11-board-overview" />
          </div>
          {body}
        </PartsLive>
      );
    case 'pool':
      return (
        <PartsLive env={p}>
          <PoolTree env={p} id="c11-map" />
          <FoldedPool p={p} id="c11-fold" />
          {body}
        </PartsLive>
      );
    case 'jobs':
      return (
        <PartsLive env={p}>
          <PoolTree env={p} id="c11-local" only="work" compact />
          {body}
        </PartsLive>
      );
    case 'suggestions':
      return (
        <PartsLive env={p}>
          <PoolTree env={p} id="c11-local" compact marks={suggestionMarks(p)} />
          {body}
        </PartsLive>
      );
    default:
      // machines, machine, repositories, add-machine: Setup. The page only.
      return body;
  }
}
