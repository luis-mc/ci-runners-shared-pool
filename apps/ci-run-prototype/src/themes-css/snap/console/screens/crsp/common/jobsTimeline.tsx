// LOOK281 (D521), LOOK291 (owner 10 Dec): Jobs > Timeline. The SAME shared RowTimeline and the SAME row as Runs > Timeline:
// a job is a header row like a run (state, repo, linked name, "run title · CI #n · started" at the right; second line: where
// it runs, the bar, the bold time), flat, never grouped by run. Waiting jobs first (the longest wait on top), then running
// jobs by start. Opening a job shows its steps as child rows on the same axis, ending with "Open the job and its log".
import { Loading, Message, RowTimeline, TimelineRows, type TLGroup } from '@snap/ui';
import { clock, dur, repoShort } from './format';
import { stepItems } from './jobTimeline';
import { jobPath } from './links';
import { useJobView } from './model/hooks';
import type { JobItem } from './model/types';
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

/** A job's steps as child rows: read when the row opens, on the parent's axis. */
function StepRows({
  item,
  t,
  pct,
}: {
  item: JobItem;
  t: number;
  pct: (x: number) => string;
}) {
  const { job } = useJobView(item.id);
  if (job.state === 'ready')
    return <TimelineRows items={stepItems(job.data, t)} pct={pct} />;
  return (
    <li className="ds-row-timeline__open">
      {job.state === 'failed' ? (
        <Message tone="problem">The steps of this job could not be read.</Message>
      ) : (
        <Loading what="Loading the steps" />
      )}
    </li>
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
      value: waiting ? `waits ${dur(j.waited)}` : dur(j.view.elapsed),
      bar: {
        start,
        end: j.state === 'running' || waiting ? t : (j.view.endedAt ?? t),
        live: j.state === 'running' || waiting,
      },
      to: jobPath(j.id),
      body: ({ pct }) => <StepRows item={j} t={t} pct={pct} />,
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
