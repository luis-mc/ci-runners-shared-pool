// LOOK281 (D521), LOOK291 (owner 10 Dec): Jobs > Timeline. The SAME shared RowTimeline and the SAME row as Runs > Timeline:
// a job is a header row like a run (state, repo, linked name, "run title · CI #n · started" at the right; second line: where
// it runs, the bar, the bold time), flat, never grouped by run. Waiting jobs first (the longest wait on top), then running
// jobs by start. Opening a job shows its steps as child rows on the same axis, ending with "Open the job and its log".
import {
  Loading,
  Message,
  RowTimeline,
  RowTimelineNote,
  TimelineRows,
  type TLGroup,
  type TLItem,
} from '@snap/ui';
import { useMemo, useState } from 'react';
import { clock, dur, repoShort } from './format';
import { stepItems } from './jobTimeline';
import { stepsData, useLazyJobLog } from './jobLog';
import { runPath } from './paths';
import { runsOnText } from './runsOn';
import { RUN_WORDS } from './runPageWords';
import { useJobView } from './model/hooks';
import type { JobItem, JobView, RunView } from './model/types';
import { jobStatus } from './states';
import { WORDS, workflowRun } from './words';

const rank = (j: JobItem): number =>
  j.state === 'waiting' ? 1 : j.state === 'running' ? 2 : 0;

/** Failed first, then waiting (the longest wait first), then running by start. */
export function byWaitThenStart(a: JobItem, b: JobItem): number {
  const r = rank(a) - rank(b);
  if (r) return r;
  return a.state === 'waiting'
    ? b.waited - a.waited
    : a.view.def.startAt - b.view.def.startAt;
}

const whereOf = (j: JobItem): string => {
  const d = j.view.def;
  if (j.state === 'waiting')
    return `${WORDS.jobWaitsForRunner}${d.labels.length ? ` (${WORDS.jobNeedsLabels} ${d.labels.join(', ')})` : ''}`;
  return d.runner
    ? `${WORDS.jobOn} ${d.machineName} · ${d.runner}`
    : `${WORDS.jobOn} ${d.machineName}`;
};

/** A job's steps as child rows: read when the row opens, on the parent's axis. A step opens to its log lines under its row,
 * read when it opens (LOOK299); a failed or running step starts open. */
function StepRows({ id, t, pct }: { id: number; t: number; pct: (x: number) => string }) {
  const { job } = useJobView(id);
  if (job.state === 'ready') return <StepRowsLogs view={job.data} t={t} pct={pct} />;
  return (
    <RowTimelineNote>
      {job.state === 'failed' ? (
        <Message tone="problem">The steps of this job could not be read.</Message>
      ) : (
        <Loading what="Loading the steps" />
      )}
    </RowTimelineNote>
  );
}

function StepRowsLogs({
  view,
  t,
  pct,
}: {
  view: JobView;
  t: number;
  pct: (x: number) => string;
}) {
  const id = view.def.id;
  const log = useLazyJobLog(id, view.state, true);
  const head =
    log.head.result.state === 'ready' && log.head.result.data.kind === 'steps'
      ? log.head.result.data.head
      : undefined;
  const steps = useMemo(
    () => (head ? stepsData(head, log.lines, log.loading) : []),
    [head, log.lines, log.loading],
  );
  const items: TLItem[] = stepItems(view, t).map((it) => {
    const step = view.steps.find((s) => it.id === `${id}-s${s.n}`);
    const st = step ? steps.find((x) => x.n === step.n) : undefined;
    if (!step || !st) return it;
    return {
      ...it,
      logKey: step.n,
      log: {
        items: st.items,
        lineCount: st.lineCount,
        errorNo: st.errorNo,
        loaded: st.loaded,
        loading: st.loading,
      },
    };
  });
  return (
    <TimelineRows
      items={items}
      pct={pct}
      logs={{
        id,
        onOpen: log.openStep,
        loadingText: 'Loading the log lines of this step.',
      }}
    />
  );
}

export function JobsTimeline({
  jobs,
  t,
  label,
  emptyText,
}: {
  jobs: readonly JobItem[];
  t: number;
  label: string;
  emptyText: string;
}) {
  const groups: TLGroup[] = [...jobs].sort(byWaitThenStart).map((j): TLGroup => {
    const st = jobStatus(j.state);
    const waiting = j.state === 'waiting';
    const start = j.view.def.queuedAt;
    return {
      id: String(j.id),
      items: [],
      title: j.job.name,
      lead: repoShort(j.run.repo),
      tag: runsOnText(j.view.def.runsOn) || undefined,
      status: st.kind,
      statusWord: st.word,
      meta: whereOf(j),
      aside: [
        j.run.title === j.run.workflow ? '' : j.run.title,
        workflowRun(j.run),
        `${WORDS.timelineStarted} ${clock(j.view.def.startAt || start)}`,
      ]
        .filter(Boolean)
        .join(' \u00b7 '),
      // A job cancelled before it started has no duration: its state says so.
      value: waiting
        ? `waits ${dur(j.waited)}`
        : j.state === 'cancelled' && !j.view.elapsed
          ? st.word
          : dur(j.view.elapsed),
      bar: {
        start,
        end: j.state === 'running' || waiting ? t : (j.view.endedAt ?? t),
        live: j.state === 'running' || waiting,
      },
      to: runPath(j.run.id, j.id),
      body: ({ pct }) => <StepRows id={j.id} t={t} pct={pct} />,
    };
  });
  return (
    <RowTimeline
      label={label}
      groups={groups}
      startFolded
      now={t}
      tick={(x) => clock(x)}
      emptyText={emptyText}
      legend={WORDS.lineLegend}
    />
  );
}

const whereOfView = (j: JobView): string => {
  const d = j.def;
  if (j.state === 'waiting')
    return `${WORDS.jobWaitsForRunner}${d.labels.length ? ` (${WORDS.jobNeedsLabels} ${d.labels.join(', ')})` : ''}`;
  if (j.state === 'upcoming' || j.state === 'skipped') return '';
  return d.runner
    ? `${WORDS.jobOn} ${d.machineName} \u00b7 ${d.runner}`
    : `${WORDS.jobOn} ${d.machineName}`;
};

/** LOOK292: the Timeline tab of the run page. One header row per job (the same row as Jobs > Timeline), its steps as child
 * rows when it opens, on the run's own axis. Opening a job also picks it: the log below shows it. The picked job starts
 * open. */
export function RunJobsTimeline({
  run,
  t,
  picked,
  onPick,
}: {
  run: RunView;
  t: number;
  picked: number | undefined;
  onPick: (id: number) => void;
}) {
  const [first] = useState(picked);
  const open =
    run.state === 'running' || run.state === 'failing' || run.state === 'waiting';
  const from = run.startAt;
  const edge = open ? t : run.startAt + run.elapsed;
  const groups: TLGroup[] = run.jobs.map((j): TLGroup => {
    const st = jobStatus(j.state);
    const queued = j.state !== 'upcoming' && j.state !== 'skipped';
    const waiting = j.state === 'waiting';
    const start = queued ? j.def.queuedAt : from;
    return {
      id: String(j.def.id),
      items: [],
      title: j.def.name,
      tag: runsOnText(j.def.runsOn) || undefined,
      status: st.kind,
      statusWord: st.word,
      meta: j.def.carriedFrom
        ? RUN_WORDS.carried(j.def.carriedFrom)
        : whereOfView(j) || st.word,
      aside: queued ? `${WORDS.timelineStarted} ${clock(j.def.startAt || start)}` : '',
      value: waiting ? `waits ${dur(j.waited)}` : queued ? dur(j.elapsed) : st.word,
      bar: queued
        ? {
            start,
            end: waiting || j.state === 'running' ? t : (j.endedAt ?? edge),
            live: j.state === 'running' || waiting,
          }
        : { start: edge, end: edge, live: false },
      folded: j.def.id !== first,
      selected: j.def.id === picked,
      onSelect: () => onPick(j.def.id),
      body: ({ pct }) => <StepRows id={j.def.id} t={t} pct={pct} />,
    };
  });
  return (
    <RowTimeline
      label={`Jobs of ${run.def.title}`}
      groups={groups}
      oneLine
      from={from}
      now={open ? t : undefined}
      tick={(x) => clock(x)}
      emptyText={WORDS.noJobYet}
      legend={WORDS.lineLegend}
    />
  );
}
