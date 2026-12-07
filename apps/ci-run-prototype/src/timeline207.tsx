// LOOK207 / LOOK212 (WP-B): the ONE jobs (steps) timeline adapter and what a job used. `JobStepsTimeline` draws a
// job's wait for a runner, then one line per step, on the shared RowTimeline from the one model's JobView (the same
// steps the log viewer reads), on the job page and under a Jobs list row. `JobUsage` is what the job's own runner used
// (resource use is per job; a run has none of its own). The runs timeline adapter is runstimeline204 `RunsTimeline`.
import { FactGrid, Spark } from '@crsp/ui';
import { RowTimeline, type TLItem } from './rowtimeline';
import { Bar } from './bars11';
import { clock, dur, isFailedState, machineLabel, runnerShort } from './data';
import { metricsOf, type JobView } from './model';
import { stepStatus } from './states';
import { RanOn } from './links';
import { WORDS } from './words';
import { onClock, waitEnd } from './runstimeline204';

export { noLogWord } from './words';

const NOWHERE = { start: 0, end: 0, waiting: true } as const;

/** The job's steps on its own clock (simulated seconds), from the same JobView the log is built from. */
function stepItems(job: JobView, t: number, onStep?: (n: number) => void, picked?: number): TLItem[] {
  const id = job.def.id;
  const live = onClock(job);
  const we = waitEnd(job, t);
  const wait: TLItem = live
    ? {
        id: `${id}-wait`,
        label: WORDS.wait,
        status: job.state === 'waiting' ? 'waiting' : 'ok',
        waitFrom: job.def.queuedAt,
        start: we,
        end: we,
        waiting: true,
        value: dur(we - job.def.queuedAt),
        words: `${WORDS.wait}: ${job.state === 'waiting' ? 'waits' : 'waited'} ${dur(we - job.def.queuedAt)}, queued ${clock(job.def.queuedAt)}${job.state === 'waiting' ? '' : `, taken ${clock(we)}`}.`,
      }
    : {
        id: `${id}-wait`,
        label: WORDS.wait,
        status: 'off',
        ...NOWHERE,
        value: job.state === 'skipped' ? WORDS.skipped : WORDS.notQueued,
        words: `${WORDS.wait}: ${job.state === 'skipped' ? 'the job was skipped' : 'the job is not queued yet'}.`,
      };
  let at = job.def.startAt;
  const steps = job.steps.map((s): TLItem => {
    const from = at;
    const has = s.state !== 'pending' && s.state !== 'skipped';
    if (has) at += s.secs;
    const st = stepStatus(s.state);
    const value = has ? dur(s.secs) : st.word;
    return {
      id: `${id}-s${s.n}`,
      label: s.name,
      status: st.kind,
      ...(has ? { start: from, end: from + s.secs } : NOWHERE),
      value,
      words: has
        ? `${s.name}: ${s.state === 'running' ? 'running for' : s.state === 'failed' ? 'failed after' : s.state === 'cancelled' ? 'cancelled after' : 'took'} ${dur(s.secs)}, from ${clock(from)}.`
        : `${s.name}: ${value}.`,
      onPress: onStep ? () => onStep(s.n) : undefined,
      selected: picked === s.n,
    };
  });
  return [wait, ...steps];
}

/** The job on its own clock: the wait for a runner (hatched), then each step. A job not queued yet has no bars. */
export function JobStepsTimeline({
  job,
  t,
  onStep,
  picked,
}: {
  job: JobView;
  t: number;
  onStep?: ((n: number) => void) | undefined;
  picked?: number | undefined;
}) {
  const live = job.state === 'running' || job.state === 'waiting';
  const timed = onClock(job);
  const from = job.def.queuedAt;
  const legend = onStep ? WORDS.stepLegend : undefined;
  return (
    <RowTimeline
      label={`Steps of ${job.def.name}`}
      groups={[{ id: String(job.def.id), items: stepItems(job, t, onStep, picked) }]}
      from={timed ? from : 0}
      to={timed ? undefined : 1}
      now={live ? t : undefined}
      tick={(x) => (timed ? (x <= from ? '0 s' : `+${dur(x - from)}`) : '')}
      emptyText={WORDS.noStepYet}
      legend={timed ? legend : [WORDS.noStepYet, legend].filter(Boolean).join(' ')}
    />
  );
}

/** The title of the usage card: what and where, "What this job used on Mac mini (tart-2)". */
export function usageTitle(job: JobView): string {
  const d = job.def;
  return `${WORDS.usageTitle} on ${machineLabel(d.machine)}${d.runner ? ` (${runnerShort(d.runner, d.machine)})` : ''}`;
}

/** What the job's own runner used while the job ran: CPU, memory, disk, and the two curves over the job's time. */
export function JobUsage({ job, t }: { job: JobView; t: number }) {
  const d = job.def;
  const ran =
    d.runner !== '' &&
    (job.state === 'running' || job.state === 'passed' || isFailedState(job.state) || (job.state === 'cancelled' && job.elapsed > 0));
  const where = <RanOn machine={d.machine} runner={d.runner} />;
  if (!ran)
    return (
      <div className="p-use207">
        <p className="p-use207__lead">
          On {d.runner ? where : machineLabel(d.machine)}. {WORDS.usageEmpty}
        </p>
      </div>
    );
  const m = metricsOf({ id: d.id, name: d.name });
  const live = job.state === 'running';
  const total = Math.max(1, d.steps.reduce((s, x) => s + x.secs, 0));
  // The curves cover the job's own time: from its start to its end, or to now while it runs.
  const part = live ? Math.max(1, Math.ceil((m.cpuSeries.length * job.elapsed) / total)) : m.cpuSeries.length;
  const cpu = m.cpuSeries.slice(0, part);
  const mem = m.memSeries.slice(0, part);
  const now = cpu[cpu.length - 1] ?? m.cpuAvg;
  const span = `${clock(d.startAt)} to ${live ? `now (${clock(t)})` : clock(d.startAt + job.elapsed)}`;
  return (
    <div className="p-use207">
      <p className="p-use207__lead">
        On {where}. {WORDS.usageLead}
      </p>
      <FactGrid
        dense
        items={[
          { name: live ? WORDS.cpuNow : WORDS.cpuAvg, value: <Bar label="CPU" value={live ? now : m.cpuAvg} /> },
          { name: WORDS.memPeak, value: <Bar label="Memory" value={Math.max(...mem)} /> },
          { name: WORDS.disk, value: `${Math.round((m.diskIoMb * part) / m.cpuSeries.length)} MB` },
          { name: `CPU, ${span}`, value: <Spark label={`CPU of ${d.name}, ${span}`} values={cpu} unit="%" live={live} /> },
          { name: `Memory, ${span}`, value: <Spark label={`Memory of ${d.name}, ${span}`} values={mem} unit="%" live={live} /> },
        ]}
      />
    </div>
  );
}
