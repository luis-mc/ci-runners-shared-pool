// LOOK120: Pulse's visual: the strip of big numbers with block sparklines (shared `StatTile` with its trend, which
// Pulse paints as live pulses) over the last minute of the simulated clock, then each machine's slots (shared
// `SlotRow`) and the jobs on it, each a link.
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Pane, SlotRow, StatTile, Status } from '@crsp/ui';
import { poolAt } from '../pool';
import type { LayoutVisual, VisualProps } from './types';

const SPAN = 60;

function PulseVisual({ pool, jobPath, machinePath }: VisualProps) {
  const history = useMemo(
    () => Array.from({ length: SPAN }, (_, i) => poolAt(pool.t - (SPAN - 1 - i))),
    [pool.t],
  );
  const m0 = pool.machines[0];
  const count = (s: string) => (p: (typeof history)[number]) =>
    p.jobs.filter((j) => j.state === s).length;
  const series = {
    running: history.map(count('running')),
    waiting: history.map(count('waiting')),
    memory: history.map((p) => p.machines[0]?.memory ?? 0),
    cpu: history.map((p) => p.machines[0]?.cpu ?? 0),
  };
  const last = (v: number[]) => String(v[v.length - 1] ?? 0);
  const busy = pool.jobs.filter((j) => j.state === 'running' || j.state === 'waiting');
  return (
    <>
      <div className="p-meters">
        <StatTile
          label="Running"
          value={last(series.running)}
          unit="jobs"
          tone="ok"
          trend={series.running}
          note="last minute"
        />
        <StatTile
          label="Waiting"
          value={last(series.waiting)}
          unit="jobs"
          tone="warn"
          trend={series.waiting}
          note="last minute"
        />
        <StatTile
          label="Memory"
          value={last(series.memory)}
          unit={`% of ${m0?.memoryBudget ?? 0}%`}
          tone="time"
          trend={series.memory}
          note={m0?.name}
        />
        <StatTile
          label="CPU"
          value={last(series.cpu)}
          unit={`% of ${m0?.cpuBudget ?? 0}%`}
          tone="time"
          trend={series.cpu}
          note={m0?.name}
        />
      </div>
      {pool.machines.map((m) => (
        <Pane key={m.id} title={m.name} to={machinePath(m.id)} machine>
          <SlotRow used={m.used} total={m.slots.length} />
          <ul className="p-plain">
            {busy.map((j) => (
              <li key={j.id}>
                <Status
                  kind={j.state === 'running' ? 'running' : 'waiting'}
                  word={j.state}
                />{' '}
                <Link className="ds-link" to={jobPath(j.id)}>
                  {j.name}
                </Link>{' '}
                {j.line}
              </li>
            ))}
          </ul>
        </Pane>
      ))}
    </>
  );
}

export const visual: LayoutVisual = {
  name: 'Pulses',
  path: 'pulses',
  lead: 'The pool’s live numbers with their last minute as a pulse, then each machine’s slots and what runs or waits on it.',
  Component: PulseVisual,
};
