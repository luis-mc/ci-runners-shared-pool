// Radar placement of the shared parts (LOOK78): the Step board on Overview and on the run and runner screens, and the
// Pool tree as the second view of Pool > Overview next to the radar. The parts keep their structure; the radar only
// draws the frame around them (the scope grid, square corners, mono headings).
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ConceptProps } from '../../screens.ts';
import { PartsLive, PoolTree, StepBoard, type PartEnv } from '../../parts/index.ts';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'graph' | 'useGraphClock'>;

const envOf = (p: P): PartEnv => ({
  data: p.data,
  ui: p.ui,
  graph: p.graph,
  useGraphClock: p.useGraphClock,
  href: p.href,
});

/** Overview: the simplified Step board in a scope frame. */
export function OverviewBoard(p: P) {
  return (
    <div className="c14-board">
      <StepBoard env={envOf(p)} scope="overview" id="c14-board-overview" />
    </div>
  );
}

/** Pool > Overview: the radar (children) and the Pool tree, one switch. */
export function PoolViews({ p, children }: { p: P; children: React.ReactNode }) {
  const [view, setView] = useState<'radar' | 'tree'>('radar');
  const g = p.ui.graph;
  return (
    <>
      <div className="c14-seg c14-viewpick" role="group" aria-label={g.view.label}>
        <button
          type="button"
          aria-pressed={view === 'radar'}
          onClick={() => setView('radar')}
        >
          <span aria-hidden="true">◎</span> {g.view.map}
        </button>
        <button
          type="button"
          aria-pressed={view === 'tree'}
          onClick={() => setView('tree')}
        >
          <span aria-hidden="true">├</span> {g.supply.split(':')[0]}
          {' · '}
          {g.demand.split(':')[0]}
        </button>
      </div>
      {view === 'radar' ? (
        children
      ) : (
        <div className="c14-board">
          <PartsLive env={envOf(p)}>
            <PoolTree env={envOf(p)} id="c14-pooltree" />
          </PartsLive>
        </div>
      )}
    </>
  );
}

/** Pool > Jobs > a run: the run board. `?run=r-4118` picks the run. */
export function RunBody({ props }: { props: P }) {
  const [q] = useSearchParams();
  return (
    <div className="c14-board c14-board--run">
      <StepBoard
        env={envOf(props)}
        scope="run"
        subject={q.get('run') ?? undefined}
        id="c14-board-run"
      />
    </div>
  );
}

/** A runner: its board, then the board of its machine (one lane per runner). */
export function RunnerBody({ props }: { props: P }) {
  const [q] = useSearchParams();
  const env = envOf(props);
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <PartsLive env={env}>
      <div className="c14-board">
        <StepBoard env={env} scope="runner" subject={runner} id="c14-board-runner" />
      </div>
      <div className="c14-board">
        <StepBoard env={env} scope="machine" subject={machine} id="c14-board-machine" />
      </div>
    </PartsLive>
  );
}
