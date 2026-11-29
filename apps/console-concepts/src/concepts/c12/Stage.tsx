// The map stage: the three equal views (map, tree, table) behind one switch that is remembered, the pause control
// with its lasting mark, the folded form of the big pool, and the side pane (a sheet on a phone).
import { useEffect, useState } from 'react';
import { fmt } from '../../data.ts';
import type { ScreenId } from '../../screens.ts';
import { Board, type MapContext } from './Board.tsx';
import { FoldedBoard } from './Fold.tsx';
import { Pane, TableView, TreeView } from './Views.tsx';

export type ViewId = 'map' | 'tree' | 'table';
const VIEWS: readonly ViewId[] = ['map', 'tree', 'table'];
const STORE = 'crsp.console-concepts.c12.view';

function readView(): ViewId {
  try {
    const v = window.localStorage.getItem(STORE);
    if (v === 'map' || v === 'tree' || v === 'table') return v;
  } catch {
    // Storage may be blocked: the default applies.
  }
  return window.matchMedia('(max-width: 699px)').matches ? 'tree' : 'map';
}

/** The remembered view: the choice survives a reload and a change of screen. */
export function useView(): [ViewId, (v: ViewId) => void] {
  const [view, setView] = useState<ViewId>(readView);
  const set = (v: ViewId) => {
    setView(v);
    try {
      window.localStorage.setItem(STORE, v);
    } catch {
      // The choice still applies for this visit.
    }
  };
  return [view, set];
}

export function Controls({
  c,
  view,
  setView,
  folded,
  setFolded,
}: {
  c: MapContext;
  view: ViewId;
  setView: (v: ViewId) => void;
  folded: boolean;
  setFolded: (f: boolean) => void;
}) {
  const g = c.ui.graph;
  const { clock, live } = c;
  return (
    <div className="c12-controls" data-paused={clock.paused ? 'true' : undefined}>
      <div role="group" aria-label={g.view.label} className="c12-seg">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
          >
            {g.view[v]}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="c12-btn"
        aria-pressed={folded}
        onClick={() => setFolded(!folded)}
      >
        <span aria-hidden="true">{folded ? '▾' : '▸'}</span> {g.fold.folded}
      </button>
      <span className="c12-controls__spacer" />
      <span className="c12-saved">
        <span className="c12-dim">{g.live.saved}</span>{' '}
        <strong>{fmt.duration(live.savedMinutes * 60)}</strong>
      </span>
      {clock.paused ? (
        <span className="c12-paused" role="status">
          <span aria-hidden="true">■</span> {g.live.paused}
          {clock.held > 0 ? (
            <span>
              {' '}
              · {clock.held} {g.live.held}
            </span>
          ) : null}
        </span>
      ) : (
        <span className="c12-livemark" aria-hidden="true">
          <span className="c12-livemark__dot">●</span>
        </span>
      )}
      <button
        type="button"
        className="c12-btn"
        aria-pressed={clock.paused}
        onClick={clock.toggle}
      >
        <span aria-hidden="true">{clock.paused ? '▶' : '❚❚'}</span>{' '}
        {clock.paused ? g.live.resume : g.live.pause}
      </button>
    </div>
  );
}

export function Stage({
  c,
  view,
  folded,
  poolCards,
  open,
}: {
  c: MapContext;
  view: ViewId;
  folded: boolean;
  poolCards: ReadonlyMap<string, string>;
  open: (s: ScreenId) => void;
}) {
  const { pick, setPick } = c;
  // Esc closes the pane.
  useEffect(() => {
    if (!pick) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPick(null);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [pick, setPick]);
  return (
    <div className="c12-stage" data-pane={pick ? 'open' : 'closed'}>
      <div className="c12-stage__main">
        {folded ? (
          <FoldedBoard ui={c.ui} data={c.data} />
        ) : view === 'map' ? (
          <Board c={c} poolCards={poolCards} />
        ) : view === 'tree' ? (
          <TreeView c={c} />
        ) : (
          <TableView c={c} />
        )}
      </div>
      <div className="c12-stage__pane">
        <Pane c={c} open={open} />
      </div>
    </div>
  );
}
