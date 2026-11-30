// Neon: the run and runner screens (design/neon.md, 3.9 and 3.10). Pool screens: the Step board in a rounded card.
// The part keeps its structure and draws its own status line once; Neon restyles that line as the hero of the page
// (style.css, `.nn-run`), so the sentence is drawn once and no word is added here.
import { useSearchParams } from 'react-router-dom';
import { indexGraph } from '../../graph.ts';
import { PartsLive, StepBoard } from '../../parts/index.ts';
import { envOf } from './screens.tsx';
import type { P } from './parts.tsx';

/** Walk up the supply tree from a runner to its machine. */
function machineOf(p: P, runner: string | undefined): string | undefined {
  if (!runner) return undefined;
  const { byId } = indexGraph(p.graph);
  let n = byId.get(runner);
  while (n && n.kind !== 'machine') n = n.parent ? byId.get(n.parent) : undefined;
  return n?.id;
}

/** Pool > Jobs > a run: every job of one run, each in its step. */
export function Run(p: P) {
  const [q] = useSearchParams();
  const env = envOf(p);
  return (
    <div className="nn-run" data-screen="run">
      <section className="nn-card nn-card--board nn-card--hero">
        <PartsLive env={env}>
          <StepBoard
            env={env}
            scope="run"
            subject={q.get('run') ?? undefined}
            id="nn-board-run"
          />
        </PartsLive>
      </section>
    </div>
  );
}

/** A runner: its own board, then the board of its machine with one lane per runner. */
export function Runner(p: P) {
  const [q] = useSearchParams();
  const env = envOf(p);
  const runner = q.get('runner') ?? undefined;
  const machine = machineOf(p, runner) ?? 'm-linux-1';
  return (
    <div className="nn-run" data-screen="runner">
      <PartsLive env={env}>
        <section className="nn-card nn-card--board nn-card--hero">
          <StepBoard env={env} scope="runner" subject={runner} id="nn-board-runner" />
        </section>
        <section className="nn-card nn-card--board" data-lane={runner}>
          <StepBoard env={env} scope="machine" subject={machine} id="nn-board-machine" />
        </section>
      </PartsLive>
    </div>
  );
}
