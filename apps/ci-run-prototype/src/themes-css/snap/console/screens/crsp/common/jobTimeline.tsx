// LOOK207 / LOOK212, ported by CRSP724 WP0: the ONE steps timeline adapter and what a job used. `JobStepsTimeline` draws a
// job's wait for a runner, then one line per step, on the shared RowTimeline from the one model's JobView (the same
// steps the log is built from), on the job page and under a Jobs list row. `JobUsage` is what the job's own runner used
// (resource use is per job; a run has none of its own). The runs timeline adapter is `runsTimeline.tsx`. Times are
// seconds since 1970; a step the controller dated (`startedAt`, `endedAt`) sits where GitHub put it, an undated step
// follows the one before it.
import {
  RowTimeline,
  Spark,
  type TLItem,
} from '@snap/ui';
import type { Schemas } from '../../../api/api';
import { clock, dur } from './format';
import type { Fact } from './facts';
import type { JobView } from './model/types';
import { onClock, waitEnd } from './runsTimeline';
import { stepStatus } from './states';
import { WORDS } from './words';

export { noLogWord } from './words';

const NOWHERE = { start: 0, end: 0, waiting: true } as const;

/** The job's steps on its own clock, from the same JobView the log is built from. */
export function stepItems(
  job: JobView,
  t: number,
  onStep?: (n: number) => void,
  picked?: number,
): TLItem[] {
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
    const has = s.state !== 'pending' && s.state !== 'skipped';
    const from = s.startedAt ?? at;
    const to = s.endedAt ?? from + s.secs;
    if (has) at = to;
    const st = stepStatus(s.state);
    const value = has ? dur(s.secs) : st.word;
    return {
      id: `${id}-s${s.n}`,
      label: s.name,
      status: st.kind,
      ...(has ? { start: from, end: to } : NOWHERE),
      value,
      words: has
        ? `${s.name}: ${s.state === 'running' ? 'running for' : s.state === 'failed' ? 'failed after' : s.state === 'cancelled' ? 'cancelled after' : 'took'} ${dur(s.secs)}, from ${clock(from)}.`
        : `${s.name}: ${value}.`,
      // LOOK294: only a step that ran has a log to open; a step that did not run is a plain row.
      onPress: onStep && has ? () => onStep(s.n) : undefined,
      selected: has && picked === s.n,
    };
  });
  return [wait, ...steps];
}

/** LOOK297: the same rows and axis for the one Steps frame (the log part draws them and opens a step's lines under its row). */
export interface JobLogTimeline {
  label: string;
  lead: readonly TLItem[];
  rows: ReadonlyMap<number, TLItem>;
  order: readonly number[];
  from: number;
  to?: number | undefined;
  now?: number | undefined;
  tick: (x: number) => string;
  legend?: string | undefined;
  emptyText: string;
}

export function jobLogTimeline(job: JobView, t: number, picked?: number): JobLogTimeline {
  const live = job.state === 'running' || job.state === 'waiting';
  const timed = onClock(job);
  const from = job.def.queuedAt;
  const all = stepItems(job, t, undefined, picked);
  const lead = all.slice(0, 1);
  const rows = new Map(job.steps.map((st, i) => [st.n, all[i + 1] as TLItem] as const));
  return {
    label: `Steps of ${job.def.name}`,
    lead,
    rows,
    order: job.steps.map((st) => st.n),
    from: timed ? from : 0,
    to: timed ? undefined : 1,
    now: live ? t : undefined,
    tick: (x) => (timed ? (x <= from ? '0 s' : `+${dur(x - from)}`) : ''),
    legend: WORDS.stepLegend,
    emptyText: WORDS.noStepYet,
  };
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
  const legend = WORDS.stepLegend;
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

/** What the job's own runner measured, as the card shows it. Percent is of the size the job asked for (its label). */
export interface JobUsageData {
  /** `%` when the job's size is known (cpus and GB from its label), else `cores` and `GB`. */
  unit: '%' | 'cores';
  cpuAvg: number;
  cpuPeak: number;
  memPeak: number;
  cpuSeries: readonly number[];
  memSeries: readonly number[];
}

/** The measured samples of `/jobs/{id}/resources` as the card's numbers. `size` is the job's size from `sizeOf(labels)`. */
export function usageOf(
  r: Pick<Schemas['JobResources'], 'samples'>,
  size: { cpus: number; gb: number } | undefined,
): JobUsageData | undefined {
  const GB = 1_000_000_000;
  const known = r.samples.filter((s) => s.known !== false);
  if (known.length === 0) return undefined;
  const cpu = known.map((s) => s.cpu_cores);
  const mem = known.map((s) => s.memory_bytes / GB);
  const pct = (v: number, of: number) => Math.round((v / of) * 100);
  const cpuS = size
    ? cpu.map((v) => pct(v, size.cpus))
    : cpu.map((v) => Math.round(v * 10) / 10);
  const memS = size
    ? mem.map((v) => pct(v, size.gb))
    : mem.map((v) => Math.round(v * 10) / 10);
  return {
    unit: size ? '%' : 'cores',
    cpuAvg: Math.round((cpuS.reduce((a, b) => a + b, 0) / cpuS.length) * 10) / 10,
    cpuPeak: Math.max(...cpuS),
    memPeak: Math.max(...memS),
    cpuSeries: cpuS,
    memSeries: memS,
  };
}

/** What the job's own runner used while the job ran: CPU, memory, and the two curves over the job's time. */
export function usageFacts(
  job: JobView,
  t: number,
  usage: JobUsageData | undefined,
): Fact[] {
  const d = job.def;
  if (!usage) return [];
  const live = job.state === 'running';
  const span = `${clock(d.startAt)} to ${live ? `now (${clock(t)})` : clock(d.startAt + job.elapsed)}`;
  const last = usage.cpuSeries[usage.cpuSeries.length - 1] ?? usage.cpuAvg;
  const unit = usage.unit === '%' ? '%' : '';
  const num = (v: number, kind: 'CPU' | 'Memory') =>
    usage.unit === '%' ? `${v}%` : `${v} ${kind === 'Memory' ? 'GB' : 'cores'}`;
  // The measuring words are the hover text of the two items (LOOK297); the line itself says what is measured.
  return [
    {
      name: 'CPU',
      value: (
        <span title={WORDS.usageLead}>
          {num(live ? last : usage.cpuAvg, 'CPU')} {live ? 'now' : 'avg'}{' '}
          <Spark
            label={`CPU of ${d.name}, ${span}`}
            values={[...usage.cpuSeries]}
            unit={unit}
            live={live}
          />
        </span>
      ),
    },
    {
      name: 'Memory',
      value: (
        <span title={WORDS.usageLead}>
          {num(usage.memPeak, 'Memory')} peak{' '}
          <Spark
            label={`Memory of ${d.name}, ${span}`}
            values={[...usage.memSeries]}
            unit={unit}
            live={live}
          />
        </span>
      ),
    },
    // SEAM (CRSP728): Disk written is left out until the controller measures it (`JobView.diskWrittenMb`).
    ...(job.diskWrittenMb !== undefined
      ? [{ name: WORDS.disk, value: `${job.diskWrittenMb} MB` }]
      : []),
  ];
}
