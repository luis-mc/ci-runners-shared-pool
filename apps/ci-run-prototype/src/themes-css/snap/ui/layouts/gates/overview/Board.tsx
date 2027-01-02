// LOOK95: "Where the jobs are" in Gate Board's arrangement: six step columns, a row per repository, each job a chip in
// the step it is in (a press selects it and lights its route, the Rack and the strip read the same selection), Board,
// Tree and Table over the same jobs, and Pause that holds the picture while the data keeps coming.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { OverviewStep, OverviewView } from '../../registry';
import { GLYPH, OVERVIEW_WORDS } from '../../bulletin/overview/words';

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

export interface BoardSelection {
  /** The selected job id, or null. */
  readonly id: number | null;
  readonly onSelect: (id: number | null) => void;
  /** The job ids lit by the selection (the route), when something is selected. */
  readonly lit: ReadonlySet<number> | null;
}

function Chip({ c, sel }: { c: Lane['chips'][number]; sel: BoardSelection }) {
  const pressed = sel.id === c.id;
  return (
    <span className="gb-jobchip" data-tone={c.tone}>
      <button
        type="button"
        className="gb-card"
        data-gb={c.id}
        data-tone={c.tone}
        data-route={sel.lit ? (sel.lit.has(c.id) ? 'on' : 'dim') : undefined}
        aria-pressed={pressed}
        title={c.title}
        onClick={() => sel.onSelect(pressed ? null : c.id)}
      >
        <span aria-hidden="true">{GLYPH[c.tone]}</span> {c.name}
      </button>
      <Link className="gb-jobchip__open" to={c.to} aria-label={`${c.name}: ${c.title}`}>
        <span aria-hidden="true">↗</span>
      </Link>
    </span>
  );
}

function BoardView({ lanes, sel }: { lanes: readonly Lane[]; sel: BoardSelection }) {
  return (
    <div className="gb-grid">
      <ol className="gb-grid__heads">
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
            className="gb-lane"
            data-empty={all === 0 ? 'true' : undefined}
          >
            <h3 className="gb-lane__t" hidden={lane.name === ''}>
              {lane.to ? <Link to={lane.to}>{lane.name}</Link> : lane.name}{' '}
              {all === 0 ? null : <span className="gb-dim">{W.jobs(all)}</span>}
            </h3>
            {all === 0 ? null : (
              <ul className="gb-lane__cells">
                {STEPS.map((step) => {
                  const jobs = inStep(lane, step);
                  const n = countIn(lane, step);
                  return (
                    <li key={step} data-step={step}>
                      {step === 'finished' ? (
                        n > 0 ? (
                          <span className="gb-done">
                            <span aria-hidden="true">{GLYPH.ok}</span> {n}
                          </span>
                        ) : null
                      ) : (
                        jobs.map((c) => <Chip key={c.id} c={c} sel={sel} />)
                      )}
                    </li>
                  );
                })}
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
    <ul className="gb-tree">
      {STEPS.map((step) => {
        const rows = lanes.flatMap((l) => inStep(l, step).map((c) => [l, c] as const));
        return (
          <li key={step} data-step={step}>
            <p className="gb-tree__h">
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
                    <span className="gb-dim">{l.name}</span>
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
    <div className="gb-scroll">
      <table className="gb-table">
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

export function GatesBoard({ board, sel }: { board: BoardData; sel: BoardSelection }) {
  const [view, setView] = useState<View>('board');
  const [held, setHeld] = useState<BoardData | null>(null);
  const shown = held ?? board;
  return (
    <div className="gb-boardbox">
      <div className="gb-boardbox__bar">
        <h2 id="gb-board-overview-h" className="gb-boardbox__t">
          {W.title}
        </h2>
        <div className="gb-boardbox__ctl">
          <div role="group" aria-label={W.view} className="gb-seg">
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                className="gb-seg__b"
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {W.views[v]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="gb-seg__b gb-seg__b--solo"
            aria-pressed={held !== null}
            onClick={() => setHeld(held ? null : board)}
          >
            <span aria-hidden="true">{held ? '▶' : '❚❚'}</span>{' '}
            {held ? W.resume : W.pause}
          </button>
          {held ? (
            <span className="gb-dim" role="status">
              {W.paused}
            </span>
          ) : (
            <span className="gb-dim">
              <span className="gb-pulse" aria-hidden="true">
                ●
              </span>{' '}
              {W.live}
            </span>
          )}
        </div>
      </div>
      {view === 'board' ? (
        <BoardView lanes={shown.lanes} sel={sel} />
      ) : view === 'tree' ? (
        <TreeView lanes={shown.lanes} />
      ) : (
        <TableView lanes={shown.lanes} />
      )}
    </div>
  );
}
