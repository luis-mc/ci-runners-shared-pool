// The shared parts on the plain baseline: Pool > Overview offers the Pool tree and the overview Step board as two
// views; Overview shows the simplified Step board; the `run` and `runner` screens show the run and runner boards, and
// the runner screen also shows the board of its machine. A layout places the same parts in its own frame.
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGraphClock } from '../graphClock.ts';
import type { ConceptProps } from '../screens.ts';
import { PartsLive, PoolTree, StepBoard, type PartEnv } from '../parts/index.ts';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href'>;

/** The props a part needs, from what a baseline screen body gets. */
const envOf = (p: P): PartEnv => ({
  data: p.data,
  ui: p.ui,
  graph: p.data.graph,
  useGraphClock,
  href: p.href,
});

/** Overview: the simplified Step board. */
export function OverviewBoard(p: P) {
  return <StepBoard env={envOf(p)} scope="overview" id="bl-board-overview" />;
}

/** Pool > Overview: the Pool tree and the overview Step board, one switch. */
export function PoolViews(p: P) {
  const [view, setView] = useState<'tree' | 'board'>('board');
  const env = envOf(p);
  const s = p.ui.steps;
  return (
    <PartsLive env={env}>
      <div role="group" aria-label={s.view.label} className="cn-bl-inline">
        <button
          type="button"
          aria-pressed={view === 'board'}
          onClick={() => setView('board')}
        >
          {s.title}
        </button>
        <button
          type="button"
          aria-pressed={view === 'tree'}
          onClick={() => setView('tree')}
        >
          {p.ui.graph.title}
        </button>
      </div>
      {view === 'board' ? (
        <StepBoard env={env} scope="overview" id="bl-board-pool" />
      ) : (
        <PoolTree env={env} id="bl-tree" />
      )}
    </PartsLive>
  );
}

/** Pool > Jobs > a run: the run board. `?run=r-4118` picks the run; without it the busiest run shows. */
export function RunBody(p: P) {
  const [q] = useSearchParams();
  return (
    <StepBoard
      env={envOf(p)}
      scope="run"
      subject={q.get('run') ?? undefined}
      id="bl-board-run"
    />
  );
}

/** A runner: its board, and the board of its machine (one lane per runner of the machine). */
export function RunnerBody(p: P) {
  const [q] = useSearchParams();
  const env = envOf(p);
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <PartsLive env={env}>
      <StepBoard env={env} scope="runner" subject={runner} id="bl-board-runner" />
      <StepBoard env={env} scope="machine" subject={machine} id="bl-board-machine" />
    </PartsLive>
  );
}
