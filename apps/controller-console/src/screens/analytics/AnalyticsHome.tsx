// Analytics landing (LOOK191, prototype `analytics6.tsx` AnalyticsScreen, Q-A1, Q-A13): the lead from the three
// questions, two tiles, the panes "Slower?", "Waiting why?" and "Runner or code?", the folded Tests and Guardrails, and
// the More rows. Every pane loads and fails on its own and names itself when it fails. Built from shared parts only.
import {
  BarList,
  Disclosure,
  Empty,
  LiveText,
  Pane,
  PaneColumns,
  RowList,
  StatGrid,
  StatTile,
  Stack,
  Status,
  Table,
  Text,
  TextLink,
  TrendBars,
  formatDuration,
  type BarItem,
  type Column,
  type RowItem,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { useFindings } from '../insights/api';
import { repoPath } from '../jobs/words';
import { money } from '../savings/words';
import { GuardrailsPane } from './GuardrailsPane';
import { TestsPane } from './TestsPane';
import { QUEUE_ANALYSIS_PATH } from './queueRoute';
import { rangeWords, useAnalyticsRange, type RangeDays } from './range';
import {
  HISTORY,
  HOME_WORDS as W,
  MORE_FIXED,
  causeRows,
  changeWord,
  elsewhereLine,
  homeLead,
  movedRepositories,
  passRate,
  repoShort,
  roundedChange,
  slowestSystems,
  stayedCount,
  suggestionsLine,
  systemHistory,
  systemLabel,
  systemNote,
  trendSub,
  waitingFooter,
  type MachineLite,
} from './words';
import { OVERVIEW_PATH } from '../crsp/common/paths';

type WaitRow = Schemas['WaitSplitRow'];

const seconds = (s: number | undefined): string =>
  s === undefined ? 'not known' : formatDuration(s);

function useTrends(days: RangeDays) {
  const client = useClient();
  return useLoad(
    () => unwrap(client.GET('/api/v1/insights/trends', { params: { query: { days } } })),
    [client, days],
  );
}
function useCauses(days: RangeDays) {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/insights/failure-causes', { params: { query: { days } } }),
      ),
    [client, days],
  );
}
function useWaits(days: RangeDays, group: 'os_arch' | 'label') {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/insights/waits', { params: { query: { days, group } } }),
      ),
    [client, days, group],
  );
}
function useMachineList() {
  const client = useClient();
  return useLoad(() => unwrap(client.GET('/api/v1/machines')), [client]);
}
function useJobsInRange(days: RangeDays) {
  const client = useClient();
  return useLoad(
    () => unwrap(client.GET('/api/v1/jobs/stats', { params: { query: { days } } })),
    [client, days],
  );
}

const clockNow = (): string =>
  new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

function Tiles({ days }: { days: RangeDays }) {
  const stats = useJobsInRange(days);
  const causes = useCauses(days);
  const machines = useMachineList();
  const total =
    stats.result.state === 'ready'
      ? stats.result.data.days.reduce((n, d) => n + d.jobs, 0)
      : undefined;
  const rate =
    total !== undefined && causes.result.state === 'ready'
      ? passRate(total, causes.result.data)
      : undefined;
  const failed =
    causes.result.state === 'ready'
      ? causes.result.data.code + causes.result.data.flaky + causes.result.data.runner
      : undefined;
  const online =
    machines.result.state === 'ready'
      ? machines.result.data.items.filter((m) => m.online)
      : undefined;
  const slots = online?.reduce((n, m) => n + (m.settings?.job_slots ?? 0), 0);
  const busy = online?.reduce((n, m) => n + m.slots_used, 0);
  const pct = slots ? Math.round(((busy ?? 0) / slots) * 100) : undefined;
  return (
    <StatGrid>
      <StatTile
        glyph
        label={W.passRate}
        tone={rate === undefined ? 'info' : rate >= 90 ? 'ok' : 'warn'}
        {...(rate === undefined ? {} : { value: String(rate), unit: '%' })}
        to={`${HISTORY}?result=failed`}
        linkName={W.seeFailed}
        {...(rate === undefined
          ? {
              note:
                stats.result.state === 'failed' || causes.result.state === 'failed'
                  ? 'The pass rate could not be read.'
                  : 'No finished jobs in this range.',
            }
          : { note: `${failed} of ${total} jobs failed in ${rangeWords(days)}` })}
      />
      <StatTile
        glyph
        label={W.poolBusy}
        tone={pct !== undefined && pct >= 85 ? 'warn' : 'ok'}
        {...(pct === undefined ? {} : { value: String(pct), unit: '%' })}
        to={OVERVIEW_PATH}
        linkName={W.openNow}
        {...(pct === undefined
          ? { note: 'No machine is online.' }
          : {
              note: `${busy} of ${slots} slots busy now on ${online?.length} ${online?.length === 1 ? 'machine' : 'machines'}`,
            })}
      />
    </StatGrid>
  );
}

function Slower({ days }: { days: RangeDays }) {
  const r = useTrends(days);
  return (
    <Pane
      title={W.slower}
      {...(r.result.state === 'ready'
        ? { count: movedRepositories(r.result.data.repositories).length }
        : {})}
    >
      <Load result={r.result} what="the repositories that got slower" reload={r.reload}>
        {(d) => {
          const moved = movedRepositories(d.repositories);
          const more = stayedCount(d.repositories, moved);
          return d.repositories.length === 0 ? (
            <Empty title={W.noTrends} />
          ) : (
            <Stack>
              {d.covered_days < d.days ? (
                <Text tone="muted">{W.notEnough(d.covered_days, d.days)}</Text>
              ) : null}
              {moved.map((x) => (
                <Stack key={x.repository_id} gap="tight">
                  <Text>
                    <TextLink to={repoPath(x.repository)}>
                      {repoShort(x.repository)}
                    </TextLink>{' '}
                    <Status
                      kind={roundedChange(x) > 8 ? 'waiting' : 'ok'}
                      word={changeWord(x)}
                    />
                  </Text>
                  <Text tone="muted">{trendSub(x, seconds(x.median_seconds))}</Text>
                  <TrendBars
                    label={`${repoShort(x.repository)} run time over ${rangeWords(days)}`}
                    values={x.points.map((p) => p.median_seconds)}
                    tone={roundedChange(x) > 8 ? 'needs' : 'ok'}
                  />
                </Stack>
              ))}
              <Text tone="muted">
                {`${more} more stayed within 5%. All repositories: `}
                <TextLink to="/analytics/compare">Compare</TextLink>.
              </Text>
            </Stack>
          );
        }}
      </Load>
    </Pane>
  );
}

const labelColumns: Column<WaitRow>[] = [
  {
    id: 'labels',
    header: 'Labels asked for',
    kind: 'grow',
    cell: (r) => <code>{r.key}</code>,
  },
  { id: 'jobs', header: 'Jobs', cell: (r) => String(r.jobs), sort: (r) => r.jobs },
  {
    id: 'median',
    header: 'Median wait',
    cell: (r) => seconds(r.wait.p50_seconds),
    sort: (r) => r.wait.p50_seconds ?? -1,
  },
  {
    id: 'slow',
    header: 'Slow end',
    cell: (r) => seconds(r.wait.p90_seconds),
    sort: (r) => r.wait.p90_seconds ?? -1,
  },
];

function LabelFold({ days }: { days: RangeDays }) {
  const r = useWaits(days, 'label');
  return (
    <Load result={r.result} what="the waits by label" reload={r.reload}>
      {(d) => (
        <Disclosure summary={W.labelsFold(d.rows.length)}>
          <Table
            caption={W.labelsCaption}
            columns={labelColumns}
            rows={slowestSystems(d.rows)}
            rowKey={(x) => x.key}
          />
        </Disclosure>
      )}
    </Load>
  );
}

function WaitingWhy({ days }: { days: RangeDays }) {
  const r = useWaits(days, 'os_arch');
  const m = useMachineList();
  const machines: MachineLite[] = m.result.state === 'ready' ? m.result.data.items : [];
  return (
    <Pane
      title={W.waiting}
      {...(r.result.state === 'ready' ? { count: r.result.data.rows.length } : {})}
    >
      <Load result={r.result} what="the waits by system" reload={r.reload}>
        {(d) => {
          const rows = slowestSystems(d.rows);
          const items: BarItem[] = rows.map((x) => ({
            key: x.key,
            label: `${systemLabel(x.key)} (${systemNote(x.key, machines)})`,
            value: x.wait.p90_seconds ?? 0,
            text: `slow end ${seconds(x.wait.p90_seconds)}`,
            linkName: `Jobs for ${systemLabel(x.key)}`,
            to: systemHistory(x.key),
          }));
          return rows.length === 0 ? (
            <Empty title={W.noWaits} />
          ) : (
            <Stack>
              <BarList
                label={`Slow end of the wait by system, ${rangeWords(days)}`}
                items={items}
              />
              <Text tone="muted">{waitingFooter(rows[0], machines)}</Text>
              <LabelFold days={days} />
            </Stack>
          );
        }}
      </Load>
    </Pane>
  );
}

function RunnerOrCode({ days }: { days: RangeDays }) {
  const r = useCauses(days);
  return (
    <Pane
      title={W.runnerOrCode}
      {...(r.result.state === 'ready' ? { count: r.result.data.total } : {})}
    >
      <Load result={r.result} what="the causes of the failures" reload={r.reload}>
        {(c) =>
          c.total === 0 ? (
            <Empty title={W.noFailures} />
          ) : (
            <Stack>
              <BarList
                label={`Failed jobs by cause, ${rangeWords(days)}`}
                items={causeRows(c).map((x): BarItem => ({
                  key: x.key,
                  label: x.label,
                  value: x.value,
                  text: `${x.value} ${x.value === 1 ? 'job' : 'jobs'}`,
                  linkName: x.linkName,
                  to: x.to,
                }))}
              />
              <Text tone="muted">
                {`${c.runner} ${c.runner === 1 ? 'failure was' : 'failures were'} the runner. `}
                <TextLink to="/doctor">Open Doctor</TextLink>.
              </Text>
            </Stack>
          )
        }
      </Load>
    </Pane>
  );
}

/** The More rows. A row whose number is still loading says the fixed line; it never shows a made-up number. */
function More({ days }: { days: RangeDays }) {
  const client = useClient();
  const findings = useFindings(undefined);
  const savings = useLoad(
    () => unwrap(client.GET('/api/v1/savings', { params: { query: { days } } })),
    [client, days],
  );
  const elsewhere = useLoad(
    () =>
      unwrap(client.GET('/api/v1/insights/elsewhere', { params: { query: { days } } })),
    [client, days],
  );
  const open = findings.result.state === 'ready' ? findings.result.data.items : undefined;
  const suggestions = open
    ? suggestionsLine(
        open.length,
        open.reduce((n, f) => n + f.minutes_saved_week, 0),
        days,
      )
    : 'The changes that would save the most minutes, ranked';
  const sav =
    savings.result.state === 'ready'
      ? `${money(savings.result.data.total.money)} and ${Math.round(savings.result.data.total.minutes)} minutes against GitHub runners`
      : 'What running on the pool saved against GitHub runners';
  const els =
    elsewhere.result.state === 'ready'
      ? elsewhereLine(elsewhere.result.data.items.length)
      : 'Jobs that ran on another runner instead of the pool';
  const rows: RowItem[] = [
    { key: 's', title: 'Suggestions', line: suggestions, to: '/analytics/suggestions' },
    { key: 'v', title: 'Savings', line: sav, to: '/analytics/savings' },
    { key: 'c', title: 'Compare', line: MORE_FIXED.compare, to: '/analytics/compare' },
    { key: 'h', title: 'Charts', line: MORE_FIXED.charts, to: '/analytics/charts' },
    { key: 'e', title: 'Run elsewhere', line: els, to: '/analytics/elsewhere' },
    {
      key: 'f',
      title: 'Run failures',
      line: MORE_FIXED.failures,
      to: '/analytics/failures',
    },
    { key: 'i', title: 'Insights', line: MORE_FIXED.insights, to: '/analytics/insights' },
    {
      key: 'q',
      title: 'Queue analysis',
      line: MORE_FIXED.queue,
      to: QUEUE_ANALYSIS_PATH,
    },
  ];
  return (
    <Pane title={W.more} count={rows.length}>
      <RowList items={rows} />
    </Pane>
  );
}

/** The lead: a sentence from the three questions. It loads beside the panes and is left out until it can be built. */
function Lead({ days }: { days: RangeDays }) {
  const trends = useTrends(days);
  const waits = useWaits(days, 'os_arch');
  const causes = useCauses(days);
  const worst =
    trends.result.state === 'ready'
      ? [...trends.result.data.repositories].sort(
          (a, b) => (b.change_percent ?? -Infinity) - (a.change_percent ?? -Infinity),
        )[0]
      : undefined;
  const slow: WaitRow | undefined =
    waits.result.state === 'ready'
      ? slowestSystems(waits.result.data.rows)[0]
      : undefined;
  return (
    <Text>
      {homeLead(
        days,
        worst,
        slow,
        causes.result.state === 'ready' ? causes.result.data : undefined,
      )}
    </Text>
  );
}

export function AnalyticsHome() {
  const { days } = useAnalyticsRange();
  return (
    <Stack gap="section">
      <Lead days={days} />
      <LiveText text={W.liveLine(clockNow())} />
      <Tiles days={days} />
      <PaneColumns columns={3}>
        <Slower days={days} />
        <WaitingWhy days={days} />
        <RunnerOrCode days={days} />
      </PaneColumns>
      <TestsPane />
      <GuardrailsPane />
      <More days={days} />
    </Stack>
  );
}
