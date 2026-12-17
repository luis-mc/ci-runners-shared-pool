// LOOK99: "Where the jobs are" in the Pixel frame: the shared six steps as columns, a row per repository, a chip per
// job in the step it is in, the finished count. The words are the console's (Bulletin's `OVERVIEW_WORDS`, the same
// board); Pause holds the picture while the data keeps coming.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { OverviewStep, OverviewView } from '../../registry';
import { OVERVIEW_WORDS } from '../../bulletin/overview/words';
import { Bot, Frame, StateCell, toneLook } from './parts';

const W = OVERVIEW_WORDS.board;
const STEPS: readonly OverviewStep[] = [
  'queued',
  'finding',
  'room',
  'starting',
  'running',
  'finished',
];
const CHIPS = 4;
type BoardData = NonNullable<OverviewView['board']>;
type Lane = BoardData['lanes'][number];

const inStep = (l: Lane, s: OverviewStep) => l.chips.filter((c) => c.step === s);
const countIn = (l: Lane, s: OverviewStep) =>
  s === 'finished' ? l.finished + inStep(l, s).length : inStep(l, s).length;

export function PixelBoard({ board }: { board: BoardData }) {
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState<BoardData | null>(null);
  const shown = paused && held ? held : board;
  const lanes = shown.lanes;
  return (
    <Frame>
      <section className="px-board" aria-labelledby="px-board-h">
        <header className="px-board__bar">
          <h2 id="px-board-h" className="px-panel__title">
            {W.title}
          </h2>
          <span className="px-board__ctl">
            <button
              type="button"
              className="px-plate px-cut"
              data-small="true"
              aria-pressed={paused}
              onClick={() => {
                setHeld(board);
                setPaused((p) => !p);
              }}
            >
              <span aria-hidden="true">{paused ? '▶' : '❚❚'}</span>{' '}
              {paused ? W.resume : W.pause}
            </button>
            <span className="px-muted">
              {paused ? W.paused : <span>● {W.live}</span>}
            </span>
          </span>
        </header>
        <p className="px-board__status" role="status">
          {W.status(W.pool, shown.running, shown.waiting, shown.finished)}
        </p>
        <div className="px-board__grid">
          <ol className="px-board__heads">
            {STEPS.map((s) => (
              <li key={s} data-step={s}>
                {W.step[s]}{' '}
                <strong>{lanes.reduce((n, l) => n + countIn(l, s), 0)}</strong>
              </li>
            ))}
          </ol>
          {lanes.map((l) => (
            <div
              key={l.name}
              className="px-board__lane"
              data-empty={l.chips.length + l.finished === 0 ? 'true' : undefined}
            >
              <p className="px-board__name">
                {l.to ? <Link to={l.to}>{l.name}</Link> : l.name}{' '}
                {l.chips.length + l.finished === 0 ? null : (
                  <span className="px-muted">{W.jobs(l.finished + l.chips.length)}</span>
                )}
              </p>
              {l.chips.length + l.finished === 0 ? null : (
                <ul className="px-board__cells">
                  {STEPS.map((s) => {
                    const jobs = inStep(l, s);
                    const n = countIn(l, s);
                    const first = jobs.slice(
                      0,
                      jobs.length > CHIPS + 1 ? CHIPS : jobs.length,
                    );
                    const rest = jobs.length - first.length;
                    return (
                      <li key={s} className="px-board__cell" data-step={s}>
                        {s === 'finished' ? (
                          n > 0 ? (
                            <span className="px-board__done">
                              <span aria-hidden="true">✓</span> {n}
                            </span>
                          ) : null
                        ) : (
                          <>
                            {first.map((c) => (
                              <Link
                                key={c.id}
                                className="px-chip"
                                data-role={toneLook(c.tone).role}
                                to={c.to}
                                title={c.title}
                              >
                                <span aria-hidden="true">{toneLook(c.tone).glyph}</span>{' '}
                                {c.name}
                              </Link>
                            ))}
                            {rest > 0 ? (
                              <span className="px-muted">{W.more(rest)}</span>
                            ) : null}
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    </Frame>
  );
}

export { Bot, StateCell };
