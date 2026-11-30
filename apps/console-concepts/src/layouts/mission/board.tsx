// Mission Control: where the shared parts sit. Each part is framed like a panel of the console (corner marks, a
// thin line) and keeps its own structure. Overview: the Step board. Pool > Overview: the Pool tree. The `run` and
// `runner` screens: the run board, and the runner board with the board of its machine.
import { useSearchParams } from 'react-router-dom';
import { PartsLive, PoolTree, StepBoard, type PartEnv } from '../../parts/index.ts';
import type { P } from './screens.tsx';

const envOf = (p: P): PartEnv => ({
  data: p.data,
  ui: p.ui,
  graph: p.graph,
  useGraphClock: p.useGraphClock,
  href: p.href,
});

/** Overview: the simplified Step board, one panel across the wall. */
export function OverviewBoard(p: P) {
  return (
    <div className="c10-panel c10-board">
      <StepBoard env={envOf(p)} scope="overview" id="c10-board-overview" />
    </div>
  );
}

/** Pool > Overview: the Pool tree (the two trees, the wire of the chosen route, the side pane). */
export function PoolTreeView(p: P) {
  return (
    <div className="c10-panel c10-board c10-board--tree">
      <PoolTree env={envOf(p)} id="c10-tree" />
    </div>
  );
}

/** Pool > Jobs > a run: all the jobs of the run, each in its step. */
export function Run(p: P) {
  const [q] = useSearchParams();
  return (
    <div className="c10-wall" data-screen="run">
      <div className="c10-panel c10-board">
        <StepBoard
          env={envOf(p)}
          scope="run"
          subject={q.get('run') ?? undefined}
          id="c10-board-run"
        />
      </div>
    </div>
  );
}

/** A runner: its board and the board of its machine (one lane per runner of the machine). */
export function Runner(p: P) {
  const [q] = useSearchParams();
  const env = envOf(p);
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <div className="c10-wall" data-screen="runner">
      <PartsLive env={env}>
        <div className="c10-panel c10-board">
          <StepBoard env={env} scope="runner" subject={runner} id="c10-board-runner" />
        </div>
        <div className="c10-panel c10-board">
          <StepBoard
            env={env}
            scope="machine"
            subject={machine}
            id="c10-board-machine"
            headingLevel={2}
          />
        </div>
      </PartsLive>
    </div>
  );
}
