// LOOK220 (D361); LOOK227 (owner 07 Dec): runs and jobs are plain lists, not grouped. A Runs list has one row per run,
// a Jobs list one row per job (with its run in its own column). Both are the shared `Table`: every column that can
// be ordered shows its arrows, and the rows start ordered by Started, newest first. Jobs (Live, History, Issues),
// Runs (Live, History) and the jobs of a machine and of a runner use them. A whole row opens its page.
import { DateTime, Status, Table, type Column } from '@crsp/ui';
import { Link, useNavigate } from 'react-router-dom';
import { dur, repoShort } from './data';
import { machineLabel, type JobItem, type RunView } from './model';
import { msAt } from './pool';
import { jobStatus, runStatus } from './states';
import { jobPath, runPath } from './links';
import { WORDS, refOf, runLabel } from './words';

/** The time of a job in a list: how long it ran (so far), or that it has not started. */
const jobTime = (j: JobItem): string =>
  j.state === 'waiting' ? WORDS.notStarted : dur(j.ran);
const jobStart = (j: JobItem): number => j.view.def.startAt ?? j.view.def.queuedAt;
const runName = (r: RunView) => `${r.def.title} · ${r.def.workflow} #${r.def.number}`;

/** Which time the lists show: a live list the running time, a history list the time it took. */
export type TimeKind = 'live' | 'history' | 'mixed';

const timeHeader = (time: TimeKind) =>
  time === 'history' ? WORDS.took : time === 'live' ? WORDS.runningFor : WORDS.time;

const NEWEST = { id: 'started', dir: -1 as const };

/** The list of runs: one row per run. `jobs` gives each run's job count. */
export function RunJobsTable({
  caption,
  title,
  runs,
  jobs,
  time,
}: {
  caption: string;
  title?: string | undefined;
  runs: readonly RunView[];
  jobs: readonly JobItem[];
  time: TimeKind;
  closed?: boolean | undefined;
  why?: boolean | undefined;
}) {
  const navigate = useNavigate();
  const count = new Map<number, number>();
  for (const j of jobs) count.set(j.run.id, (count.get(j.run.id) ?? 0) + 1);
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
      line: 2,
    },
    {
      id: 'run',
      header: WORDS.run,
      grow: 3,
      cell: (r) => (
        <Link className="ds-link" to={runPath(r.def.id)}>
          {runName(r)}
        </Link>
      ),
      sort: (r) => runName(r),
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
      cell: (r) => String(count.get(r.def.id) ?? 0),
      sort: (r) => count.get(r.def.id) ?? 0,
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
      cell: (r) => <DateTime value={msAt(r.startAt)} />,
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
      sortFirst={NEWEST}
    />
  );
}

/** A list of jobs (Jobs, a machine's, a runner's): one row per job, its run in its own column. */
export function JobsByRun({
  caption,
  title,
  jobs,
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
      cell: (j) => (
        <Link className="ds-link" to={jobPath(j.id)}>
          {j.job.name}
        </Link>
      ),
      sort: (j) => j.job.name,
      title: (j) => j.job.name,
      line: 1,
    },
    {
      id: 'repo',
      header: WORDS.repo,
      cell: (j) => repoShort(j.run.repo),
      sort: (j) => repoShort(j.run.repo),
      line: 2,
    },
    {
      id: 'run',
      header: WORDS.run,
      grow: 2,
      cell: (j) => (
        <Link className="ds-link" to={runPath(j.run.id)}>
          {`${j.run.workflow} #${j.run.number}`}
        </Link>
      ),
      sort: (j) => `${j.run.workflow} #${j.run.number}`,
      title: (j) => `${j.run.title} · ${j.run.workflow} #${j.run.number}`,
      line: 2,
    },
    {
      id: 'machine',
      header: WORDS.machine,
      cell: (j) => (j.job.runner ? machineLabel(j.job.machine) : ''),
      sort: (j) => (j.job.runner ? machineLabel(j.job.machine) : ''),
      secondary: true,
    },
    {
      id: 'runner',
      header: WORDS.runner,
      cell: (j) => j.job.runner || (j.state === 'waiting' ? WORDS.wait : WORDS.noRunner),
      sort: (j) => j.job.runner || '',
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
      cell: (j) => <DateTime value={msAt(jobStart(j))} />,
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
      onOpen={(j) => void navigate(jobPath(j.id))}
      fold="lines"
      sortFirst={NEWEST}
    />
  );
}
