// Analytics > Savings (CRSP746, prototype LOOK215 `SavingsScreen`): what running on the pool saved against
// GitHub-hosted runners over the one range. The view switch (By repository, By machine) and the range share the page
// top's control row; three tiles; the table of the view with the rates as its footer.
import {
  Page,
  PageHeader,
  Pane,
  StatGrid,
  StatTile,
  Table,
  Tabs,
  TextLink,
  useQueryFilters,
  type Column,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { machinePath } from '../crsp/common/paths';
import { repoPath } from '../jobs/words';
import { money } from '../savings/words';
import { ANALYTICS_WORDS as W } from './analyticsWords';
import { useMachineList, useSavings } from './data';
import { AnalyticsFilters, EmptyHistory } from './filters';
import { rangeWords, useAnalyticsRange } from './range';
import { repoShort } from './words';

type Row = Schemas['SavingsRow'];
type Rates = Schemas['SavingsRates'];

const OS_NAMES = { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as const;

/** "Rates: Linux $0.008, Windows $0.016, macOS $0.08 a minute. Public repositories count minutes, not money." */
export function ratesFooter(t: Rates | undefined): string {
  const parts = t
    ? (['linux', 'windows', 'macos'] as const).flatMap((os) => {
        const r = t.rates.find((x) => x.os === os && x.size === 'standard');
        return r ? [`${OS_NAMES[os]} ${'$'}${r.per_minute}`] : [];
      })
    : [];
  const rates = parts.length ? `Rates: ${parts.join(', ')} a minute. ` : '';
  return `${rates}Public repositories count minutes, not money.`;
}

const repoColumns: Column<Row>[] = [
  {
    id: 'r',
    header: W.repo,
    cell: (r) => <TextLink to={repoPath(r.key)}>{repoShort(r.key)}</TextLink>,
    grow: 2,
    line: 1,
  },
  {
    id: 'min',
    header: W.minutes,
    cell: (r) => String(Math.round(r.minutes)),
    sort: (r) => r.minutes,
    line: 2,
  },
  {
    id: 's',
    header: W.saved,
    cell: (r) => money(r.money),
    sort: (r) => r.money,
    line: 1,
  },
];

function machineColumns(idOf: (name: string) => string | undefined): Column<Row>[] {
  return [
    {
      id: 'm',
      header: W.machine,
      cell: (r) => {
        const id = idOf(r.key);
        return id ? <TextLink to={machinePath(id)}>{r.key}</TextLink> : r.key;
      },
      grow: 2,
      line: 1,
    },
    {
      id: 'j',
      header: W.jobs,
      cell: (r) => String(r.jobs),
      sort: (r) => r.jobs,
      line: 2,
    },
    {
      id: 'min',
      header: W.minutes,
      cell: (r) => String(Math.round(r.minutes)),
      sort: (r) => r.minutes,
      line: 2,
    },
    {
      id: 's',
      header: W.saved,
      cell: (r) => money(r.money),
      sort: (r) => r.money,
      line: 1,
    },
  ];
}

export function Savings() {
  const client = useClient();
  const { days } = useAnalyticsRange();
  const sav = useSavings(days);
  const machines = useMachineList();
  const rates = useLoad(() => unwrap(client.GET('/api/v1/savings/rates')), [client]);
  const [fv, setFv] = useQueryFilters(['view']);
  const view = fv.view === 'machine' ? 'machine' : 'repo';
  const idOf = (name: string): string | undefined =>
    machines.result.state === 'ready'
      ? machines.result.data.items.find((m) => m.name === name)?.id
      : undefined;
  return (
    <Page>
      <PageHeader
        title={W.savings}
        lead={`Against GitHub-hosted runners, ${rangeWords(days)}.`}
        controls={
          <>
            <Tabs
              label={W.view}
              tabs={[
                { id: 'repo', label: W.byRepo },
                { id: 'machine', label: W.byMachine },
              ]}
              current={view}
              onChange={(v) => setFv('view', v === 'machine' ? 'machine' : '')}
            />
            <AnalyticsFilters label={W.savings} />
          </>
        }
      />
      <Load result={sav.result} what="the savings report" reload={sav.reload}>
        {(r) =>
          r.total.jobs === 0 ? (
            <EmptyHistory />
          ) : (
            <>
              <StatGrid>
                <StatTile label={W.saved} value={money(r.total.money)} tone="money" />
                <StatTile
                  label={W.minutes}
                  value={String(Math.round(r.total.minutes))}
                  unit="min"
                  tone="time"
                />
                <StatTile label={W.jobs} value={String(r.total.jobs)} tone="info" />
              </StatGrid>
              <Pane
                title={view === 'repo' ? W.byRepo : W.byMachine}
                count={view === 'repo' ? r.by_repository.length : r.by_machine.length}
                footer={ratesFooter(
                  rates.result.state === 'ready' ? rates.result.data : undefined,
                )}
              >
                {view === 'repo' ? (
                  <Table<Row>
                    caption={W.byRepo}
                    columns={repoColumns}
                    rows={r.by_repository}
                    rowKey={(x) => x.key}
                    fold="lines"
                  />
                ) : (
                  <Table<Row>
                    caption={W.byMachine}
                    columns={machineColumns(idOf)}
                    rows={r.by_machine}
                    rowKey={(x) => x.key}
                    fold="lines"
                  />
                )}
              </Pane>
            </>
          )
        }
      </Load>
    </Page>
  );
}
