// LOOK204: runs and jobs on the shared RowTimeline (rowtimeline.tsx). `RunsTimeline` puts every given run on ONE clock
// axis, one header row per run (state, title, job counts, elapsed) with its jobs one line each under it; Runs > Live
// passes the picked runs, Jobs > Live the runs of its active jobs (same layout, only the data differs). `RunPicker` is
// the chip row of Runs > Live (the most recent six runs picked by default, the choice in `?runs=`). `runItems` makes
// the lines of one run on its own axis (the run page, a repository's runs, history).
import { useSearchParams } from 'react-router-dom';
import { FactGrid, STATUS_GLYPH, Status, type StatusKind } from '@crsp/ui';
import { clock, dur } from './data';
import { jobPath } from './pool';
import { RowTimeline, type TLGroup, type TLItem } from './rowtimeline';
import {
  GITHUB_HOSTED,
  jobStateAt,
  machineLabel,
  runLabel,
  runStateAt,
  type JobAt,
  type TRun,
} from './runlists10';
import { KIND } from './runs10';

/** How many runs the picker ticks by default when many are active: the most recent ones. */
const DEFAULT_PICK = 6;

export const JOB_STATUS: Record<string, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  cancelled: 'off',
};

/** The runs picked in the address (`?runs=a,b`; `none` for none); without it, the most recent DEFAULT_PICK runs. */
export function usePickedRuns(
  runs: readonly TRun[],
): [readonly string[], (ids: readonly string[]) => void] {
  const [p, setP] = useSearchParams();
  const raw = p.get('runs');
  const byRecent = [...runs].sort((a, b) => b.startT - a.startT);
  const dflt = byRecent.slice(0, DEFAULT_PICK).map((r) => r.id);
  const picked =
    raw === null
      ? dflt
      : raw === 'none'
        ? []
        : raw.split(',').filter((id) => runs.some((r) => r.id === id));
  const set = (ids: readonly string[]) =>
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

const visible = (run: TRun, age: number, keep?: (a: JobAt) => boolean): JobAt[] =>
  run.jobs
    .map((j) => jobStateAt(j, age))
    .filter((a) => a.state !== 'hidden' && (!keep || keep(a)));

const ageOf = (run: TRun, t: number) =>
  run.result === undefined ? t - run.startT : Math.max(...run.jobs.map((j) => j.startSec + j.durSec));

function counts(jobs: readonly JobAt[]): string {
  const n = (s: string) => jobs.filter((j) => j.state === s).length;
  const done = jobs.length - n('running') - n('waiting');
  return [
    n('running') ? `${n('running')} running` : '',
    n('waiting') ? `${n('waiting')} waiting` : '',
    done ? `${done} done` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** The run picker of Runs > Live: one chip per active run, pressed while it is on the timeline. */
export function RunPicker({
  runs,
  picked,
  onPick,
  t,
}: {
  runs: readonly TRun[];
  picked: readonly string[];
  onPick: (ids: readonly string[]) => void;
  t: number;
}) {
  const all = runs.every((r) => picked.includes(r.id));
  return (
    <div className="p-runpick" role="group" aria-label="Runs on the timeline">
      <span className="p-filter__name">Show</span>
      <button
        type="button"
        className="ds-chip"
        aria-pressed={all}
        onClick={() => onPick(all ? [] : runs.map((r) => r.id))}
      >
        Every run <b className="ds-chip__count">{runs.length}</b>
      </button>
      {runs.map((r) => {
        const on = picked.includes(r.id);
        const state = runStateAt(r, t);
        const jobs = visible(r, t - r.startT);
        const done = jobs.filter((j) => j.state !== 'running' && j.state !== 'waiting').length;
        const label = runLabel(r);
        return (
          <button
            key={r.id}
            type="button"
            className="ds-chip p-runpick__chip"
            data-status={KIND[state]}
            aria-pressed={on}
            title={`${label}: ${state}, ${done} of ${r.jobs.length} jobs done, ${dur(t - r.startT)}`}
            onClick={() =>
              onPick(on ? picked.filter((id) => id !== r.id) : [...picked, r.id])
            }
          >
            <span className="p-runpick__glyph" aria-hidden="true">
              {STATUS_GLYPH[KIND[state]]}
            </span>
            <span className="p-runpick__name">{label}</span>
            <span className="p-runpick__meta">
              {done}/{r.jobs.length} · {dur(t - r.startT)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** One job as a line; `base` moves it onto a shared clock axis (the run's start), 0 keeps it on the run's own axis. */
function jobItem(a: JobAt, run: TRun, base: number): TLItem {
  const j = a.job;
  const hosted = j.machine === GITHUB_HOSTED;
  const live = a.state === 'running' || a.state === 'waiting';
  const where = hosted ? 'GitHub-hosted' : `${j.runner} on ${machineLabel(j.machine)}`;
  const status = JOB_STATUS[a.state] ?? 'off';
  const waiting = a.state === 'waiting';
  return {
    id: j.id,
    label: j.name,
    status,
    waitFrom: base + j.queueSec,
    start: base + (waiting ? a.endSec : j.startSec),
    end: base + a.endSec,
    waiting,
    value: dur(waiting ? a.waited : a.ran),
    words: `${j.name}, ${a.state}${waiting ? ` ${dur(a.waited)}` : `, ${dur(a.ran)}, waited ${dur(a.waited)}`}, ${where}`,
    to: `${jobPath(j.link)}?job=${j.id}`,
    toLabel: 'Open the job and its log',
    detail: () => (
      <FactGrid
        dense
        items={[
          { name: 'Result', value: <Status kind={status} word={a.state} /> },
          { name: 'Runner', value: j.runner },
          { name: 'Machine', value: hosted ? 'GitHub-hosted' : machineLabel(j.machine) },
          { name: 'Queued', value: clock(run.startT + j.queueSec) },
          { name: waiting ? 'Waiting for' : 'Waited', value: dur(a.waited) },
          { name: 'Started', value: waiting ? 'not yet' : clock(run.startT + j.startSec) },
          { name: live ? 'Running for' : 'Took', value: dur(a.ran) },
          ...(live ? [] : [{ name: 'Finished', value: clock(run.startT + a.endSec) }]),
        ]}
      />
    ),
  };
}

/** The jobs of one run as lines on the run's own axis (seconds from its start). */
export function runItems(run: TRun, t: number): TLItem[] {
  return visible(run, ageOf(run, t)).map((a) => jobItem(a, run, 0));
}

/** Every given run on ONE clock axis, a header row per run, its jobs one line each. */
export function RunsTimeline({
  runs,
  t,
  keep,
  label = 'Jobs of the picked runs',
  emptyText = 'No job of these runs matches. Pick another run or clear the filters.',
}: {
  runs: readonly TRun[];
  t: number;
  /** Only the jobs this keeps (Jobs > Live keeps the active ones that match its filters). */
  keep?: ((a: JobAt) => boolean) | undefined;
  label?: string | undefined;
  emptyText?: string | undefined;
}) {
  const groups: TLGroup[] = runs
    .map((run) => {
      const jobs = visible(run, ageOf(run, t), keep);
      const state = runStateAt(run, t);
      return {
        id: run.id,
        title: runLabel(run),
        status: KIND[state],
        statusWord: state,
        meta: `${counts(jobs)} · ${dur(t - run.startT)}`,
        items: jobs.map((a) => jobItem(a, run, run.startT)),
      };
    })
    .filter((g) => g.items.length > 0);
  return (
    <RowTimeline
      label={label}
      groups={groups}
      now={t}
      tick={(x) => clock(x)}
      emptyText={emptyText}
      legend="Press a job to see its details."
    />
  );
}
