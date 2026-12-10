// LOOK204 / LOOK212 / LOOK268: the ONE runs timeline adapter. `RunsTimeline` puts runs' jobs on the RowTimeline from the one
// model (`RunView` / `JobView` of model.ts): one code path for one run or several, always on the clock axis with the
// `now` line while a run is open, every job line opens its facts under it, jobs not queued yet are rows too. The ONLY
// option is `header`: show or hide the run header row (the run that aggregates its jobs). `RunPicker` is the chip row of Runs > Timeline (the choice in `?runs=`).
import { useSearchParams } from 'react-router-dom';
import { Chip, ChipRow, FactGrid, Status } from '@crsp/ui';
import { clock, dur, repoShort } from './data';
import { RowTimeline, type TLGroup, type TLItem } from './rowtimeline';
import { isOpenRun, type JobView, type RunView } from './model';
import { jobStatus, runStatus } from './states';
import { jobFacts } from './facts';
import { jobPath } from './links';
import { WORDS, jobTimeWord, refOf, runLabel } from './words';

/** How many runs the picker ticks by default when many are active: the most recent ones. */
const DEFAULT_PICK = 6;

/** The runs picked in the address (`?runs=a,b`; `none` for none); without it, the most recent DEFAULT_PICK runs. */
export function usePickedRuns(
  runs: readonly RunView[],
): [readonly number[], (ids: readonly number[]) => void] {
  const [p, setP] = useSearchParams();
  const raw = p.get('runs');
  const byRecent = [...runs].sort((a, b) => b.startAt - a.startAt);
  const dflt = byRecent.slice(0, DEFAULT_PICK).map((r) => r.def.id);
  const picked =
    raw === null
      ? dflt
      : raw === 'none'
        ? []
        : raw
            .split(',')
            .map(Number)
            .filter((id) => runs.some((r) => r.def.id === id));
  const set = (ids: readonly number[]) =>
    setP(
      (old) => {
        const n = new URLSearchParams(old);
        if (ids.length === dflt.length && ids.every((id) => dflt.includes(id)))
          n.delete('runs');
        else n.set('runs', ids.length ? ids.join(',') : 'none');
        return n;
      },
      { replace: true },
    );
  return [picked, set];
}

const done = (r: RunView) =>
  r.jobs.filter(
    (j) => j.state !== 'running' && j.state !== 'waiting' && j.state !== 'upcoming',
  ).length;

/** The run picker of Runs > Timeline: one chip per active run, pressed while it is on the timeline. LOOK226 (D373):
 *  the shared compact `Chip` in a `ChipRow` that scrolls sideways past two lines (one on a phone); a long title ends in
 *  an ellipsis and the whole title is the chip's tooltip and name. */
export function RunPicker({
  runs,
  picked,
  onPick,
}: {
  runs: readonly RunView[];
  picked: readonly number[];
  onPick: (ids: readonly number[]) => void;
}) {
  const all = runs.every((r) => picked.includes(r.def.id));
  return (
    <ChipRow label={WORDS.runPickerName} lead={WORDS.runPickerLead} scroll>
      <Chip
        pressed={all}
        count={runs.length}
        onPress={() => onPick(all ? [] : runs.map((r) => r.def.id))}
      >
        {WORDS.runPickerAll}
      </Chip>
      {runs.map((r) => {
        const on = picked.includes(r.def.id);
        const st = runStatus(r.state);
        const label = runLabel(r.def);
        const whole = `${label}: ${st.word}, ${done(r)} of ${r.jobs.length} jobs done, ${dur(r.elapsed)}`;
        return (
          <Chip
            key={r.def.id}
            pressed={on}
            clip
            name={whole}
            tip={whole}
            mark={<Status kind={st.kind} word={st.word} iconOnly />}
            meta={`${done(r)}/${r.jobs.length} · ${dur(r.elapsed)}`}
            onPress={() =>
              onPick(on ? picked.filter((id) => id !== r.def.id) : [...picked, r.def.id])
            }
          >
            {label}
          </Chip>
        );
      })}
    </ChipRow>
  );
}

/** A job that has a place on the clock: it was queued (it waits, runs, ended, or was cancelled in the queue). */
export const onClock = (j: JobView) => j.state !== 'upcoming' && j.state !== 'skipped';

/** The job never left the queue (it waits, or was cancelled there). */
const inQueue = (j: JobView) =>
  j.state === 'waiting' ||
  (j.state === 'cancelled' && j.endedAt !== undefined && j.endedAt <= j.def.startAt);

/** The second the job's wait for a runner ended (now while it still waits). */
export function waitEnd(j: JobView, t: number): number {
  if (j.state === 'waiting') return t;
  if (inQueue(j)) return j.endedAt ?? j.def.startAt;
  return j.def.startAt;
}

/** One job as a line on the clock. A job not queued yet waits from the run's start to the edge (now, or the run's end). */
function jobLine(j: JobView, t: number, from: number, edge: number): TLItem {
  const timed = onClock(j);
  const we = waitEnd(j, t);
  const q = inQueue(j);
  const st = jobStatus(j.state);
  const notYet = j.state === 'upcoming';
  const place = timed
    ? {
        waitFrom: j.def.queuedAt,
        start: we,
        end: q ? we : j.def.startAt + j.elapsed,
        waiting: q,
      }
    : notYet
      ? { waitFrom: from, start: edge, end: edge, waiting: true }
      : { start: from, end: from, waiting: true };
  return {
    id: String(j.def.id),
    label: j.def.name,
    status: st.kind,
    ...place,
    value: jobTimeWord(j),
    words: `${j.def.name}: ${st.word}${timed ? `, queued ${clock(j.def.queuedAt)}, waited ${dur(we - j.def.queuedAt)}${q ? '' : `, ran ${dur(j.elapsed)}`}` : notYet ? `, ${WORDS.notQueued}` : ''}.`,
    to: jobPath(j.def.id),
    toLabel: 'Open the job and its log',
    detail: () => <FactGrid dense items={jobFacts(j, 'line')} />,
  };
}

function counts(jobs: readonly JobView[]): string {
  const n = (s: JobView['state']) => jobs.filter((j) => j.state === s).length;
  const fin = jobs.length - n('running') - n('waiting') - n('upcoming');
  return [
    n('running') ? `${n('running')} running` : '',
    n('waiting') ? `${n('waiting')} waiting` : '',
    n('upcoming') ? `${n('upcoming')} not queued yet` : '',
    fin ? `${fin} done` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Runs' jobs on the RowTimeline: one code path for one run or several. `header` is the only option: the run header row,
 *  the parent of its job rows (run bar, name, repo, status, counts, elapsed, a caret that folds them). */
export function RunsTimeline({
  runs,
  t,
  keep,
  label,
  emptyText = 'No job of these runs matches. Pick another run or clear the filters.',
  header,
  folded,
}: {
  runs: readonly RunView[];
  t: number;
  /** Only the jobs this keeps (Jobs > Timeline keeps the active jobs its filters match). */
  keep?: ((j: JobView) => boolean) | undefined;
  label?: string | undefined;
  emptyText?: string | undefined;
  /** The run header row: `true` in full (Runs > Timeline); `'summary'` keeps its counts, run bar and time but not the
   *  name line (the run page: its title is the run, owner 10 Dec); `false` hides it. */
  header: boolean | 'summary';
  /** Runs start folded to their header row (Runs > Timeline). */
  folded?: boolean | undefined;
}) {
  const groups: TLGroup[] = runs
    .map((run): TLGroup => {
      const open = isOpenRun(run.state);
      const edge = open ? t : run.startAt + run.elapsed;
      const jobs = keep ? run.jobs.filter(keep) : run.jobs;
      const items = jobs.map((j) => jobLine(j, t, run.startAt, edge));
      const base = { id: String(run.def.id), items };
      if (!header) return base;
      const st = runStatus(run.state);
      const timed = jobs.filter(onClock);
      const first = timed.length
        ? Math.min(...timed.map((j) => j.def.queuedAt))
        : run.startAt;
      return {
        ...base,
        title: `${run.def.title} · ${run.def.workflow} #${run.def.number}`,
        lead: repoShort(run.def.repo),
        status: st.kind,
        statusWord: st.word,
        meta: counts(jobs),
        aside: `${refOf(run.def)} · ${WORDS.timelineStarted} ${clock(run.startAt)}`,
        value: dur(run.elapsed),
        bar: { start: Math.min(first, run.startAt), end: edge, live: open },
        nameless: header === 'summary' || undefined,
        to: `/runs/${run.def.id}`,
      };
    })
    .filter((g) => g.items.length > 0);
  return (
    <RowTimeline
      label={
        label ??
        (runs.length === 1 && runs[0]
          ? `Jobs of ${runs[0].def.title}`
          : 'Jobs of the picked runs')
      }
      groups={groups}
      startFolded={folded}
      now={runs.some((r) => isOpenRun(r.state)) ? t : undefined}
      tick={(x) => clock(x)}
      emptyText={emptyText}
      legend={WORDS.lineLegend}
    />
  );
}
