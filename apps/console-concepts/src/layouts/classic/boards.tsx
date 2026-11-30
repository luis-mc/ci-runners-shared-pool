// The `run` and `runner` screens: Pool screens that hold one part each (the Step board), nothing else.
import { useSearchParams } from 'react-router-dom';
import { PartsLive, StepBoard } from '../../parts/index.ts';
import { Pane } from './kit.tsx';
import type { Body } from './types.ts';

/** Pool > Jobs > a run. `?run=r-4118` picks the run; without it the busiest run shows. */
export const RunScreen: Body = (p) => {
  const [q] = useSearchParams();
  return (
    <Pane n={1} title={p.ui.steps.title} className="cl-board-pane">
      <StepBoard
        env={p}
        scope="run"
        subject={q.get('run') ?? undefined}
        id="cl-board-run"
        headingLevel={3}
      />
    </Pane>
  );
};

/** A runner's board, and under it the board of its machine (one lane per runner; the shown runner is marked). */
export const RunnerScreen: Body = (p) => {
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <div className="cl-grid">
      <PartsLive env={p}>
        <div className="cl-c12">
          <Pane n={1} title={p.ui.steps.title} className="cl-board-pane">
            <StepBoard
              env={p}
              scope="runner"
              subject={runner}
              id="classic-runner"
              headingLevel={3}
            />
          </Pane>
        </div>
        <div className="cl-c12" data-current-runner={runner}>
          <Pane
            n={2}
            title={p.ui.steps.title}
            className="cl-board-pane cl-board-pane--machine"
          >
            <StepBoard
              env={p}
              scope="machine"
              subject={machine}
              id="classic-machine"
              headingLevel={3}
            />
          </Pane>
        </div>
      </PartsLive>
    </div>
  );
};
