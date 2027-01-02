// LOOK204 / LOOK212, ported by CRSP724 WP0: the ONE runs timeline adapter. `t` is `now` in seconds since 1970 (`useNowSeconds`).
// The ONE runs timeline adapter. `RunsTimeline` puts runs' jobs on the shared RowTimeline
// from the one model (`RunView` / `JobView` of model.ts): one run alone (the run page, a run row's detail) on the run's
// own axis ("+4 min"), several runs (Runs > Timeline, Jobs > Timeline, a repository's runs) on one clock axis with a
// header row per run. A job line either picks the job (`onPick`, the run page's log) or opens its facts under it
// (`jobFacts(job, 'line')`), never both. `RunPicker` is the shared `ChipsMulti` row of Runs > Timeline (the choice in `?runs=`).
import {
  ChipsMulti,
  FactGrid,
  RowTimeline,
  Status,
  type TLGroup,
  type TLItem,
} from '@snap/ui';
import { useSearchParams } from 'react-router-dom';
import { clock, dur, repoShort } from './format';
import { jobFacts } from './facts';
import { runPath } from './paths';
import { runsOnText } from './runsOn';
import type { JobView, RunView } from './model/types';
import { jobStatus, runStatus } from './states';
import { WORDS, jobTimeWord, refOf, runLabel, workflowRun } from './words';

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
  r.jobs.length > 0
    ? r.jobs.filter(
        (j) => j.state !== 'running' && j.state !== 'waiting' && j.state !== 'upcoming',
      ).length
    : (r.counts?.passed ?? 0) +
      (r.counts?.failed ?? 0) +
      (r.counts?.skipped ?? 0) +
      (r.counts?.cancelled ?? 0);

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
  return (
    <ChipsMulti
      label="Runs on the timeline"
      allLabel={
        <>
          Every run <b className="ds-chip__count">{runs.length}</b>
        </>
      }
      options={runs.map((r) => {
        const st = runStatus(r.state);
        const label = runLabel(r.def);
        const total = r.jobTotal ?? r.jobs.length;
        return {
          value: String(r.def.id),
          title: `${label}: ${st.word}, ${done(r)} of ${total} jobs done, ${dur(r.elapsed)}`,
          label: (
            <>
              <Status kind={st.kind} word={st.word} iconOnly /> {label}{' '}
              <span>
                {done(r)}/{total} · {dur(r.elapsed)}
              </span>
            </>
          ),
        };
      })}
      values={picked.map(String)}
      onChange={(ids) => onPick(ids.map(Number))}
    />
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

/** One job as a line on the clock. */
export function jobLine(
  j: JobView,
  t: number,
  from: number,
  edge: number,
  onPick?: (id: number) => void,
  picked?: number,
  navigate = true,
): TLItem {
  const timed = onClock(j);
  const we = waitEnd(j, t);
  const q = inQueue(j);
  const st = jobStatus(j.state);
  const notYet = j.state === 'upcoming';
  // LOOK268: a job not queued yet waits (hatched) from the run's start to the edge (now, or the run's end).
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
    // LOOK347: a header timeline (the Pool pages) opens the job on its run page; the run page's own timeline (LOOK348 moves it)
    // still shows the job's facts under the line and links to the job page.
    to: runPath(j.def.runId, j.def.id),
    toLabel: 'Open the job and its log',
    ...(onPick
      ? { onPress: () => onPick(j.def.id), selected: picked === j.def.id }
      : navigate
        ? { nav: true }
        : { detail: () => <FactGrid dense items={jobFacts(j, 'line')} /> }),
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

const isOpenRun = (state: RunView['state']) =>
  state === 'running' || state === 'failing' || state === 'waiting';

/** Runs' jobs on the shared RowTimeline: one code path for one run or several. `header` shows the run header row, the
 * parent of its job rows (run bar, status, repo, name, counts, elapsed, a caret that folds them); `'summary'` keeps its
 * counts, run bar and time but not the name line (the run page, whose title is the run); without it one run is drawn on
 * its own axis and several on one clock with a plain title row. */
export function RunsTimeline({
  runs,
  t,
  keep,
  label,
  emptyText = 'No job of these runs matches. Pick another run or clear the filters.',
  picked,
  onPick,
  header = false,
  folded,
}: {
  runs: readonly RunView[];
  t: number;
  /** Only the jobs this keeps (Jobs > Timeline keeps the active jobs its filters match). */
  keep?: ((j: JobView) => boolean) | undefined;
  label?: string | undefined;
  emptyText?: string | undefined;
  /** A line picks its job (the log below shows it) instead of opening details. */
  picked?: number | undefined;
  onPick?: ((id: number) => void) | undefined;
  header?: boolean | 'summary' | undefined;
  /** Runs start folded to their header row (Runs > Timeline). */
  folded?: boolean | undefined;
}) {
  const one = runs.length === 1 ? runs[0] : undefined;
  if (one && !header) {
    const open = isOpenRun(one.state);
    const from = one.startAt;
    const edge = open ? t : one.startAt + one.elapsed;
    const jobs = keep ? one.jobs.filter(keep) : one.jobs;
    return (
      <RowTimeline
        label={label ?? `Jobs of ${one.def.title}`}
        groups={[
          {
            id: String(one.def.id),
            items: jobs.map((j) => jobLine(j, t, from, edge, onPick, picked, false)),
          },
        ]}
        from={from}
        now={open ? t : undefined}
        tick={(x) => (x <= from ? '0 s' : `+${dur(x - from)}`)}
        emptyText={WORDS.noJobYet}
        legend={onPick ? WORDS.jobLegend : WORDS.lineLegend}
      />
    );
  }
  const groups: TLGroup[] = runs
    .map((run): TLGroup => {
      const open = isOpenRun(run.state);
      const edge = open ? t : run.startAt + run.elapsed;
      const jobs = header
        ? keep
          ? run.jobs.filter(keep)
          : run.jobs
        : run.jobs.filter((j) => onClock(j) && (!keep || keep(j)));
      const items = jobs.map((j) =>
        jobLine(j, t, run.startAt, edge, onPick, picked, Boolean(header)),
      );
      const st = runStatus(run.state);
      if (!header)
        return {
          id: String(run.def.id),
          title: runLabel(run.def),
          status: st.kind,
          statusWord: st.word,
          meta: `${counts(jobs)} · ${dur(run.elapsed)}`,
          items,
        };
      const timed = jobs.filter(onClock);
      const first = timed.length
        ? Math.min(...timed.map((j) => j.def.queuedAt))
        : run.startAt;
      return {
        id: String(run.def.id),
        items,
        title: [
          run.def.title === run.def.workflow ? '' : run.def.title,
          workflowRun(run.def),
        ]
          .filter(Boolean)
          .join(' · '),
        lead: repoShort(run.def.repo),
        tag: runsOnText(run.def.runsOn) || undefined,
        status: st.kind,
        statusWord: st.word,
        meta: counts(jobs),
        aside: `${refOf(run.def)} · ${WORDS.timelineStarted} ${clock(run.startAt)}`,
        value: dur(run.elapsed),
        bar: { start: Math.min(first, run.startAt), end: edge, live: open },
        nameless: header === 'summary' || undefined,
        to: runPath(run.def.id),
      };
    })
    .filter((g) => g.items.length > 0);
  return (
    <RowTimeline
      label={label ?? (one ? `Jobs of ${one.def.title}` : 'Jobs of the picked runs')}
      groups={groups}
      startFolded={folded}
      now={runs.some((r) => isOpenRun(r.state)) ? t : undefined}
      tick={(x) => clock(x)}
      emptyText={emptyText}
      legend={WORDS.lineLegend}
    />
  );
}
