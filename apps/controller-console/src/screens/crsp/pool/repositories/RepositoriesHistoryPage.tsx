// CRSP732 (WP-A; prototype `reporting11.RepositoriesHistoryScreen`): how each repository did over its last 10 finished
// runs. A name opens its finished runs. Average run and last run ended are shown when the numbers are known. CRSP770: the
// prototype's title line (the count and the live mark), no lead and no breadcrumb, Live/History tabs.
import {
  DateTime,
  Page,
  PageHeader,
  Pane,
  PercentMeter,
  Table,
  useNow,
  type Column,
} from '@crsp/ui';
import { Load } from '../../../common';
import { dur } from '../../common/format';
import { HistorySwitch, Reloadable, useNoCrumbs } from '../../common/listParts';
import { REPOSITORIES_HISTORY, REPOSITORIES_LIVE, RepoLink } from '../../common/links';
import { LastResults } from '../../common/marks';
import { passRate, useRepoRows, type RepoRow } from '../../common/model/lists';
import { fact, liveAt } from '../../common/titleLine';
import { TOP_WORDS, WORDS } from '../../common/words';

const columns: Column<RepoRow>[] = [
  {
    id: 'name',
    header: WORDS.repo,
    grow: 2,
    cell: (r) => <RepoLink repo={r.repo} history />,
    sort: (r) => r.name,
    line: 1,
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
    line: 1,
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
    line: 2,
  },
  {
    id: 'took',
    header: 'Average run',
    cell: (r) => (r.avgSecs === undefined ? '' : dur(r.avgSecs)),
    sort: (r) => r.avgSecs ?? 0,
    line: 2,
  },
  {
    id: 'when',
    header: 'Last run ended',
    cell: (r) =>
      r.lastEndedAt === undefined ? 'never' : <DateTime value={r.lastEndedAt * 1000} />,
    sort: (r) => r.lastEndedAt ?? 0,
    line: 2,
  },
];

export function RepositoriesHistoryPage() {
  return <Reloadable>{(reload) => <RepositoriesHistory reload={reload} />}</Reloadable>;
}

function RepositoriesHistory({ reload }: { reload: () => void }) {
  useNoCrumbs();
  const t = useNow() / 1000;
  const rows = useRepoRows();
  return (
    <Page>
      <PageHeader
        title="Repositories"
        facts={
          rows.state === 'ready' ? [fact(rows.data.length, TOP_WORDS.repositories)] : []
        }
        live={liveAt(t)}
      />
      <HistorySwitch
        live={REPOSITORIES_LIVE}
        history={REPOSITORIES_HISTORY}
        label="Repositories sections"
      />
      <Load result={rows} what="repositories" reload={reload}>
        {(all) => (
          <Pane title="Repositories" count={all.length}>
            <Table
              caption="Repositories with their finished runs"
              columns={columns}
              rows={all}
              rowKey={(r) => r.repo}
              rowLabel={(r) => r.name}
              fold="lines"
            />
          </Pane>
        )}
      </Load>
    </Page>
  );
}
