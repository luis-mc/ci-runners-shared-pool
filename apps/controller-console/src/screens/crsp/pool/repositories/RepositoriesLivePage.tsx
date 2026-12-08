// CRSP732 (WP-A; prototype `reporting11.RepositoriesLiveScreen`): Pool opens here. Every repository with its active runs,
// waiting jobs and last 10 runs; a repository name opens Runs filtered to it; a row opens that repository's runs on a
// timeline. Counts come from the live runs and jobs (CRSP728's repository activity replaces the aggregate through
// `useRepoActivity`).
import {
  FilterBar,
  Freshness,
  Loading,
  Message,
  Page,
  PageHeader,
  Pane,
  PercentMeter,
  Status,
  Table,
  useNow,
  type Column,
} from '@crsp/ui';
import { Load } from '../../../common';
import { clock, repoShort } from '../../common/format';
import { HistorySwitch, Reloadable, useListFilters } from '../../common/listParts';
import { REPOSITORIES_HISTORY, REPOSITORIES_LIVE, RepoLink } from '../../common/links';
import { LastResults } from '../../common/marks';
import { useLiveRuns, useRunsWithJobs } from '../../common/model/hooks';
import { passRate, plural, useRepoRows, type RepoRow } from '../../common/model/lists';
import type { RunView } from '../../common/model/types';
import { RunsTimeline } from '../../common/runsTimeline';
import { repoStatus, type RepoState } from '../../common/states';
import { WORDS } from '../../common/words';

/** The detail under a repository row: its live runs on one clock. */
function RepoRuns({ repo }: { repo: string }) {
  const live = useLiveRuns({ repo });
  return (
    <Load result={live} what="the runs of this repository" reload={() => undefined}>
      {(p) =>
        p.rows.length === 0 ? (
          <Message tone="note" dismissible={false}>
            {WORDS.noRepoRun}
          </Message>
        ) : (
          <RepoRunsTimeline runs={p.rows} repo={repo} />
        )
      }
    </Load>
  );
}

function RepoRunsTimeline({ runs, repo }: { runs: readonly RunView[]; repo: string }) {
  const t = useNow() / 1000;
  const withJobs = useRunsWithJobs(runs);
  if (withJobs.state !== 'ready') return <Loading what="Loading the runs" />;
  return <RunsTimeline runs={withJobs.data} t={t} label={`Runs of ${repoShort(repo)}`} />;
}

export function RepositoriesLivePage() {
  return <Reloadable>{(reload) => <RepositoriesLive reload={reload} />}</Reloadable>;
}

function RepositoriesLive({ reload }: { reload: () => void }) {
  const t = useNow() / 1000;
  const rows = useRepoRows();
  const [fv, setFv] = useListFilters();
  const q = fv.q ?? '';
  const f = (fv.state ?? '') as '' | RepoState;
  return (
    <Page>
      <Load result={rows} what="repositories" reload={reload} heading="Repositories">
        {(all) => {
          const shown = all.filter(
            (r) =>
              (!f || r.state === f) &&
              r.name.toLowerCase().includes(q.trim().toLowerCase()),
          );
          const active = all.reduce((n, r) => n + r.active, 0);
          const queued = all.reduce((n, r) => n + r.queued, 0);
          const columns: Column<RepoRow>[] = [
            {
              id: 'state',
              header: WORDS.status,
              cell: (r) => <Status {...repoStatus(r.state)} />,
              sort: (r) => r.state,
              line: 1,
            },
            {
              id: 'name',
              header: WORDS.repo,
              grow: 2,
              cell: (r) => <RepoLink repo={r.repo} />,
              sort: (r) => r.name,
              title: (r) => r.repo,
              line: 1,
            },
            {
              id: 'active',
              header: 'Active runs',
              cell: (r) => String(r.active),
              sort: (r) => r.active,
              line: 2,
            },
            {
              id: 'queued',
              header: 'Waiting jobs',
              cell: (r) => String(r.queued),
              sort: (r) => r.queued,
              line: 2,
            },
            {
              id: 'last',
              header: 'Last 10 runs',
              cell: (r) =>
                r.last.length ? (
                  <LastResults results={r.last} label={`Last runs of ${r.name}`} />
                ) : (
                  'no run yet'
                ),
              sort: (r) => r.last.filter((x) => x === 'passed').length,
              line: 2,
            },
            {
              id: 'rate',
              header: 'Passed',
              cell: (r) =>
                r.last.length ? (
                  <PercentMeter
                    label={`Passed of the last ${r.last.length} runs of ${r.name}`}
                    value={passRate(r.last)}
                    warnAt={101}
                  />
                ) : (
                  'no run yet'
                ),
              secondary: true,
            },
          ];
          return (
            <>
              <PageHeader
                title="Repositories"
                lead={`${active} ${active === 1 ? 'run is' : 'runs are'} active across ${all.filter((r) => r.active).length} of ${all.length} repositories, ${queued} ${queued === 1 ? 'job waits' : 'jobs wait'} for a runner.`}
              />
              <HistorySwitch
                live={REPOSITORIES_LIVE}
                history={REPOSITORIES_HISTORY}
                now="live"
              />
              <Freshness at={clock(t)} by="runner" />
              <FilterBar
                label="Repositories"
                search={{
                  value: q,
                  onChange: (v) => setFv('q', v),
                  label: 'Search repositories',
                }}
                filters={[
                  {
                    id: 'state',
                    label: WORDS.status,
                    kind: 'chips',
                    allLabel: 'All',
                    value: f,
                    options: [
                      { value: 'active', label: 'Running' },
                      { value: 'waiting', label: 'Waiting' },
                      { value: 'idle', label: 'Idle' },
                    ],
                  },
                ]}
                onChange={(_id, v) => setFv('state', v)}
                count={plural(shown.length, 'repository', 'repositories')}
              />
              <Pane title="Repositories" count={shown.length}>
                <Table
                  caption="Repositories with their active runs, waiting jobs and last 10 runs"
                  columns={columns}
                  rows={shown}
                  rowKey={(r) => r.repo}
                  rowLabel={(r) => r.name}
                  fold="lines"
                  detail={{
                    label: 'Runs',
                    rowOpen: true,
                    render: (r) => <RepoRuns repo={r.repo} />,
                  }}
                />
              </Pane>
            </>
          );
        }}
      </Load>
    </Page>
  );
}
