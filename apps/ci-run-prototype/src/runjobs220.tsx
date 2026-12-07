// LOOK220 (D361): every list of jobs and runs is ONE grouped list: the jobs under their run (the shared GroupedTable).
// Jobs (Live, History, Issues), Runs (Live, History) and the jobs of a machine and of a runner use it. The run row
// shows its state mark, its repository (own column), its title · workflow #n (the one link), how it started, its
// time and its start; the job rows under it show their mark, name (the one link), machine, runner and
// time. A whole row opens its page. The data passes in; the part draws the rows, the folding and the open/close.
import { DateTime, GroupedTable, type GroupColumn } from '@crsp/ui';
import { dur, repoShort } from './data';
import { machineLabel, runAt, type JobItem, type RunView } from './model';
import { msAt } from './pool';
import { jobStatus, runStatus } from './states';
import { jobPath, runPath } from './links';
import { WORDS, jobCount, refOf, runLabel } from './words';

/** The time of a job in a list: how long it ran (so far), or that it has not started. */
const jobTime = (j: JobItem): string =>
  j.state === 'waiting' ? WORDS.notStarted : dur(j.ran);
const jobStart = (j: JobItem): number => j.view.def.startAt ?? j.view.def.queuedAt;

const where = (j: JobItem): string =>
  j.job.runner ? `on ${machineLabel(j.job.machine)} ${j.job.runner}` : WORDS.noRunner;

/** Which time the lists show: a live list the running time, a history list the time it took. */
export type TimeKind = 'live' | 'history' | 'mixed';

function columns(time: TimeKind, why: boolean): GroupColumn<RunView, JobItem>[] {
  return [
    { id: 'status', header: WORDS.status, role: 'status' },
    {
      id: 'repo',
      header: WORDS.repo,
      group: (r) => repoShort(r.def.repo),
      groupLine: 2,
      sort: (r) => repoShort(r.def.repo).toLowerCase(),
    },
    {
      id: 'name',
      header: WORDS.runAndJob,
      role: 'name',
      grow: true,
      sort: (r) => r.def.title.toLowerCase(),
    },
    {
      id: 'ref',
      header: WORDS.ref,
      group: (r) => refOf(r.def),
      groupLine: 2,
      sort: (r) => refOf(r.def).toLowerCase(),
    },
    {
      id: 'machine',
      header: WORDS.machine,
      item: (j) => (j.job.runner ? machineLabel(j.job.machine) : ''),
      itemLine: 2,
    },
    {
      id: 'runner',
      header: WORDS.runner,
      item: (j) => j.job.runner || (j.state === 'waiting' ? WORDS.wait : WORDS.noRunner),
      itemLine: 2,
    },
    ...(why
      ? [
          {
            id: 'why',
            header: WORDS.wait,
            item: (j: JobItem) => j.view.waitText ?? '',
            wrap: true as const,
          },
        ]
      : []),
    {
      id: 'time',
      header:
        time === 'history' ? WORDS.took : time === 'live' ? WORDS.runningFor : WORDS.time,
      group: (r) => dur(r.elapsed),
      item: jobTime,
      groupLine: 1,
      itemLine: 1,
      end: true,
      sort: (r) => r.elapsed,
    },
    {
      id: 'started',
      header: WORDS.started,
      group: (r) => <DateTime value={msAt(r.startAt)} />,
      groupLine: 2,
      sort: (r) => r.startAt,
    },
  ];
}

/** The runs of a list of jobs, newest start first, each with its listed jobs, newest start first. */
export function byRun(items: readonly JobItem[], t: number): RunView[] {
  return [...new Set(items.map((i) => i.run.id))]
    .map((id) => runAt(id, t))
    .sort((a, b) => b.startAt - a.startAt);
}

const newestFirst = (a: JobItem, b: JobItem) => jobStart(b) - jobStart(a) || b.id - a.id;

/**
 * The one grouped list of runs and their jobs. `runs` are the run rows (newest start first); `jobs` are the job rows
 * that may show (a Jobs list passes its filtered jobs, a Runs list every job of its runs). Groups start open, or
 * closed with `closed` (Runs).
 */
export function RunJobsTable({
  caption,
  title,
  runs,
  jobs,
  time,
  closed = false,
  why = false,
}: {
  caption: string;
  title?: string | undefined;
  runs: readonly RunView[];
  jobs: readonly JobItem[];
  time: TimeKind;
  closed?: boolean | undefined;
  /** A column with why each job waits (the stuck jobs). */
  why?: boolean | undefined;
}) {
  const of = new Map<number, JobItem[]>();
  for (const j of jobs) of.set(j.run.id, [...(of.get(j.run.id) ?? []), j]);
  for (const list of of.values()) list.sort(newestFirst);
  return (
    <GroupedTable<RunView, JobItem>
      caption={caption}
      title={title}
      columns={columns(time, why)}
      groups={[...runs].sort((a, b) => b.startAt - a.startAt)}
      items={(r) => of.get(r.def.id) ?? []}
      open={!closed}
      countLabel={jobCount}
      sortStart={{ id: 'started', dir: -1 }}
      group={{
        key: (r) => String(r.def.id),
        status: (r) => runStatus(r.state),
        name: (r) => `${r.def.title} · ${r.def.workflow} #${r.def.number}`,
        to: (r) => runPath(r.def.id),
        label: (r) =>
          `${runLabel(r.def)}, ${runStatus(r.state).word}, ${dur(r.elapsed)}, ${refOf(r.def)}`,
      }}
      item={{
        key: (j) => j.job.id,
        status: (j) => jobStatus(j.state),
        name: (j) => j.job.name,
        to: (j) => jobPath(j.id),
        label: (j) =>
          `${j.job.name}, ${jobStatus(j.state).word}, ${jobTime(j)}, ${where(j)}`,
      }}
    />
  );
}

/** A list of jobs (Jobs, a machine's, a runner's), grouped under their runs. */
export function JobsByRun({
  caption,
  title,
  jobs,
  t,
  time,
  why,
}: {
  caption: string;
  title?: string | undefined;
  jobs: readonly JobItem[];
  t: number;
  time: TimeKind;
  why?: boolean | undefined;
}) {
  return (
    <RunJobsTable
      caption={caption}
      title={title}
      runs={byRun(jobs, t)}
      jobs={jobs}
      time={time}
      why={why}
    />
  );
}
