// Orbit workspace (c14): the map, the tree and the table of one pool, one switch (remembered), a pause with a lasting
// mark, the side pane (a full sheet on a phone), the folded pool and the seven gates unrolled under the picture.
import { useEffect, useMemo, useState } from 'react';
import type { ConceptProps, GraphClock, PoolGraph } from '../../screens.ts';
import { initialLive } from '../../graph.ts';
import { FoldedMap, summarise } from './Folded.tsx';
import { OrbitMap } from './OrbitMap.tsx';
import { orbit, useOrbit } from './store.ts';
import { GateStrip, NodeTable, Pane, Tree, ViewSwitch } from './views.tsx';

export function useMedia(q: string): boolean {
  const [on, setOn] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(q).matches,
  );
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setOn(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return on;
}

/** The big pool as a graph the helpers read: the base gates and words over the 120 machines. */
export function useBigPool(graph: PoolGraph): PoolGraph {
  return useMemo(() => ({ ...graph, ...graph.big }), [graph]);
}

export function Controls({ props, clock }: { props: ConceptProps; clock: GraphClock }) {
  const { ui } = props;
  const g = ui.graph;
  const o = useOrbit();
  return (
    <div className="c14-controls">
      <ViewSwitch ui={ui} view={o.view} />
      <button
        type="button"
        className="c14-btn"
        aria-pressed={clock.paused}
        onClick={clock.toggle}
        data-paused={clock.paused ? 'true' : undefined}
      >
        <span aria-hidden="true">{clock.paused ? '▶' : '‖'}</span>{' '}
        {clock.paused ? g.live.resume : g.live.pause} <kbd>p</kbd>
      </button>
      {clock.paused ? (
        <span className="c14-paused" role="status">
          {g.live.paused} · {clock.held} {g.live.held}
        </span>
      ) : null}
      <div className="c14-seg" role="group" aria-label={g.fold.by}>
        <button
          type="button"
          aria-pressed={!o.folded}
          onClick={() => orbit.setFolded(false)}
        >
          {g.fold.open}
        </button>
        <button
          type="button"
          aria-pressed={o.folded}
          onClick={() => orbit.setFolded(true)}
        >
          {g.fold.folded}
        </button>
      </div>
      <span className="c14-saved">
        <span aria-hidden="true">▲</span> {ui.tiles.minutesSaved}{' '}
        <b>{clock.live.savedMinutes}</b>
      </span>
    </div>
  );
}

export function Workspace({ props, clock }: { props: ConceptProps; clock: GraphClock }) {
  const { ui, graph, href } = props;
  const g = ui.graph;
  const o = useOrbit();
  const phone = useMedia('(max-width: 699px)');
  const big = useBigPool(graph);
  const bigLive = useMemo(() => initialLive(big), [big]);
  const pool = o.folded ? big : graph;
  const live = o.folded ? bigLive : clock.live;

  // Preselect the waiting job that needs the owner: the wire that ends in the air.
  useEffect(() => {
    if (phone) return;
    const first =
      graph.gates.stops.find((s) => s.gate === 1)?.job ?? graph.gates.stops[0]?.job;
    if (first) orbit.preselect(first);
  }, [phone, graph]);

  // Keys: Escape lets go of the node, p pauses.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')
      )
        return;
      if (e.key === 'Escape') {
        orbit.select(null);
        orbit.openSystem(null);
      }
      if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey)
        clock.toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clock]);

  const close = () => {
    orbit.select(null);
    orbit.openSystem(null);
  };
  const showPane = !phone || o.sel !== null;
  const sums = useMemo(
    () => (o.folded ? summarise(big, bigLive) : []),
    [o.folded, big, bigLive],
  );
  void sums;

  return (
    <section className="c14-ws" aria-label={g.title} data-view={o.view}>
      <div className="c14-ws__main">
        <Controls props={props} clock={clock} />
        <div className="c14-stage">
          {o.view === 'map' ? (
            o.folded ? (
              <FoldedMap
                ui={ui}
                graph={big}
                live={bigLive}
                sel={o.sel}
                onSelect={orbit.select}
                gate={o.gate}
                openSystem={o.openSystem}
                onOpen={orbit.openSystem}
              />
            ) : (
              <OrbitMap
                ui={ui}
                graph={graph}
                live={clock.live}
                fresh={clock.fresh}
                sel={o.sel}
                onSelect={orbit.select}
                gate={o.gate}
              />
            )
          ) : o.view === 'tree' ? (
            <Tree ui={ui} graph={pool} live={live} sel={o.sel} onSelect={orbit.select} />
          ) : (
            <NodeTable
              ui={ui}
              graph={pool}
              live={live}
              sel={o.sel}
              onSelect={orbit.select}
            />
          )}
        </div>
        <GateStrip
          ui={ui}
          graph={pool}
          live={live}
          gate={o.gate}
          onGate={orbit.setGate}
        />
      </div>
      {showPane ? (
        <div className="c14-ws__side" data-sheet={phone ? 'true' : undefined}>
          <Pane
            ui={ui}
            graph={pool}
            live={live}
            sel={o.sel}
            onSelect={orbit.select}
            onClose={close}
            href={href}
            sheet={phone}
          />
        </div>
      ) : null}
    </section>
  );
}
