// LOOK204 / LOOK212 (WP-B): the ONE runs timeline adapter. `RunsTimeline` puts runs' jobs on the shared RowTimeline
// from the one model (`RunView` / `JobView` of model.ts): one run alone (the run page, a run row's detail) on the run's
// own axis ("+4 min"), several runs (Runs > Timeline, Jobs > Timeline, a repository's runs) on one clock axis with a
// header row per run. A job line either picks the job (`onPick`, the run page's log) or opens its facts under it
// (`jobFacts(job, 'line')`), never both. `RunPicker` is the chip row of Runs > Timeline (the choice in `?runs=`).
import { useSearchParams } from 'react-router-dom';
import { FactGrid, Status } from '@crsp/ui';
import { clock, dur } from './data';
import { RowTimeline, type TLGroup, type TLItem } from './rowtimeline';
import type { JobView, RunView } from './model';
import { jobStatus, runStatus } from './states';
import { jobFacts } from './facts';
import { jobPath } from './links';
import { WORDS, jobTimeWord, runLabel } from './words';

/** How many runs the picker ticks by default when many are active: the most recent ones. */
const DEFAULT_PICK = 6;

/** The runs picked in the address (`?runs=a,b`; `none` for none); without it, the most recent DEFAULT_PICK runs. */
export function usePickedRuns(runs: readonly RunView[]): [readonly number[], (ids: readonly number[]) => void] {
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
        if (ids.length === dflt.length && ids.every((id) => dflt.includes(id))) n.delete('runs');
        else n.set('runs', ids.length ? ids.join(',') : 'none');
        return n;
      },
      { replace: true },
    );
  return [picked, set];
}

const done = (r: RunView) => r.jobs.filter((j) => j.state !== 'running' && j.state !== 'waiting' && j.state !== 'upcoming').length;

/** The run picker of Runs > Timeline: one chip per active run, pressed while it is on the timeline. */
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
    <div className="p-runpick" role="group" aria-label="Runs on the timeline">
      <span className="p-filter__name">Show</span>
      <button
        type="button"
        className="ds-chip"
        aria-pressed={all}
        onClick={() => onPick(all ? [] : runs.map((r) => r.def.id))}
      >
        Every run <b className="ds-chip__count">{runs.length}</b>
      </button>
      {runs.map((r) => {
        const on = picked.includes(r.def.id);
        const st = runStatus(r.state);
        const label = runLabel(r.def);
        return (
          <button
            key={r.def.id}
            type="button"
            className="ds-chip p-runpick__chip"
            data-status={st.kind}
            aria-pressed={on}
            title={`${label}: ${st.word}, ${done(r)} of ${r.jobs.length} jobs done, ${dur(r.elapsed)}`}
            onClick={() => onPick(on ? picked.filter((id) => id !== r.def.id) : [...picked, r.def.id])}
          >
            <Status kind={st.kind} word={st.word} iconOnly />
            <span className="p-runpick__name">{label}</span>
            <span className="p-runpick__meta">
              {done(r)}/{r.jobs.length} · {dur(r.elapsed)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const NOWHERE = { start: 0, end: 0, waiting: true } as const;

/** A job that has a place on the clock: it was queued (it waits, runs, ended, or was cancelled in the queue). */
export const onClock = (j: JobView) => j.state !== 'upcoming' && j.state !== 'skipped';

/** The job never left the queue (it waits, or was cancelled there). */
const inQueue = (j: JobView) =>
  j.state === 'waiting' || (j.state === 'cancelled' && j.endedAt !== undefined && j.endedAt <= j.def.startAt);

/** The second the job's wait for a runner ended (now while it still waits). */
export function waitEnd(j: JobView, t: number): number {
  if (j.state === 'waiting') return t;
  if (inQueue(j)) return j.endedAt ?? j.def.startAt;
  return j.def.startAt;
}

/** One job as a line on the clock. */
function jobLine(j: JobView, t: number, onPick?: (id: number) => void, picked?: number): TLItem {
  const timed = onClock(j);
  const we = waitEnd(j, t);
  const q = inQueue(j);
  const st = jobStatus(j.state);
  return {
    id: String(j.def.id),
    label: j.def.name,
    status: st.kind,
    ...(timed
      ? { waitFrom: j.def.queuedAt, start: we, end: q ? we : j.def.startAt + j.elapsed, waiting: q }
      : NOWHERE),
    value: jobTimeWord(j),
    words: `${j.def.name}: ${st.word}${timed ? `, queued ${clock(j.def.queuedAt)}, waited ${dur(we - j.def.queuedAt)}${q ? '' : `, ran ${dur(j.elapsed)}`}` : ''}.`,
    to: jobPath(j.def.id),
    toLabel: 'Open the job and its log',
    ...(onPick
      ? { onPress: () => onPick(j.def.id), selected: picked === j.def.id }
      : { detail: () => <FactGrid dense items={jobFacts(j, 'line')} /> }),
  };
}

function counts(jobs: readonly JobView[]): string {
  const n = (s: JobView['state']) => jobs.filter((j) => j.state === s).length;
  const fin = jobs.length - n('running') - n('waiting');
  return [n('running') ? `${n('running')} running` : '', n('waiting') ? `${n('waiting')} waiting` : '', fin ? `${fin} done` : '']
    .filter(Boolean)
    .join(', ');
}

/** Runs' jobs on the shared RowTimeline. One run: its own axis, no header. Several: one clock, a header per run. */
export function RunsTimeline({
  runs,
  t,
  keep,
  label,
  emptyText = 'No job of these runs matches. Pick another run or clear the filters.',
  picked,
  onPick,
}: {
  runs: readonly RunView[];
  t: number;
  /** Only the jobs this keeps (Jobs > Timeline keeps the active jobs its filters match). */
  keep?: ((j: JobView) => boolean) | undefined;
  label?: string | undefined;
  emptyText?: string | undefined;
  /** The run page: a line picks its job (the log below shows it) instead of opening details. */
  picked?: number | undefined;
  onPick?: ((id: number) => void) | undefined;
}) {
  const one = runs.length === 1 ? runs[0] : undefined;
  if (one) {
    const open = one.state === 'running' || one.state === 'failing' || one.state === 'waiting';
    const from = one.startAt;
    const jobs = keep ? one.jobs.filter(keep) : one.jobs;
    return (
      <RowTimeline
        label={label ?? `Jobs of ${one.def.title}`}
        groups={[{ id: String(one.def.id), items: jobs.map((j) => jobLine(j, t, onPick, picked)) }]}
        from={from}
        now={open ? t : undefined}
        tick={(x) => (x <= from ? '0 s' : `+${dur(x - from)}`)}
        emptyText={WORDS.noJobYet}
        legend={onPick ? WORDS.jobLegend : WORDS.lineLegend}
      />
    );
  }
  const groups: TLGroup[] = runs
    .map((run) => {
      const jobs = run.jobs.filter((j) => onClock(j) && (!keep || keep(j)));
      const st = runStatus(run.state);
      return {
        id: String(run.def.id),
        title: runLabel(run.def),
        status: st.kind,
        statusWord: st.word,
        meta: `${counts(jobs)} · ${dur(run.elapsed)}`,
        items: jobs.map((j) => jobLine(j, t, onPick, picked)),
      };
    })
    .filter((g) => g.items.length > 0);
  return (
    <RowTimeline
      label={label ?? 'Jobs of the picked runs'}
      groups={groups}
      now={t}
      tick={(x) => clock(x)}
      emptyText={emptyText}
      legend={WORDS.lineLegend}
    />
  );
}
