// LOOK120: the Sheet visual, "Worksheet": the pool as cells of the layout's worksheet. A band per machine, then a row
// per slot: the slot letter, a filled cell while it runs (progress as the cell's text), the job and its line. The parts
// are Sheet's own (`layouts/sheet/rows`, `grid`), imported by relative path; adopting this would need them exported from
// @crsp/ui.
import { Link } from 'react-router-dom';
import { Blank, Cell, Row } from '../../../../packages/ui/src/layouts/sheet/rows';
import { useTracks } from '../../../../packages/ui/src/layouts/sheet/grid';
import type { LayoutVisual, VisualProps } from './types';

function Worksheet({ pool, jobPath, machinePath }: VisualProps) {
  const n = useTracks();
  const wide = n > 2;
  const rows = [];
  for (const m of pool.machines) {
    rows.push(
      <Row key={`h-${m.id}`} band>
        <Cell c={0} s={n} className="sh-bandcell" fill="bg2">
          <span className="sh-band__t">
            {m.name.toUpperCase()} {m.used}/{m.slots.length}
          </span>
          <span className="sh-band__r">
            <Link to={machinePath(m.id)}>Open {m.name}</Link>
          </span>
        </Cell>
      </Row>,
    );
    const held = m.slots.filter((s) => s.jobId !== undefined);
    for (const s of held) {
      const j = pool.jobs.find((x) => x.id === s.jobId);
      const tone = !j ? 'off' : j.state === 'failed' ? 'problem' : 'ok';
      rows.push(
        <Row key={`${m.id}-${s.n}`}>
          <Cell c={0} s={1} muted>
            slot {s.n}
          </Cell>
          {j ? (
            <>
              <Cell
                c={1}
                s={wide ? 2 : 1}
                tone={tone}
                fill={j.state === 'failed' ? 'problem' : 'busy'}
              >
                {j.state === 'failed' ? '✕ failed' : `● ${Math.round(j.progress)}%`}
              </Cell>
              {wide ? (
                <Cell c={3} s={n - 3} strong>
                  <Link to={jobPath(j.id)}>
                    {j.name} #{j.runNumber}
                  </Link>{' '}
                  {j.line}
                </Cell>
              ) : null}
            </>
          ) : (
            <Cell c={1} s={n - 1} muted>
              free
            </Cell>
          )}
        </Row>,
      );
      if (j && !wide)
        rows.push(
          <Row key={`${m.id}-${s.n}-n`}>
            <Cell c={0} s={n}>
              <Link to={jobPath(j.id)}>
                {j.name} #{j.runNumber}
              </Link>{' '}
              {j.line}
            </Cell>
          </Row>,
        );
    }
    rows.push(
      <Row key={`f-${m.id}`}>
        <Cell c={0} s={n} muted>
          {m.slots.length - held.length} slots free
        </Cell>
      </Row>,
    );
    rows.push(<Blank key={`b-${m.id}`} k={`b-${m.id}`} />);
  }
  const waiting = pool.jobs.filter((j) => j.state === 'waiting');
  rows.push(
    <Row key="wh" band tint="waiting">
      <Cell c={0} s={n} className="sh-bandcell">
        <span className="sh-band__t">◷ WAITING {waiting.length}</span>
      </Cell>
    </Row>,
  );
  if (waiting.length === 0)
    rows.push(
      <Row key="wn">
        <Cell c={0} s={n} tone="ok">
          ✓ Nothing waits for a slot
        </Cell>
      </Row>,
    );
  for (const j of waiting)
    rows.push(
      <Row key={`w-${j.id}`}>
        <Cell c={0} s={n} tone="waiting">
          ◷{' '}
          <Link to={jobPath(j.id)}>
            {j.name} #{j.runNumber}
          </Link>{' '}
          {j.waitWhy ?? j.line}
        </Cell>
      </Row>,
    );
  return (
    <div role="rowgroup" className="sh-rows" data-screen="pool">
      {rows}
    </div>
  );
}

export const visual: LayoutVisual = {
  name: 'Worksheet',
  path: 'worksheet',
  lead: 'The pool as worksheet rows: a band per machine, a row per slot with its job, then the jobs that wait.',
  plain: undefined,
  Component: Worksheet,
};
