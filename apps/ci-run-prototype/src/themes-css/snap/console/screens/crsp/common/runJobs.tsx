// CRSP770 (prototype LOOK220 `runjobs220.tsx`): the ONE run list and the ONE job list of Runs, Jobs and the Jobs Issues
// tab. A row is the run or the job; pressing it (or Enter) opens its page; the name is the link. Columns as the
// prototype: runs are Status, Repository, Run (`<title> · <workflow> #<number>`), Branch or PR, Jobs, the time and
// Started; jobs are Status, Job, Repository, Run (`<workflow> #<number>`), Machine, Runner, the time and Started.
// Every header sorts; the newest start is first.
import { DateTime, Status, Table, type Column } from '@snap/ui';
import { useNavigate } from 'react-router-dom';
import { dur, repoShort } from './format';
import { JobLink, RunLink } from './links';
import { RunsOnChips, runsOnText } from './runsOn';
import { runPath } from './paths';
import type { JobItem, RunView } from './model/types';
import { jobStatus, runStatus } from './states';
import { RUNS_ON_WORDS, WORDS, refOf, runLabel, workflowRun } from './words';

/** Which time a list shows: a live list the running time, a history list the time it took. */
export type TimeKind = 'live' | 'history';

const timeHeader = (time: TimeKind) =>
  time === 'history' ? WORDS.took : WORDS.runningFor;
// A run without its own title carries the workflow's name; say it once.
const runName = (r: RunView) =>
  r.def.title && r.def.title !== r.def.workflow
    ? `${r.def.title} · ${workflowRun(r.def)}`
    : workflowRun(r.def);
// CRSP934: the run number is said only when the controller knows it (never "#undefined").
const runShort = (j: JobItem) => workflowRun(j.run);
const jobTime = (j: JobItem): string =>
  j.state === 'waiting' ? WORDS.notStarted : dur(j.ran);
/** The second a job started (the second it was queued while it waits). */
const jobStart = (j: JobItem): number => j.view.def.startAt;
const jobCount = (r: RunView): number => r.jobTotal ?? r.jobs.length;

const NEWEST = { id: 'started', dir: -1 as const };

export function RunJobsTable({
  caption,
  title,
  runs,
  time,
}: {
  caption: string;
  title?: string | undefined;
  runs: readonly RunView[];
  time: TimeKind;
}) {
  const navigate = useNavigate();
  const columns: Column<RunView>[] = [
    {
      id: 'status',
      header: WORDS.status,
      cell: (r) => <Status {...runStatus(r.state)} />,
      sort: (r) => runStatus(r.state).word,
      line: 1,
    },
    {
      id: 'repo',
      header: WORDS.repo,
      cell: (r) => repoShort(r.def.repo),
      sort: (r) => repoShort(r.def.repo),
      title: (r) => r.def.repo,
      line: 2,
    },
    {
      id: 'on',
      header: RUNS_ON_WORDS.runsOn,
      cell: (r) => <RunsOnChips on={r.def.runsOn} />,
      sort: (r) => runsOnText(r.def.runsOn),
      line: 2,
    },
    {
      id: 'run',
      header: WORDS.run,
      grow: 3,
      cell: (r) => <RunLink run={r.def}>{runName(r)}</RunLink>,
      sort: runName,
      title: runName,
      line: 1,
    },
    {
      id: 'ref',
      header: WORDS.ref,
      cell: (r) => refOf(r.def),
      sort: (r) => refOf(r.def),
      line: 2,
    },
    {
      id: 'jobs',
      header: WORDS.jobs,
      cell: (r) => String(jobCount(r)),
      sort: jobCount,
      secondary: true,
    },
    {
      id: 'time',
      header: timeHeader(time),
      cell: (r) => dur(r.elapsed),
      sort: (r) => r.elapsed,
      line: 1,
      end: true,
    },
    {
      id: 'started',
      header: WORDS.started,
      cell: (r) => <DateTime value={r.startAt * 1000} />,
      sort: (r) => r.startAt,
      secondary: true,
    },
  ];
  return (
    <Table<RunView>
      caption={caption}
      title={title}
      columns={columns}
      rows={runs}
      rowKey={(r) => String(r.def.id)}
      rowLabel={(r) =>
        `${runLabel(r.def)}, ${runStatus(r.state).word}, ${dur(r.elapsed)}`
      }
      onOpen={(r) => void navigate(runPath(r.def.id))}
      fold="lines"
      sortStart={NEWEST}
    />
  );
}

export function JobsByRun({
  caption,
  title,
  jobs,
  time,
  why = false,
}: {
  caption: string;
  title?: string | undefined;
  jobs: readonly JobItem[];
  time: TimeKind;
  /** The Issues tab: why each job waits. */
  why?: boolean | undefined;
}) {
  const navigate = useNavigate();
  const columns: Column<JobItem>[] = [
    {
      id: 'status',
      header: WORDS.status,
      cell: (j) => <Status {...jobStatus(j.state)} />,
      sort: (j) => jobStatus(j.state).word,
      line: 1,
    },
    {
      id: 'job',
      header: WORDS.job,
      grow: 2,
      cell: (j) => <JobLink job={{ id: j.id, runId: j.run.id, name: j.job.name }} />,
      sort: (j) => j.job.name,
      title: (j) => j.job.name,
      line: 1,
    },
    {
      id: 'repo',
      header: WORDS.repo,
      cell: (j) => repoShort(j.run.repo),
      sort: (j) => repoShort(j.run.repo),
      title: (j) => j.run.repo,
      line: 2,
    },
    {
      id: 'run',
      header: WORDS.run,
      grow: 2,
      cell: (j) => (
        <RunLink run={j.run} job={j.id}>
          {runShort(j)}
        </RunLink>
      ),
      sort: runShort,
      title: (j) => `${j.run.title} · ${runShort(j)}`,
      line: 2,
    },
    {
      id: 'on',
      header: RUNS_ON_WORDS.runsOn,
      cell: (j) => <RunsOnChips on={j.view.def.runsOn} />,
      sort: (j) => runsOnText(j.view.def.runsOn),
      line: 2,
    },
    {
      id: 'runner',
      header: WORDS.runner,
      cell: (j) => j.job.runner || (j.state === 'waiting' ? WORDS.wait : WORDS.noRunner),
      sort: (j) => j.job.runner,
      line: 2,
    },
    ...(why
      ? [
          {
            id: 'why',
            header: WORDS.wait,
            cell: (j: JobItem) => j.view.waitText ?? '',
            wrap: true as const,
            line: 3 as const,
          },
        ]
      : []),
    {
      id: 'time',
      header: timeHeader(time),
      cell: jobTime,
      sort: (j) => (j.state === 'waiting' ? -1 : j.ran),
      line: 1,
      end: true,
    },
    {
      id: 'started',
      header: WORDS.started,
      cell: (j) => <DateTime value={jobStart(j) * 1000} />,
      sort: jobStart,
      secondary: true,
    },
  ];
  return (
    <Table<JobItem>
      caption={caption}
      title={title}
      columns={columns}
      rows={jobs}
      rowKey={(j) => String(j.id)}
      rowLabel={(j) => `${j.job.name}, ${jobStatus(j.state).word}, ${jobTime(j)}`}
      onOpen={(j) => void navigate(runPath(j.run.id, j.id))}
      fold="lines"
      sortStart={NEWEST}
    />
  );
}
