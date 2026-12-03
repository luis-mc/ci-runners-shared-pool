// The Gate Board arrangement of the run (LOOK96, ported from the approved prototype): the console's step board of the
// run's jobs, and beside it the rack of the machine the jobs sit on, its slots held by them. The board is the console's
// own part (a slot); the rack is the layout's own (`Trace.tsx`).
import type { RunTemplateProps } from '../registry';
import { Rack, type RackMachine } from './Trace';

/** The machines the run's jobs are placed on: slots held by the jobs, the rest of the held slots by other jobs. */
function rackOf(data: NonNullable<RunTemplateProps['data']>): RackMachine[] {
  const machines = data.machines ?? [];
  const ids = new Set(data.jobs.flatMap((j) => (j.machineId ? [j.machineId] : [])));
  return machines
    .filter((m) => ids.has(m.id))
    .map((m) => {
      const mine = data.jobs.filter((j) => j.machineId === m.id && j.state !== 'done');
      const total = Math.max(m.settings.job_slots, m.slots_used);
      const busy = m.slots_used > 0;
      return {
        id: m.id,
        name: m.name,
        state: busy ? 'busy' : m.online ? 'free' : 'off',
        glyph: busy ? '▶' : m.online ? '✓' : '○',
        stateLabel: busy ? 'Busy' : m.online ? 'Taking jobs' : 'Offline',
        slots: Array.from({ length: total }, (_, i) => {
          const n = i + 1;
          const text = `▣ ${m.name} ${n <= m.slots_used ? '■' : '□'}${n}`;
          const job = mine[i];
          return n <= m.slots_used
            ? { n, text, held: { id: job ? String(job.id) : `slot-${n}` } }
            : { n, text };
        }),
        tickets: Array.from({ length: total }, (_, i) => ({
          id: `${m.id}-${i + 1}`,
          text: `▣ ${m.name} #${i + 1}`,
        })),
      };
    });
}

export function GatesRun({ data, slots, children }: RunTemplateProps) {
  if (!data) return <>{children}</>;
  const rack = rackOf(data);
  const all = data.machines ?? [];
  return (
    <div className="gb-run">
      <div className="gb-run__board">{slots.details}</div>
      {rack.length > 0 ? (
        <div className="gb-run__rack">
          <Rack
            title={`Machines ${all.length}`}
            machines={rack}
            rest={{ count: all.length - rack.length, word: 'Machines' }}
          />
        </div>
      ) : null}
    </div>
  );
}
