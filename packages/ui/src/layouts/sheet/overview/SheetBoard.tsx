// LOOK105: "Where the jobs are" in the Sheet's Overview: the title row with the Board, Tree and Table switch and Pause,
// then one part row that holds six step columns and a lane per repository with its jobs as chips. It draws the data the
// Overview hands over (`data.view.board`); the words are the Overview words of the console.
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import type { OverviewStep, OverviewView } from '../../registry';
import { OVERVIEW_WORDS } from '../../bulletin/overview/words';
import { Cell, Row, type RowProps } from '../rows';

const W = OVERVIEW_WORDS.board;
const GLYPH: Record<string, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
};
const STEPS: readonly OverviewStep[] = [
  'queued',
  'finding',
  'room',
  'starting',
  'running',
  'finished',
];
export const VIEWS = ['board', 'tree', 'table'] as const;
export type View = (typeof VIEWS)[number];
/** Chips drawn in one cell before the rest becomes a count. */
const CHIPS = 4;

export type BoardData = NonNullable<OverviewView['board']>;
type Lane = BoardData['lanes'][number];

const inStep = (lane: Lane, step: OverviewStep) =>
  lane.chips.filter((c) => c.step === step);
const countIn = (lane: Lane, step: OverviewStep) =>
  step === 'finished'
    ? lane.finished + inStep(lane, step).length
    : inStep(lane, step).length;
const total = (lanes: readonly Lane[], step: OverviewStep) =>
  lanes.reduce((n, l) => n + countIn(l, step), 0);

function LaneCells({ lane }: { lane: Lane }) {
  return (
    <ul className="sh-board__cells">
      {STEPS.map((step) => {
        const n = countIn(lane, step);
        const jobs = inStep(lane, step);
        const shown = jobs.length > CHIPS + 1 ? jobs.slice(0, CHIPS) : jobs;
        const rest = jobs.length - shown.length;
        return (
          <li key={step} data-step={step} data-n={n > 0 ? 'some' : 'none'}>
            <span className="sh-board__cell-h">
              {W.step[step]} {n}
            </span>
            {step === 'finished' ? (
              n > 0 ? (
                <span className="sh-board__done">
                  <span aria-hidden="true">{GLYPH.ok}</span> {n}
                </span>
              ) : null
            ) : (
              <>
                {shown.map((c) => (
                  <Link
                    key={c.id}
                    className="sh-chip"
                    data-tone={c.tone}
                    to={c.to}
                    title={c.title}
                  >
                    <span aria-hidden="true">{GLYPH[c.tone]}</span> {c.name}
                  </Link>
                ))}
                {rest > 0 ? (
                  <span className="sh-chip" title={W.jobs(jobs.length)}>
                    {W.more(rest)}
                  </span>
                ) : null}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function BoardView({ lanes }: { lanes: readonly Lane[] }) {
  return (
    <div className="sh-board__grid">
      <ol className="sh-board__heads">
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
            className="sh-lane"
            data-empty={all === 0 ? 'true' : undefined}
          >
            <h3 className="sh-lane__t" hidden={lane.name === ''}>
              {lane.to ? <Link to={lane.to}>{lane.name}</Link> : lane.name}{' '}
              {all === 0 ? null : <span className="sh-dim">{W.jobs(all)}</span>}
            </h3>
            {all === 0 ? null : <LaneCells lane={lane} />}
          </div>
        );
      })}
    </div>
  );
}

function TreeView({ lanes }: { lanes: readonly Lane[] }) {
  return (
    <ul className="sh-tree">
      {STEPS.map((step) => {
        const rows = lanes.flatMap((l) => inStep(l, step).map((c) => ({ l, c })));
        return (
          <li key={step} data-step={step}>
            <span className="sh-tree__h">
              <span aria-hidden="true">▾</span> {W.step[step]}{' '}
              <strong>{total(lanes, step)}</strong>
            </span>
            {rows.length > 0 ? (
              <ul>
                {rows.map(({ l, c }) => (
                  <li key={c.id}>
                    <Link to={c.to}>
                      <span aria-hidden="true">{GLYPH[c.tone]}</span> {c.name}
                    </Link>{' '}
                    <span className="sh-dim">{l.name}</span>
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
    <table className="sh-board__table">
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
              <th scope="row">
                <Link to={c.to}>
                  <span aria-hidden="true">{GLYPH[c.tone]}</span> {c.name}
                </Link>
              </th>
              <td>{l.name}</td>
              <td>{W.step[c.step]}</td>
            </tr>
          )),
        )}
      </tbody>
    </table>
  );
}

/** The two rows of the board: its title with the controls, and the part row with the lanes. */
export function boardRows({
  board,
  n,
  view,
  setView,
  held,
  onHold,
}: {
  board: BoardData;
  n: number;
  view: View;
  setView: (v: View) => void;
  held: BoardData | null;
  onHold: (b: BoardData | null) => void;
}): ReactElement<RowProps>[] {
  const shown = held ?? board;
  return [
    <Row key="board-h" className="sh-boardbar">
      <Cell
        c={0}
        s={n === 2 ? 2 : Math.max(2, Math.round(n / 3))}
        big="title"
        className="sh-boardtitle"
      >
        <h2 id="sh-board-h">{W.title}</h2>
      </Cell>
      <Cell
        c={n === 2 ? 0 : Math.max(2, Math.round(n / 3))}
        s={n === 2 ? 2 : n - Math.max(2, Math.round(n / 3))}
        align="r"
        className="sh-boardctl"
      >
        <span role="group" aria-label={W.view} className="sh-seg">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              className="sh-btn"
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {W.views[v]}
            </button>
          ))}
        </span>
        <button
          type="button"
          className="sh-btn"
          aria-pressed={held !== null}
          onClick={() => onHold(held ? null : board)}
        >
          <span aria-hidden="true">{held ? '▶' : '❚❚'}</span> {held ? W.resume : W.pause}
        </button>
        {held ? (
          <span className="sh-paused" role="status">
            {W.paused}
          </span>
        ) : (
          <span className="sh-dim">
            <span aria-hidden="true">●</span> {W.live}
          </span>
        )}
      </Cell>
    </Row>,
    <Row key="board" className="sh-partrow">
      <Cell c={0} s={n} className="sh-part">
        <p className="sh-board__status" role="status">
          {W.status(W.pool, shown.running, shown.waiting, shown.finished)}
        </p>
        {view === 'board' ? (
          <BoardView lanes={shown.lanes} />
        ) : view === 'tree' ? (
          <TreeView lanes={shown.lanes} />
        ) : (
          <TableView lanes={shown.lanes} />
        )}
      </Cell>
    </Row>,
  ];
}
