// LOOK95: the Gate Board Pool body in the approved prototype's arrangement: the route strip, the four counts in one
// panel, then on the Overview tab a switch between "Where the jobs are" (the board with the rack and the one elbow over
// both) and "The pool as a map", and below it the open tab. The tabs, the open tab and the counts the console draws are
// kept: the tabs stay under the counters, the open tab is the console's own (the queue plan, the running jobs, the
// labels), so nothing the shipped page shows is dropped.
import { useState } from 'react';
import { Page, PageHeader } from '../../../components/layout';
import type { PoolTemplateProps } from '../../registry';
import { GatesPoolMap } from './PoolMap';
import { Counters, LiveView, boardStrip, countersOf } from './GatesOverview';

type Show = 'board' | 'map';
const SHOWS: readonly (readonly [Show, string])[] = [
  ['board', 'Where the jobs are'],
  ['map', 'The pool as a map'],
];

export function GatesPool({ title, lead, data, slots }: PoolTemplateProps) {
  const [sel, setSel] = useState<number | null>(null);
  const [show, setShow] = useState<Show>('board');
  const view = data?.overview?.view;
  const board = view?.board;
  const overview = data?.tab === 'overview' ? data.overview : undefined;
  const counts = view?.counts ? countersOf(view, false) : [];
  return (
    <Page>
      <PageHeader title={title} lead={lead} cli={data?.cli} />
      <div className="gb-stack">
        {data?.tab === 'overview' ? boardStrip(board, sel, () => setSel(null)) : null}
        {slots.tiles && counts.length > 0 ? (
          <section className="gb-panel gb-panel--counters" aria-label="The pool">
            <Counters items={counts} />
          </section>
        ) : (
          slots.tiles
        )}
        {slots.tabs}
        {overview && board ? (
          <>
            <div role="group" aria-label="Show" className="gb-seg">
              {SHOWS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="gb-seg__b"
                  aria-pressed={show === id}
                  onClick={() => setShow(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {show === 'board' ? (
              <LiveView data={overview} board={board} sel={sel} onSelect={setSel} />
            ) : (
              <GatesPoolMap data={overview} />
            )}
          </>
        ) : null}
        <div className="gb-outlet">{slots.outlet}</div>
      </div>
    </Page>
  );
}
