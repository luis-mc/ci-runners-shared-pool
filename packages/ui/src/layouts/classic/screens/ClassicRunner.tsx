// LOOK91: the Classic Runner body in the prototype's arrangement: the title and its one line, the board of the runner,
// the board of its machine (a lane per runner), then the machine's health, folded. Each board is a pane with the six
// steps as columns and the jobs as cards. The health sections and the way back are the console's own (DELIBERATE: the
// prototype has no health on this page; the console keeps it, folded).
import { Link } from 'react-router-dom';
import { Pane } from '../../../components/Pane';
import { PageHeader } from '../../../components/layout';
import type { OverviewLane, OverviewStep, RunnerTemplateProps } from '../../registry';
import { GLYPH, OVERVIEW_WORDS } from '../../bulletin/overview/words';
import { RUNNER_WORDS } from '../../bulletin/pool/mapWords';

const W = OVERVIEW_WORDS.board;
const STEPS: readonly OverviewStep[] = [
  'queued',
  'finding',
  'room',
  'starting',
  'running',
  'finished',
];

const count = (lane: OverviewLane, step: OverviewStep) =>
  lane.chips.filter((c) => c.step === step).length +
  (step === 'finished' ? lane.finished : 0);

function Board({
  id,
  lanes,
  showNames,
}: {
  id: string;
  lanes: readonly OverviewLane[];
  showNames: boolean;
}) {
  return (
    <div className="classic-board" id={id}>
      <ol className="classic-board__heads">
        {STEPS.map((s) => (
          <li key={s} data-step={s} title={W.hint[s]}>
            {W.step[s]} <strong>{lanes.reduce((n, l) => n + count(l, s), 0)}</strong>
          </li>
        ))}
      </ol>
      {lanes.map((lane) => (
        <div key={lane.name} className="classic-board__lane">
          {showNames ? (
            <p className="classic-board__name">
              {lane.to ? <Link to={lane.to}>{lane.name}</Link> : lane.name}{' '}
              <span className="classic-dim">
                {OVERVIEW_WORDS.board.jobs(lane.chips.length)}
              </span>
            </p>
          ) : null}
          <ol className="classic-board__cells">
            {STEPS.map((s) => (
              <li key={s} data-step={s}>
                {lane.chips
                  .filter((c) => c.step === s)
                  .map((c) => (
                    <Link
                      key={c.id}
                      className="classic-card"
                      data-tone={c.tone}
                      to={c.to}
                      title={c.update ?? c.title}
                    >
                      <span className="classic-card__l1">
                        <span aria-hidden="true">{GLYPH[c.tone]}</span>
                        <span className="classic-card__name">{c.name}</span>
                        <span className="classic-dim">#{c.id}</span>
                      </span>
                      {c.update ? (
                        <span className="classic-card__l2">{c.update}</span>
                      ) : null}
                    </Link>
                  ))}
                {s === 'finished' &&
                lane.finished > 0 &&
                lane.chips.every((c) => c.step !== s) ? (
                  <span className="classic-dim">
                    <span aria-hidden="true">{GLYPH.ok}</span> {lane.finished}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

export function ClassicRunner({
  title,
  lead,
  data,
  slots,
  children,
}: RunnerTemplateProps) {
  // While the machine has not arrived (or has failed) the console's own page carries the loading and failed state.
  const boards = data?.boards;
  if (!boards) return <>{children}</>;
  return (
    <div className="classic-runner">
      {slots.crumbs}
      <PageHeader title={title} lead={lead} />
      {boards.runner ? (
        <Pane title={OVERVIEW_WORDS.board.title}>
          <Board
            id="classic-runner-board"
            lanes={[{ ...boards.runner, name: '' }]}
            showNames={false}
          />
        </Pane>
      ) : null}
      <Pane title={OVERVIEW_WORDS.board.title}>
        <Board id="classic-machine-board" lanes={boards.machine} showNames />
      </Pane>
      <details className="classic-fold">
        <summary>{RUNNER_WORDS.health}</summary>
        {slots.content}
      </details>
    </div>
  );
}
