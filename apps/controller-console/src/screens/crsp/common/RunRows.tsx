// CRSP732 (WP-A): the run row of Runs live and Runs history, and the detail under it (prototype `runColumns`, `RunDetail`).
// One part for both lists. The row has what a list read gives (state, title, repository, branch, time); the Machines and
// Queue wait facts come from the run's jobs, read when the row opens.
import { DateTime, FactGrid, RowDetail, Status, type Column } from '@crsp/ui';
import { dur } from './format';
import { RepoLink, RunLink } from './links';
import { useNowSeconds, useRunsWithJobs } from './model/hooks';
import type { RunView } from './model/types';
import { runFacts } from './facts';
import { RunsTimeline } from './runsTimeline';
import { runStatus } from './states';
import { WORDS, refOf, runLabel, workflowRun } from './words';
import { Load } from '../../common';

/** The columns of the run lists. `history` shows how long it took and when it ended; live, how long it has run and when it started. */
export function runColumns(history: boolean): Column<RunView>[] {
  return [
    {
      id: 'status',
      header: WORDS.status,
      cell: (r) => <Status {...runStatus(r.state)} />,
      sort: (r) => r.state,
      line: 1,
    },
    {
      id: 'run',
      header: WORDS.run,
      grow: 2,
      cell: (r) => (
        <RunLink run={r.def}>
          {r.def.title === r.def.workflow ? '' : `${r.def.title} · `}
          {workflowRun(r.def)}
        </RunLink>
      ),
      title: (r) => runLabel(r.def),
      line: 1,
    },
    {
      id: 'repo',
      header: WORDS.repo,
      grow: 2,
      cell: (r) => <RepoLink repo={r.def.repo} history={history} />,
      sort: (r) => r.def.repo,
      line: 2,
    },
    { id: 'ref', header: WORDS.ref, cell: (r) => refOf(r.def), grow: 1, line: 2 },
    {
      id: 'time',
      header: history ? WORDS.took : WORDS.runningFor,
      cell: (r) => dur(r.elapsed),
      sort: (r) => r.elapsed,
      line: 1,
    },
    {
      id: 'when',
      header: history ? WORDS.ended : WORDS.started,
      cell: (r) => (
        <DateTime value={(history ? (r.endedAt ?? r.startAt) : r.startAt) * 1000} />
      ),
      sort: (r) => (history ? (r.endedAt ?? 0) : r.startAt),
      line: 2,
    },
  ];
}

/** The detail under a run row: the run's facts (what the columns do not show) and its jobs on its own clock. */
export function RunDetail({ run }: { run: RunView }) {
  const t = useNowSeconds();
  const loaded = useRunsWithJobs([run]);
  return (
    <Load result={loaded} what="the jobs of this run" reload={() => undefined}>
      {(runs) => {
        const full = runs[0] ?? run;
        return (
          <RowDetail>
            <FactGrid dense items={runFacts(full, 'row')} />
            <RunsTimeline runs={[full]} t={t} />
          </RowDetail>
        );
      }}
    </Load>
  );
}
