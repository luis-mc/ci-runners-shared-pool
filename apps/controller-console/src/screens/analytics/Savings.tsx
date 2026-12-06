// Analytics > Savings (LOOK182, port P28): minutes and money the pool saved against GitHub-hosted runners, over the
// one Analytics range. Three tiles, then the split by repository and by machine side by side. An estimate: the page
// says so and names the rates it used. The rates editor lives in Settings and the custom date range is gone (Q-A9).
import {
  Empty,
  Pane,
  PaneColumns,
  StatGrid,
  StatTile,
  Stack,
  Table,
  Text,
  TextLink,
  formatNumber,
  type Column,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { repoPath } from '../jobs/words';
import { SAVINGS_WORDS as W, money, ratesUsed } from '../savings/words';
import { rangeWords, useAnalyticsRange } from './range';

type Row = Schemas['SavingsRow'];

const repositoryColumns: Column<Row>[] = [
  {
    id: 'key',
    header: W.repository,
    cell: (r) => <TextLink to={repoPath(r.key)}>{r.key}</TextLink>,
    sort: (r) => r.key,
    kind: 'grow',
  },
  {
    id: 'minutes',
    header: W.minutes,
    cell: (r) => formatNumber(r.minutes),
    sort: (r) => r.minutes,
  },
  {
    id: 'money',
    header: W.columnSaved,
    cell: (r) => money(r.money),
    sort: (r) => r.money,
  },
];

const machineColumns: Column<Row>[] = [
  { id: 'key', header: W.machine, cell: (r) => r.key, sort: (r) => r.key, kind: 'grow' },
  { id: 'jobs', header: W.jobs, cell: (r) => formatNumber(r.jobs), sort: (r) => r.jobs },
  {
    id: 'minutes',
    header: W.minutes,
    cell: (r) => formatNumber(r.minutes),
    sort: (r) => r.minutes,
  },
  {
    id: 'money',
    header: W.columnSaved,
    cell: (r) => money(r.money),
    sort: (r) => r.money,
  },
];

export function Savings() {
  const client = useClient();
  const { days } = useAnalyticsRange();
  const { result, reload } = useLoad(
    // `days` always goes, because without it the API answers for today.
    () => unwrap(client.GET('/api/v1/savings', { params: { query: { days } } })),
    [client, days],
  );
  // The rates line is a note; the page stands without it when the rates cannot be read.
  const rates = useLoad(() => unwrap(client.GET('/api/v1/savings/rates')), [client]);
  const ratesLine = rates.result.state === 'ready' ? ratesUsed(rates.result.data) : '';
  return (
    <Load result={result} what="the savings report" reload={reload}>
      {(r) => (
        <Stack>
          <Text>
            {`Against GitHub-hosted runners, ${rangeWords(days)}: ${money(r.total.money)} and ${formatNumber(r.total.minutes)} minutes of billed time.`}
          </Text>
          <StatGrid>
            <StatTile
              label={W.tileSaved}
              tone="money"
              value={money(r.total.money)}
              note={rangeWords(days)}
            />
            <StatTile
              label={W.tileRun}
              tone="time"
              value={formatNumber(r.total.minutes)}
              unit={W.minutesUnit}
            />
            <StatTile label={W.jobs} tone="info" value={formatNumber(r.total.jobs)} />
          </StatGrid>
          {r.total.jobs === 0 ? (
            <Empty title={W.empty} />
          ) : (
            <PaneColumns>
              <Pane title={W.byRepository} count={r.by_repository.length}>
                <Table
                  caption={W.byRepositoryCaption}
                  columns={repositoryColumns}
                  rows={r.by_repository}
                  rowKey={(x) => x.key}
                  rowLabel={(x) => x.key}
                />
              </Pane>
              <Pane title={W.byMachine} count={r.by_machine.length}>
                <Table
                  caption={W.byMachineCaption}
                  columns={machineColumns}
                  rows={r.by_machine}
                  rowKey={(x) => x.key}
                  rowLabel={(x) => x.key}
                />
                {ratesLine ? <Text tone="muted">{ratesLine}</Text> : null}
              </Pane>
            </PaneColumns>
          )}
          <Text tone="muted">{r.note}</Text>
          {r.total.public_minutes > 0 ? (
            <Text tone="muted">{`${formatNumber(r.total.public_minutes)} of these minutes are from public repositories. ${W.publicNote}`}</Text>
          ) : null}
          {r.not_priced > 0 ? (
            <Text tone="muted">{W.notPriced(r.not_priced)}</Text>
          ) : null}
          <Text tone="muted">{W.source(r.source_url, r.copied_on, r.rates_changed)}</Text>
        </Stack>
      )}
    </Load>
  );
}
