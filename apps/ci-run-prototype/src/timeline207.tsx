// LOOK207: the run page and the job page draw progress with the shared RowTimeline (rowtimeline.tsx) from the SAME
// job data the log viewer reads (data.ts `jobAt` / `runAt`), so a step or a job is listed with the same name, state
// and time in the timeline and in the log. `JobStepsTimeline`: the wait for a runner, then one line per step on the
// job's clock; pressing a step opens it in the JobLogViewer below. `RunJobsTimeline`: one line per job of the run;
// pressing a job picks it in the run's log area. `JobUsage`: what the job's own runner used (shared FactGrid, Bar,
// Spark). Words in `WORDS207`. Styles: the `/* LOOK207 */` block of proto.css; tokens only.
import { Link } from 'react-router-dom';
import { FactGrid, Spark, type StatusKind } from '@crsp/ui';
import { RowTimeline, type TLItem } from './rowtimeline';
import { Bar } from './bars11';
import { dur, isFailedState, type JobView, type RunView, type StepState } from './data';
import { clock, machineById, runnerShort } from './fleet';
import { metricsOf } from './ia11';
import { runnerPath } from './places';
import { jobPath, machinePath } from './pool';

/** The words of the LOOK207 parts (content). */
export const WORDS207 = {
  wait: 'Waiting for a runner',
  notStarted: 'not started',
  notQueued: 'not queued yet',
  skipped: 'skipped',
  usageTitle: 'What this job used',
  usageLead: 'Measured on the runner while the job ran. Not the whole machine.',
  usageEmpty: 'Shown once the job starts on a runner.',
  stepLegend: 'Press a step to open its log below.',
  jobLegend: 'Press a job to open its log below.',
  noStepYet: 'The job has not started: no step has a time yet.',
} as const;

const STEP_KIND: Record<StepState, StatusKind> = {
  pending: 'off',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  skipped: 'off',
  cancelled: 'off',
};

const JOB_KIND: Record<JobView['state'], StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  'timed out': 'failed',
  skipped: 'off',
  cancelled: 'off',
  upcoming: 'off',
};

const NOWHERE = { start: 0, end: 0, waiting: true } as const;

/** A job that has a place on the clock: it was queued (it waits, runs, ended, or was cancelled in the queue). */
const onClock = (j: JobView) => j.state !== 'upcoming' && j.state !== 'skipped';

/** The second the job's wait for a runner ended (now while it still waits). */
function waitEnd(j: JobView, t: number): number {
  if (j.state === 'waiting') return t;
  if (j.state === 'cancelled' && j.endedAt !== undefined && j.endedAt <= j.def.startAt) return j.endedAt;
  return j.def.startAt;
}

/** The job's steps on its own clock (simulated seconds), from the same JobView the log is built from. */
function stepItems(job: JobView, t: number, onStep?: (n: number) => void, picked?: number): TLItem[] {
  const id = job.def.id;
  const live = onClock(job);
  const we = waitEnd(job, t);
  const wait: TLItem = live
    ? {
        id: `${id}-wait`,
        label: WORDS207.wait,
        status: job.state === 'waiting' ? 'waiting' : 'ok',
        waitFrom: job.def.queuedAt,
        start: we,
        end: we,
        waiting: true,
        value: dur(we - job.def.queuedAt),
        words: `${WORDS207.wait}: ${job.state === 'waiting' ? 'waits' : 'waited'} ${dur(we - job.def.queuedAt)}, queued ${clock(job.def.queuedAt)}${job.state === 'waiting' ? '' : `, taken ${clock(we)}`}.`,
      }
    : {
        id: `${id}-wait`,
        label: WORDS207.wait,
        status: 'off',
        ...NOWHERE,
        value: job.state === 'skipped' ? WORDS207.skipped : WORDS207.notQueued,
        words: `${WORDS207.wait}: ${job.state === 'skipped' ? 'the job was skipped' : 'the job is not queued yet'}.`,
      };
  let at = job.def.startAt;
  const steps = job.steps.map((s): TLItem => {
    const from = at;
    const has = s.state !== 'pending' && s.state !== 'skipped';
    if (has) at += s.secs;
    const value = s.state === 'pending' ? WORDS207.notStarted : s.state === 'skipped' ? WORDS207.skipped : dur(s.secs);
    return {
      id: `${id}-s${s.n}`,
      label: s.name,
      status: STEP_KIND[s.state],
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

/** The job on its own clock: the wait for a runner (hatched), then each step. An upcoming job has no bars. */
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
  return (
    <RowTimeline
      label={`Steps of ${job.def.name}`}
      groups={[{ id: String(job.def.id), items: stepItems(job, t, onStep, picked) }]}
      from={timed ? from : 0}
      to={timed ? undefined : 1}
      now={live ? t : undefined}
      tick={(x) => (timed ? (x <= from ? '0 s' : `+${dur(x - from)}`) : '')}
      emptyText={WORDS207.noStepYet}
      legend={timed ? WORDS207.stepLegend : `${WORDS207.noStepYet} ${WORDS207.stepLegend}`}
    />
  );
}

/** The jobs of a run on one clock: wait hatched, run solid, now line; pressing a job picks it in the log area. */
export function RunJobsTimeline({
  run,
  t,
  picked,
  onPick,
}: {
  run: RunView;
  t: number;
  picked?: number | undefined;
  onPick?: ((id: number) => void) | undefined;
}) {
  const open = run.state === 'running' || run.state === 'failing' || run.state === 'waiting';
  const from = run.startAt;
  const items = run.jobs.map((j): TLItem => {
    const timed = onClock(j);
    const we = waitEnd(j, t);
    const ran = j.state === 'waiting' || (j.state === 'cancelled' && j.endedAt !== undefined && j.endedAt <= j.def.startAt);
    const value =
      j.state === 'upcoming'
        ? WORDS207.notQueued
        : j.state === 'skipped'
          ? WORDS207.skipped
          : j.state === 'waiting'
            ? `waits ${dur(j.waited)}`
            : ran
              ? 'cancelled'
              : dur(j.elapsed);
    return {
      id: String(j.def.id),
      label: j.def.name,
      status: JOB_KIND[j.state],
      ...(timed
        ? {
            waitFrom: j.def.queuedAt,
            start: we,
            end: ran ? we : j.def.startAt + j.elapsed,
            waiting: ran,
          }
        : NOWHERE),
      value,
      words: `${j.def.name}: ${j.state}${timed ? `, queued ${clock(j.def.queuedAt)}, waited ${dur(we - j.def.queuedAt)}${ran ? '' : `, ran ${dur(j.elapsed)}`}` : ''}.`,
      onPress: onPick ? () => onPick(j.def.id) : undefined,
      to: jobPath(j.def.id),
      selected: picked === j.def.id,
    };
  });
  return (
    <RowTimeline
      label={`Jobs of ${run.def.title}`}
      groups={[{ id: String(run.def.id), items }]}
      from={from}
      now={open ? t : undefined}
      tick={(x) => (x <= from ? '0 s' : `+${dur(x - from)}`)}
      emptyText="No job is queued yet."
      legend={WORDS207.jobLegend}
    />
  );
}

/** The title of the usage card: what and where, "What this job used on Mac mini (mac-2)". */
export function usageTitle(job: JobView): string {
  const d = job.def;
  const m = machineById(d.machine);
  return `${WORDS207.usageTitle} on ${m?.name ?? d.machine}${d.runner ? ` (${runnerShort(d.runner, d.machine)})` : ''}`;
}

/** What the job's own runner used while the job ran: CPU, memory, disk, and the two curves over the job's time. */
export function JobUsage({ job, t }: { job: JobView; t: number }) {
  const d = job.def;
  const ran = d.runner !== '' && (job.state === 'running' || job.state === 'passed' || isFailedState(job.state) || (job.state === 'cancelled' && job.elapsed > 0));
  const machine = machineById(d.machine);
  const where = (
    <>
      {machine && machine.runners.length ? (
        <Link className="ds-link" to={machinePath(machine.id)}>
          {machine.name}
        </Link>
      ) : (
        (machine?.name ?? d.machine)
      )}
      {d.runner && machine?.runners.length ? (
        <>
          {' ('}
          <Link className="ds-link" to={runnerPath(d.machine, d.runner)}>
            {runnerShort(d.runner, d.machine)}
          </Link>
          {')'}
        </>
      ) : d.runner ? (
        ` (${d.runner})`
      ) : null}
    </>
  );
  if (!ran)
    return (
      <div className="p-use207">
        <p className="p-use207__lead">
          On {where}. {WORDS207.usageEmpty}
        </p>
      </div>
    );
  const m = metricsOf({ id: String(d.id), name: d.name });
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
        On {where}. {WORDS207.usageLead}
      </p>
      <FactGrid
        dense
        items={[
          { name: live ? 'CPU now' : 'CPU on average', value: <Bar label="CPU" value={live ? now : m.cpuAvg} /> },
          { name: 'Memory at its peak', value: <Bar label="Memory" value={Math.max(...mem)} /> },
          { name: 'Disk written', value: `${Math.round((m.diskIoMb * part) / m.cpuSeries.length)} MB` },
          { name: `CPU, ${span}`, value: <Spark label={`CPU of ${d.name}, ${span}`} values={cpu} unit="%" live={live} /> },
          { name: `Memory, ${span}`, value: <Spark label={`Memory of ${d.name}, ${span}`} values={mem} unit="%" live={live} /> },
        ]}
      />
    </div>
  );
}

/** A job that never reached a runner says so in the log area too. */
export function noLogWord(job: JobView): string | undefined {
  if (job.state === 'upcoming') return 'No log yet: the job has not started.';
  if (job.state === 'waiting') return 'No log yet: the job waits for a runner.';
  if (job.state === 'skipped') return 'No log: the job was skipped.';
  if (job.state === 'cancelled' && !job.steps.some((s) => s.state !== 'pending'))
    return 'No log: the job was cancelled before a runner took it.';
  return undefined;
}

