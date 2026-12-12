// LOOK207 / LOOK212, ported by CRSP724 WP0: the ONE steps timeline adapter and what a job used. `JobStepsTimeline` draws a
// job's wait for a runner, then one line per step, on the shared RowTimeline from the one model's JobView (the same
// steps the log is built from), on the job page and under a Jobs list row. The runs timeline adapter is `runsTimeline.tsx`. Times are
// seconds since 1970; a step the controller dated (`startedAt`, `endedAt`) sits where GitHub put it, an undated step
// follows the one before it.
import {
  RowTimeline,
  type TLItem,
} from '@snap/ui';
import { clock, dur } from './format';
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
