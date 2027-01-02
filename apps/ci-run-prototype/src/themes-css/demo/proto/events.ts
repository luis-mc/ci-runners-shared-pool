// LOOK270 (WP1): live events. Each clock change is diffed (second t-1 against t) and the changes are sent the way the
// controller's stream would send them: job.queued, job.waiting, job.started, job.finished, machine.state, machine.load.
import { MACHINES, machineStateAt } from '../../../data';
import { JOB_RECS, jobAt } from '../../../model';
import type { Mock } from '../fixtures';
import { protoClock, isoOf } from './clock';
import { apiJob, apiMachine, apiOverview, machineLoad } from './build';

let seq = 1;
const base = (type: string) => ({ id: String(seq++), type, at: isoOf(protoClock.t) });

export function startEvents(mock: Mock): void {
  protoClock.onTick((prev, next) => {
    const jump = Math.abs(next - prev) !== 1;
    for (const d of JOB_RECS) {
      const a = jobAt(d, prev).state;
      const v = jobAt(d, next);
      if (a === v.state) continue;
      if (v.state === 'upcoming') continue;
      const type =
        v.state === 'waiting'
          ? a === 'upcoming'
            ? 'job.queued'
            : 'job.waiting'
          : v.state === 'running'
            ? 'job.started'
            : 'job.finished';
      mock.emit({ ...base(type), job: apiJob(v) } as { id: string; type: string });
    }
    for (const m of MACHINES) {
      if (machineStateAt(m, prev) !== machineStateAt(m, next))
        mock.emit({ ...base('machine.state'), machine: apiMachine(m, next) } as {
          id: string;
          type: string;
        });
      mock.emit({
        ...base('machine.load'),
        load: { machine_id: m.id, load: machineLoad(m, next) },
      } as { id: string; type: string });
    }
    if (jump)
      mock.emit({ ...base('snapshot'), snapshot: apiOverview(next) } as {
        id: string;
        type: string;
      });
  });
}
