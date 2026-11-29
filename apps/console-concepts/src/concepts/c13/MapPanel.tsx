// Concept 13: the map section. A toolbar (view switch, pause, fold, find, the saved counter), the legend, then the
// board, the tree or the table, and the pane of the chosen node beside it.
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useC13 } from './ctx.ts';
import type { FoldBy, MapMode } from './ctx.ts';
import * as M from './model.ts';
import { Board } from './Board.tsx';
import { Pane, TableView, TreeView } from './Views.tsx';

const MODES: readonly MapMode[] = ['map', 'tree', 'table'];
const MODE_GLYPH: Record<MapMode, string> = { map: '▦', tree: '├', table: '≡' };
const FOLDS: readonly FoldBy[] = ['system', 'size', 'repository'];

/** Find a node by its name, with or without its kind in front: `machine build-linux-01`, `label pool-infra`. */
function find(c: ReturnType<typeof useC13>, text: string): string | null {
  const g = c.p.ui.graph;
  const q = text.trim().toLowerCase();
  if (!q) return null;
  const kinds: Record<string, string> = {};
  for (const [k, w] of Object.entries(g.nodeKind)) kinds[w.toLowerCase()] = k;
  kinds.repo = 'repository';
  const [first, ...rest] = q.split(/\s+/);
  const kind = first && rest.length > 0 ? kinds[first] : undefined;
  const name = kind ? rest.join(' ') : q;
  const pick = (v: M.View) =>
    v.body.nodes.find(
      (n) =>
        n.name.toLowerCase() === name &&
        (!kind || n.kind === kind) &&
        ['machine', 'repository', 'label', 'job', 'runner'].includes(n.kind),
    );
  return (pick(c.small) ?? pick(c.big))?.id ?? null;
}

export function Toolbar() {
  const c = useC13();
  const { ui, data } = c.p;
  const g = ui.graph;
  const [miss, setMiss] = useState(false);
  const clock = c.clock;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem('find') as HTMLInputElement;
    const id = find(c, input.value);
    setMiss(id === null);
    if (id === null) return;
    const inBig = c.big.idx.byId.has(id) && !c.small.idx.byId.has(id);
    if (inBig !== c.folded) c.setFolded(inBig);
    c.select(id);
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
    }, 60);
  };
  const saved = clock.live.savedMinutes;
  const unit = data.overview.savingsTiles[0]?.unit ?? '';
  return (
    <div className="c13-toolbar">
      <div className="c13-toolbar__row">
        <div role="group" aria-label={g.view.label} className="c13-seg">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={c.mode === m}
              onClick={() => c.setMode(m)}
              className="c13-seg__btn"
            >
              <span aria-hidden="true">{MODE_GLYPH[m]}</span> {g.view[m]}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="c13-btn c13-pause"
          aria-pressed={clock.paused}
          onClick={clock.toggle}
          disabled={clock.reduced}
        >
          <span aria-hidden="true">{clock.paused ? '▶' : '❚❚'}</span>{' '}
          {clock.paused ? g.live.resume : g.live.pause}
        </button>
        {clock.paused ? (
          <span className="c13-paused" role="status">
            <span aria-hidden="true">■</span> {g.live.paused}
            <span className="c13-paused__n">
              {clock.held} {g.live.held}
            </span>
          </span>
        ) : (
          <span className="c13-live" aria-hidden="true">
            ● {c.p.nav.header.live}
          </span>
        )}
        <span className="c13-saved" title={g.live.saved}>
          <span className="c13-saved__k">{g.live.saved}</span>
          <span className="c13-odo" aria-label={`${saved} ${unit}`}>
            {String(saved)
              .padStart(4, '0')
              .split('')
              .map((d, i) => (
                <span key={i} aria-hidden="true">
                  {d}
                </span>
              ))}
          </span>
          <span className="c13-saved__u">{unit}</span>
        </span>
      </div>
      <div className="c13-toolbar__row">
        <form className="c13-find" onSubmit={submit} role="search">
          <label>
            <span className="c13-find__k">{g.search.label}</span>
            <span className="c13-find__box">
              <span aria-hidden="true">❯</span>
              <input
                name="find"
                type="search"
                autoComplete="off"
                placeholder={g.search.placeholder}
                data-find="yes"
                onChange={() => setMiss(false)}
              />
            </span>
          </label>
          {miss ? (
            <span className="c13-find__miss" role="status" data-tone="problem">
              ✕ {g.search.none}
            </span>
          ) : null}
        </form>
        <div className="c13-fold-ctl">
          <button
            type="button"
            className="c13-btn"
            aria-pressed={c.folded}
            onClick={() => c.setFolded(!c.folded)}
          >
            <span aria-hidden="true">{c.folded ? '▣' : '▢'}</span>{' '}
            {c.big.body.nodes.filter((n) => n.kind === 'machine').length}{' '}
            {g.fold.machines}
          </button>
          {c.folded ? (
            <div role="group" aria-label={g.fold.by} className="c13-seg">
              {FOLDS.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={c.foldBy === f}
                  onClick={() => c.setFoldBy(f)}
                  className="c13-seg__btn"
                >
                  {g.fold[f]}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <ul className="c13-legend" aria-label={g.pane.youAreHere}>
        <li data-tone="info">▶ {g.jobState.running}</li>
        <li data-tone="info">◔ {g.jobState.starting}</li>
        <li data-tone="warn">◷ {g.jobState.queued}</li>
        <li data-tone="problem">⊘ {ui.shell.needsYou}</li>
        <li data-tone="ok">✓ {g.result.success}</li>
        <li data-tone="problem">✕ {g.result.failure}</li>
        <li data-tone="off">· {g.slot.free}</li>
      </ul>
    </div>
  );
}

export function MapSection({ heading = true }: { heading?: boolean }) {
  const c = useC13();
  const g = c.p.ui.graph;
  return (
    <section
      className="c13-map"
      aria-labelledby="c13-map-h"
      data-mode={c.mode}
      data-paused={c.clock.paused ? 'yes' : 'no'}
    >
      <h2 id="c13-map-h" className={heading ? 'c13-plate__title' : 'kit-sr'}>
        <span aria-hidden="true">▤</span> {g.title}
      </h2>
      <Toolbar />
      <div className="c13-mapbody" data-sel={c.sel ? 'yes' : 'no'}>
        <div className="c13-stage">
          {c.mode === 'map' ? (
            <Board />
          ) : c.mode === 'tree' ? (
            <TreeView />
          ) : (
            <TableView />
          )}
        </div>
        <Pane />
      </div>
    </section>
  );
}
