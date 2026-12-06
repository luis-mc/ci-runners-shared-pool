// LOOK165: Pool > History (`/pool/history`, prototype history6.tsx): every finished job of the last 90 days with a
// server search, folded filters, group by and a CSV export. "Show more" pages over the cursor API (Q-N7, recommendation
// kept: no page numbers). The search runs on the server (Q-N10, recommendation kept). CORE-1 to CORE-7; the shared parts
// only, no app CSS.
import {
  Breadcrumbs,
  Disclosure,
  ExportButton,
  Freshness,
  Message,
  Page,
  PageHeader,
  Pane,
  SearchBar,
  Segmented,
  SelectField,
  Status,
  Table,
  Text,
  TextLink,
  Button,
  formatDuration,
  type Column,
} from '@crsp/ui';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { unwrap, useClient } from '../../api/api';
import { useMachines } from '../../api/machines';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { allRepositories } from '../repositories/plans';
import { useJobList, type JobsQuery } from '../jobs/api';
import { historyCsv } from './historyCsv';
import {
  API_RESULT,
  GROUP_OPTIONS,
  HISTORY_STEP,
  KEPT_DAYS,
  NO_EXPORT,
  NO_MATCH,
  RANGE_OPTIONS,
  SEARCH_LABEL,
  SEARCH_PLACEHOLDER,
  filterSummary,
  freshnessOf,
  groupKey,
  kindOf,
  leadOf,
  repoShort,
  resultOf,
  waitedOf,
  whenOf,
  whyOf,
  type HistoryGroup,
  type HistoryResult,
  type Job,
} from './historyWords';

const RESULTS: readonly HistoryResult[] = ['passed', 'failed', 'cancelled'];
const asResult = (v: string | null): HistoryResult | '' =>
  RESULTS.find((r) => r === v) ?? '';
const fromDays = (days: number): string =>
  new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10) +
  'T00:00:00Z';

export function HistoryPage() {
  const client = useClient();
  // Analytics links land here with `?q=` and `?result=` set (prototype).
  const [params] = useSearchParams();
  const [query, setQuery] = useState(() => params.get('q') ?? '');
  const [result, setResult] = useState<HistoryResult | ''>(() =>
    asResult(params.get('result')),
  );
  const [repo, setRepo] = useState('');
  const [machine, setMachine] = useState('');
  const [range, setRange] = useState(String(KEPT_DAYS));
  const [group, setGroup] = useState<HistoryGroup>(() =>
    params.get('result') ? 'repository' : 'none',
  );

  const repos = useLoad(() => allRepositories(client, {}), []);
  const machines = useMachines();
  const repoChoices = repos.result.state === 'ready' ? repos.result.data.items : [];
  const machineChoices =
    machines.result.state === 'ready' ? machines.result.data.items : [];
  const repoId = repoChoices.find((r) => r.full_name === repo)?.id;

  const filter: JobsQuery = useMemo(
    () => ({
      state: 'done',
      limit: HISTORY_STEP,
      from: fromDays(Number(range)),
      ...(query.trim() ? { q: query.trim() } : {}),
      ...(result ? { result: API_RESULT[result] } : {}),
      ...(repoId ? { repository_id: repoId } : {}),
      ...(machine ? { machine_id: machine } : {}),
    }),
    [query, result, repoId, machine, range],
  );
  const key = JSON.stringify(filter);
  const { result: first, reload } = useJobList(filter);

  // "Show more": the rows after the first page, read by the cursor. A new filter starts again.
  const [more, setMore] = useState<{
    key: string;
    items: Job[];
    cursor: string | undefined;
  }>({ key, items: [], cursor: undefined });
  const [busy, setBusy] = useState(false);
  const [moreError, setMoreError] = useState('');
  useEffect(() => {
    setMore({ key, items: [], cursor: undefined });
    setMoreError('');
  }, [key]);
  const mine = more.key === key ? more : { key, items: [] as Job[], cursor: undefined };

  const showMore = async (cursor: string) => {
    setBusy(true);
    setMoreError('');
    try {
      const page = await unwrap(
        client.GET('/api/v1/jobs', { params: { query: { ...filter, cursor } } }),
      );
      setMore({ key, items: [...mine.items, ...page.items], cursor: page.next_cursor });
    } catch (e) {
      setMoreError(e instanceof Error ? e.message : 'The next jobs could not be read.');
    } finally {
      setBusy(false);
    }
  };

  const exportAll = async () => {
    const rows: Job[] = [];
    let cursor: string | undefined;
    do {
      const page = await unwrap(
        client.GET('/api/v1/jobs', {
          params: { query: { ...filter, limit: 100, ...(cursor ? { cursor } : {}) } },
        }),
      );
      rows.push(...page.items);
      cursor = page.next_cursor;
    } while (cursor);
    return historyCsv(rows);
  };

  const columns: Column<Job>[] = [
    {
      id: 'result',
      header: 'Result',
      cell: (j) => <Status kind={kindOf(resultOf(j))} word={resultOf(j)} />,
      sort: (j) => resultOf(j),
      // The reason sits beside the result word (UX-72: a status word, its reason and a Details button).
      long: (j) => ({ full: `${j.job_name}. ${whyOf(j)}.`, short: whyOf(j) }),
    },
    {
      id: 'job',
      header: 'Job',
      grow: 2,
      cell: (j) => <TextLink to={`/pool/now/jobs/${j.id}`}>{j.job_name}</TextLink>,
    },
    {
      id: 'repo',
      header: 'Repository',
      grow: 2,
      cell: (j) => repoShort(j.repository),
      sort: (j) => j.repository,
    },
    { id: 'branch', header: 'Branch', secondary: true, cell: (j) => j.branch ?? '' },
    {
      id: 'machine',
      header: 'Machine',
      secondary: true,
      cell: (j) => j.runner_name ?? j.machine_id ?? '',
      sort: (j) => j.runner_name ?? j.machine_id ?? '',
    },
    {
      id: 'wait',
      header: 'Waited',
      secondary: true,
      cell: (j) => formatDuration(waitedOf(j)),
      sort: waitedOf,
    },
    {
      id: 'took',
      header: 'Took',
      cell: (j) => formatDuration(j.run_seconds ?? 0),
      sort: (j) => j.run_seconds ?? 0,
    },
    {
      id: 'when',
      header: 'When',
      cell: (j) => whenOf(j),
      sort: (j) => j.completed_at ?? '',
    },
  ];

  const machineName = machineChoices.find((m) => m.id === machine)?.name ?? machine;
  const set =
    <T,>(f: (v: T) => void) =>
    (v: T) =>
      f(v);
  const table = (caption: string, rows: readonly Job[]) => (
    <Table
      caption={caption}
      columns={columns}
      rows={rows}
      rowKey={(j) => String(j.id)}
      oneLine
    />
  );

  return (
    <Page>
      <Breadcrumbs
        trail={[{ to: '/pool/now', label: 'Now' }, { label: 'History' }]}
        back="/pool/now"
      />
      {controls()}
      {first.state === 'loading' || first.data === undefined ? (
        <PageHeader title="History" lead="Finished jobs of the pool." />
      ) : null}
      <Load result={first} what="job history" reload={reload}>
        {(page) => {
          const rows = [...page.items, ...mine.items];
          const total = page.total ?? rows.length;
          const next =
            mine.key === key && mine.items.length > 0 ? mine.cursor : page.next_cursor;
          const failed = rows.filter((j) => resultOf(j) === 'failed').length;
          const groups = [...new Set(rows.map((j) => groupKey(group, j)))].map((k) => ({
            k,
            rows: rows.filter((j) => groupKey(group, j) === k),
          }));
          return (
            <>
              <PageHeader title="History" lead={leadOf(total, failed, Number(range))} />
              {rows[0]?.completed_at ? (
                // One line for the page, from the newest job: a line in every row would make each row two lines (UX-72).
                <Freshness at={whenOf(rows[0])} by={freshnessOf(rows[0])} />
              ) : null}
              {rows.length === 0 ? (
                <Message tone="note">{NO_MATCH}</Message>
              ) : group === 'none' ? (
                <Pane
                  title="Finished jobs"
                  count={total}
                  footer={
                    next ? (
                      <Button
                        onPress={() => void showMore(next)}
                        busy={busy}
                        busyLabel="Loading more jobs"
                      >
                        Show more
                      </Button>
                    ) : null
                  }
                >
                  {table('Finished jobs', rows)}
                  {moreError ? <Message tone="problem">{moreError}</Message> : null}
                </Pane>
              ) : (
                <>
                  {groups.map((g) => (
                    <Pane
                      key={g.k}
                      title={g.k}
                      count={g.rows.length}
                      fold={{
                        summary: `${g.rows.length} ${g.rows.length === 1 ? 'job' : 'jobs'}, ${g.rows.filter((j) => resultOf(j) === 'failed').length} failed`,
                        open: groups.length <= 2,
                      }}
                    >
                      {table(`Finished jobs, ${g.k}`, g.rows.slice(0, 20))}
                    </Pane>
                  ))}
                  {next ? (
                    <Button
                      onPress={() => void showMore(next)}
                      busy={busy}
                      busyLabel="Loading more jobs"
                    >
                      Show more
                    </Button>
                  ) : null}
                </>
              )}
              <Pane title="Export">
                <Text>
                  The file holds every job that matches the search and filters, {total}{' '}
                  rows.
                </Text>
                <ExportButton
                  what="job history"
                  label="Export as CSV"
                  primary
                  disabled={total === 0}
                  reason={NO_EXPORT}
                  run={exportAll}
                />
              </Pane>
            </>
          );
        }}
      </Load>
    </Page>
  );

  function controls() {
    return (
      <>
        <SearchBar
          value={query}
          onChange={set(setQuery)}
          label={SEARCH_LABEL}
          placeholder={SEARCH_PLACEHOLDER}
          autoFocus
        />
        <Disclosure
          summary={filterSummary(result, repo ? repoShort(repo) : '', machineName, range)}
        >
          <Segmented<HistoryResult>
            label="Result"
            value={result}
            onChange={set(setResult)}
            options={RESULTS.map((r) => ({
              value: r,
              label: r[0]?.toUpperCase() + r.slice(1),
            }))}
          />
          <SelectField
            label="Repository"
            value={repo}
            onChange={set(setRepo)}
            choices={[
              { value: '', label: 'Every repository' },
              ...repoChoices.map((r) => ({
                value: r.full_name,
                label: repoShort(r.full_name),
              })),
            ]}
          />
          <SelectField
            label="Machine"
            value={machine}
            onChange={set(setMachine)}
            choices={[
              { value: '', label: 'Every machine' },
              ...machineChoices.map((m) => ({ value: m.id, label: m.name ?? m.id })),
            ]}
          />
          <SelectField
            label="How far back"
            value={range}
            onChange={set(setRange)}
            choices={RANGE_OPTIONS}
          />
        </Disclosure>
        <Segmented<HistoryGroup>
          label="Group by"
          allLabel={null}
          value={group}
          onChange={(v) => v && setGroup(v)}
          options={GROUP_OPTIONS}
        />
      </>
    );
  }
}
