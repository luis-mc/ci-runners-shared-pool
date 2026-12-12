// CRSP732 (WP-A; prototype `reporting11.RepositoriesLiveScreen`): Pool opens here. Every repository with its active runs,
// waiting jobs and last 10 runs; a row (or its name) opens Timeline filtered to that repository (LOOK316: a row no longer
// expands, and the Pool filters stay with it). Counts come from the live runs and jobs (CRSP728's repository activity replaces the aggregate through
// `useRepoActivity`). CRSP770 (owner 08 Dec): the prototype's title line (runs going, jobs waiting, live mark), no
// sentence under the title and no breadcrumb, Live/History tabs, search, Status chips and the count on one control row.
import {
  DateTime,
  Empty,
  FilterBar,
  Page,
  PageControls,
  PageHeader,
  Pane,
  PercentMeter,
  Status,
  Table,
  TextLink,
  useNow,
  type Column,
} from '@crsp/ui';
import { useNavigate } from 'react-router-dom';
import { Load } from '../../../common';
import { dur, repoShort } from '../../common/format';
import { Reloadable, useListFilters, useNoCrumbs } from '../../common/listParts';
import { LastResults } from '../../common/marks';
import { passRate, plural, useRepoRows, type RepoRow } from '../../common/model/lists';
import { POOL_TIMELINE, withQuery } from '../../common/paths';
import { repoStatus, type RepoState } from '../../common/states';
import { fact, liveAt } from '../../common/titleLine';
import { TOP_WORDS, WORDS } from '../../common/words';

/** The Status of the shared State: `running` is the repositories with a run going. Any other word is for another view. */
const STATUS_WORDS: readonly string[] = ['running', 'waiting', 'idle'];
const statusWord = (state: string): string => (STATUS_WORDS.includes(state) ? state : '');
const statusOf = (state: string): '' | RepoState => {
  const w = statusWord(state);
  return w === 'running' ? 'active' : (w as '' | RepoState);
};

export function RepositoriesLivePage() {
  return <Reloadable>{(reload) => <RepositoriesLive reload={reload} />}</Reloadable>;
}

function RepositoriesLive({ reload }: { reload: () => void }) {
  useNoCrumbs();
  const t = useNow() / 1000;
  const rows = useRepoRows();
  const navigate = useNavigate();
  const [fv, setFv] = useListFilters();
  const q = fv.q ?? '';
  // LOOK316: Status is the shared State: Running and Waiting are the same words on Timeline; Idle only exists here.
  const f = statusOf(fv.state ?? '');
  // A repository opens Timeline with the Pool filters now on and its Repository set (a row, its name and Enter agree).
  const timelineOf = (r: RepoRow): string =>
    withQuery(POOL_TIMELINE, { ...fv, repo: r.repo });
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
              cell: (r) => <TextLink to={timelineOf(r)}>{repoShort(r.repo)}</TextLink>,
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
              sort: (r) => passRate(r.last),
              secondary: true,
            },
            {
              id: 'took',
              header: 'Average run',
              cell: (r) => (r.avgSecs === undefined ? '' : dur(r.avgSecs)),
              sort: (r) => r.avgSecs ?? 0,
              secondary: true,
            },
            {
              id: 'when',
              header: 'Last run ended',
              cell: (r) =>
                r.lastEndedAt === undefined ? (
                  'never'
                ) : (
                  <DateTime value={r.lastEndedAt * 1000} />
                ),
              sort: (r) => r.lastEndedAt ?? 0,
              secondary: true,
            },
          ];
          return (
            <>
              <PageHeader
                title="Repositories"
                facts={[
                  fact(active, TOP_WORDS.runsGoing),
                  fact(queued, TOP_WORDS.jobsWaiting, 'warning'),
                ]}
                live={liveAt(t)}
              />
              <PageControls>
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
                      value: statusWord(fv.state ?? ''),
                      options: [
                        { value: 'running', label: 'Running' },
                        { value: 'waiting', label: 'Waiting' },
                        { value: 'idle', label: 'Idle' },
                      ],
                    },
                  ]}
                  onChange={(_id, v) => setFv('state', v)}
                  count={plural(shown.length, 'repository', 'repositories')}
                />
              </PageControls>
              <Pane title="Repositories" count={shown.length}>
                {shown.length === 0 ? (
                  <Empty title={WORDS.noRepoMatch} />
                ) : (
                  <Table
                    caption="Repositories with their active runs, waiting jobs and last 10 runs"
                    columns={columns}
                    rows={shown}
                    rowKey={(r) => r.repo}
                    rowLabel={(r) => r.name}
                    fold="lines"
                    onPress={(r) => void navigate(timelineOf(r))}
                  />
                )}
              </Pane>
            </>
          );
        }}
      </Load>
    </Page>
  );
}
