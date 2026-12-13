// CRSP732 (WP-A): the job row of Jobs live and Jobs history, and the detail under it (prototype `jobColumns`,
// `JobDetail`). One part for both lists. No CPU or memory column (owner, 07 Dec): what a job used is on the job page.
// Machine and Runner name columns stay. The detail reads the job's steps when the row opens.
import { FactGrid, RowDetail, Status, type Column } from '@crsp/ui';
import { Load } from '../../common';
import { jobFacts } from './facts';
import { dur } from './format';
import { JobStepsTimeline } from './jobTimeline';
import { JobLink, MachineLink, RepoLink, RunLink, RunnerLink } from './links';
import { useJobView, useNowSeconds } from './model/hooks';
import type { JobItem } from './model/types';
import { jobStatus } from './states';
import { WORDS, runLabel } from './words';

/** The one job list's columns. `history` shows how long it took; live, how long it has run. */
export function jobColumns(history: boolean): Column<JobItem>[] {
  return [
    {
      id: 'status',
      header: WORDS.status,
      cell: (r) => <Status {...jobStatus(r.state)} />,
      sort: (r) => r.state,
      line: 1,
    },
    {
      id: 'job',
      header: WORDS.job,
      grow: 2,
      cell: (r) => <JobLink job={{ id: r.id, runId: r.run.id, name: r.job.name }} />,
      title: (r) => r.job.name,
      sort: (r) => r.job.name,
      line: 1,
    },
    {
      id: 'run',
      header: WORDS.run,
      grow: 1,
      // The chain job, run, repository: the repository opens Runs filtered to it, the run its page.
      cell: (r) => (
        <>
          <RepoLink repo={r.run.repo} history={history} />{' '}
          <RunLink run={r.run} job={r.id} />
        </>
      ),
      title: (r) => runLabel(r.run),
      line: 2,
    },
    {
      id: 'machine',
      header: WORDS.machine,
      cell: (r) =>
        r.job.machine ? (
          <MachineLink id={r.job.machine} name={r.view.def.machineName} />
        ) : (
          'no machine'
        ),
      grow: 1,
      line: 2,
    },
    {
      id: 'runner',
      header: WORDS.runner,
      cell: (r) => (
        <RunnerLink
          machine={r.job.machine}
          machineName={r.view.def.machineName}
          runnerId={r.view.def.runnerId}
          runner={r.view.def.runner}
        />
      ),
      line: 2,
    },
    {
      id: 'wait',
      header: WORDS.waited,
      cell: (r) => dur(r.waited),
      sort: (r) => r.waited,
      secondary: true,
    },
    {
      id: 'time',
      header: history ? WORDS.took : WORDS.runningFor,
      cell: (r) =>
        r.state === 'waiting'
          ? 'not started'
          : r.state === 'unknown'
            ? WORDS.resultUnknown
            : dur(r.ran),
      sort: (r) => r.ran,
      line: 1,
    },
  ];
}

/** The detail under a job row: what the columns do not show, and the job's steps on its clock (the job page's own). */
export function JobDetail({ item }: { item: JobItem }) {
  const t = useNowSeconds();
  const { job } = useJobView(item.id);
  return (
    <Load result={job} what="the steps of this job" reload={() => undefined}>
      {(view) => {
        const facts = jobFacts(view, 'row');
        return (
          <RowDetail>
            {facts.length ? <FactGrid dense items={facts} /> : null}
            <JobStepsTimeline job={view} t={t} />
          </RowDetail>
        );
      }}
    </Load>
  );
}
