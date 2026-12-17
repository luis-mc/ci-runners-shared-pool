// CRSP511: "Where the jobs are", the prototype's overview board: six steps as columns, a row per repository with its
// jobs as chips in the step they are in, and how many finished. Board, Tree and Table show the same jobs; Pause holds
// the picture while the data keeps coming.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { OverviewStep, OverviewView } from '../../registry';
import { GLYPH, OVERVIEW_WORDS } from './words';

const W = OVERVIEW_WORDS.board;
const STEPS: readonly OverviewStep[] = [
  'queued',
  'finding',
  'room',
  'starting',
  'running',
  'finished',
];
const VIEWS = ['board', 'tree', 'table'] as const;
type View = (typeof VIEWS)[number];
/** Chips drawn in one cell before the rest becomes a count. */
const CHIPS = 4;

type BoardData = NonNullable<OverviewView['board']>;
type Lane = BoardData['lanes'][number];
type Chip = Lane['chips'][number];

const inStep = (lane: Lane, step: OverviewStep) =>
  lane.chips.filter((c) => c.step === step);
const countIn = (lane: Lane, step: OverviewStep) =>
  step === 'finished'
    ? lane.finished + inStep(lane, step).length
    : inStep(lane, step).length;
const total = (lanes: readonly Lane[], step: OverviewStep) =>
  lanes.reduce((n, l) => n + countIn(l, step), 0);

function Cell({ lane, step, cards }: { lane: Lane; step: OverviewStep; cards: boolean }) {
  const n = countIn(lane, step);
  const jobs = inStep(lane, step);
  const shown = !cards && jobs.length > CHIPS + 1 ? jobs.slice(0, CHIPS) : jobs;
  const rest = jobs.length - shown.length;
  return (
    <li className="bov-board__cell" data-step={step} data-n={n > 0 ? 'some' : 'none'}>
      <p className="bov-board__cell-h">
        {W.step[step]} <strong>{n}</strong>
      </p>
      {step === 'finished' && !(cards && jobs.length > 0) ? (
        n > 0 ? (
          <span className="bov-board__count">
            <span aria-hidden="true">{GLYPH.ok}</span> {n}
          </span>
        ) : null
      ) : (
        <>
          {shown.map((c) =>
            cards && c.update ? (
              <Link
                key={c.id}
                className="bov-card"
                data-tone={c.tone}
                to={c.to}
                title={c.update}
              >
                <span className="bov-card__l1">
                  <span aria-hidden="true">{GLYPH[c.tone]}</span>
                  <span className="bov-card__name">{c.name}</span>
                  <span className="bov-dim">#{c.id}</span>
                </span>
                <span className="bov-card__l2">{c.update}</span>
              </Link>
            ) : (
              <Link
                key={c.id}
                className="bov-chip"
                data-tone={c.tone}
                to={c.to}
                title={c.title}
              >
                <span aria-hidden="true">{GLYPH[c.tone]}</span> {c.name}
              </Link>
            ),
          )}
          {rest > 0 ? (
            <span className="bov-chip bov-chip--more" title={W.jobs(jobs.length)}>
              {W.more(rest)}
            </span>
          ) : null}
        </>
      )}
    </li>
  );
}

function BoardView({ lanes, cards }: { lanes: readonly Lane[]; cards: boolean }) {
  return (
    <div className="bov-board__grid">
      <ol className="bov-board__heads">
        {STEPS.map((step) => (
          <li key={step} data-step={step} title={W.hint[step]}>
            <span>{W.step[step]}</span> <strong>{total(lanes, step)}</strong>
          </li>
        ))}
      </ol>
      {lanes.map((lane) => {
        const all = lane.chips.length + lane.finished;
        return (
          <div
            key={lane.name}
            className="bov-lane"
            data-empty={all === 0 ? 'true' : undefined}
          >
            <h3 className="bov-lane__t" hidden={lane.name === ''}>
              {lane.to ? <Link to={lane.to}>{lane.name}</Link> : lane.name}{' '}
              {all === 0 ? null : <span className="bov-dim">{W.jobs(all)}</span>}
            </h3>
            {all === 0 ? null : (
              <ul className="bov-board__cells">
                {STEPS.map((step) => (
                  <Cell key={step} lane={lane} step={step} cards={cards} />
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function TreeView({ lanes }: { lanes: readonly Lane[] }) {
  return (
    <ul className="bov-tree">
      {STEPS.map((step) => {
        const rows = lanes.flatMap((l) =>
          inStep(l, step).map((c): [Lane, Chip] => [l, c]),
        );
        return (
          <li key={step} data-step={step}>
            <p className="bov-tree__h">
              <span aria-hidden="true">▾</span> {W.step[step]}{' '}
              <strong>{total(lanes, step)}</strong>
            </p>
            {rows.length > 0 ? (
              <ul>
                {rows.map(([l, c]) => (
                  <li key={c.id}>
                    <Link to={c.to}>
                      <span aria-hidden="true">{GLYPH[c.tone]}</span> {c.name}
                    </Link>{' '}
                    <span className="bov-dim">{l.name}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function TableView({ lanes }: { lanes: readonly Lane[] }) {
  return (
    <div className="bov-table">
      <table>
        <thead>
          <tr>
            <th scope="col">{W.columns.job}</th>
            <th scope="col">{W.columns.repository}</th>
            <th scope="col">{W.columns.step}</th>
          </tr>
        </thead>
        <tbody>
          {lanes.flatMap((l) =>
            l.chips.map((c) => (
              <tr key={c.id}>
                <th scope="row" data-label={W.columns.job}>
                  <Link to={c.to}>
                    <span aria-hidden="true">{GLYPH[c.tone]}</span> {c.name}
                  </Link>
                </th>
                <td data-label={W.columns.repository}>{l.name}</td>
                <td data-label={W.columns.step}>{W.step[c.step]}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

export function BulletinBoard({
  board,
  subject = W.pool,
  tone = 'cyan',
  id = 'bov-board',
  cards = false,
}: {
  board: BoardData;
  /** Whose jobs these are, for the status line (the pool, a machine or a runner). */
  subject?: string;
  tone?: 'cyan' | 'green';
  /** Prefix of the heading id: one per board on a page. */
  id?: string;
  /** Draw each job as a two-line card (its latest update) rather than a chip. */
  cards?: boolean;
}) {
  const [view, setView] = useState<View>('board');
  const [held, setHeld] = useState<BoardData | null>(null);
  const shown = held ?? board;
  return (
    <section className="bov-box bov-part" data-tone={tone} aria-labelledby={`${id}-h`}>
      <div className="bov-board">
        <div className="bov-board__bar">
          <h2 id={`${id}-h`} className="bov-board__title">
            {W.title}
          </h2>
          <div className="bov-board__ctl">
            <div role="group" aria-label={W.view} className="bov-seg">
              {VIEWS.map((v) => (
                <button
                  key={v}
                  type="button"
                  className="bov-btn"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                >
                  {W.views[v]}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="bov-btn"
              aria-pressed={held !== null}
              onClick={() => setHeld(held ? null : board)}
            >
              <span aria-hidden="true">{held ? '▶' : '❚❚'}</span>{' '}
              {held ? W.resume : W.pause}
            </button>
            {held ? (
              <span className="bov-paused" role="status">
                {W.paused}
              </span>
            ) : (
              <span className="bov-dim">
                <span className="bov-pulse" aria-hidden="true">
                  ●
                </span>{' '}
                {W.live}
              </span>
            )}
          </div>
        </div>
        <p className="bov-board__status" role="status">
          {W.status(subject, shown.running, shown.waiting, shown.finished)}
        </p>
        {view === 'board' ? (
          <BoardView lanes={shown.lanes} cards={cards} />
        ) : view === 'tree' ? (
          <TreeView lanes={shown.lanes} />
        ) : (
          <TableView lanes={shown.lanes} />
        )}
      </div>
    </section>
  );
}
