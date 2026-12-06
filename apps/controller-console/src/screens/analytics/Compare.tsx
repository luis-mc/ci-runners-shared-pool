// Analytics > Compare (LOOK182, port P28; observability R5.34): one repository's jobs on crsp and on GitHub-hosted
// runners, over the one Analytics range. The repository is chosen from the pool's own repositories, slowest first.
// The comparison reads GitHub (ten a minute per person), so it loads on the Compare button, never on a click of the
// range (Q-A10). It reads only and starts nothing.
import {
  ActionBar,
  Button,
  Empty,
  Message,
  Pane,
  PaneColumns,
  SelectField,
  Stack,
  Table,
  Text,
  TrendBars,
  formatDuration,
  formatNumber,
  type Column,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { Load } from '../common';
import { SAVINGS_WORDS as W, money } from '../savings/words';
import { rangeWords, useAnalyticsRange, type RangeDays } from './range';

type Row = Schemas['SpeedRow'];
type Trend = Schemas['InsightTrendRepository'];
type Comparison = Schemas['SpeedComparison'];

const secs = (n: number | undefined, count: number): string =>
  count === 0 || n === undefined ? 'not known' : formatDuration(n);

const columns: Column<Row>[] = [
  {
    id: 'job',
    header: W.compareJob,
    cell: (r) => r.job,
    sort: (r) => r.job,
    kind: 'grow',
  },
  {
    id: 'crsp',
    header: W.compareOnCrsp,
    cell: (r) => secs(r.crsp.run.median_seconds, r.crsp.run.count),
  },
  {
    id: 'hosted',
    header: W.compareOnHosted,
    cell: (r) => secs(r.hosted.run.median_seconds, r.hosted.run.count),
  },
  {
    id: 'runs',
    header: W.compareRuns,
    cell: (r) => formatNumber(r.crsp.run.count),
    sort: (r) => r.crsp.run.count,
  },
  {
    id: 'cost',
    header: W.compareWouldCost,
    cell: (r) => money(r.cost_avoided_usd),
    sort: (r) => r.cost_avoided_usd,
  },
];

/** The pool's repositories, the one that slowed most first (the prototype's default is the slowest). */
export function bySlowdown(items: readonly Trend[]): Trend[] {
  return [...items].sort(
    (a, b) => (b.change_percent ?? -Infinity) - (a.change_percent ?? -Infinity),
  );
}

/** The wait sentence, from the slow end of the rows' queue waits. */
export function waitLine(rows: readonly Row[]): string {
  const worst = (pick: (r: Row) => Schemas['SpeedStat']) =>
    Math.max(0, ...rows.map((r) => (pick(r).count > 0 ? pick(r).p95_seconds : 0)));
  return `Waiting for a runner: crsp ${formatDuration(worst((r) => r.crsp.queue))} at the slow end; GitHub-hosted ${formatDuration(worst((r) => r.hosted.queue))}. crsp costs ${money(0)} a minute.`;
}

/** The middle of the jobs' medians on one kind of runner; 0 when no job has a run on it. */
export function middleRun(rows: readonly Row[], side: 'crsp' | 'hosted'): number {
  const v = rows
    .filter((r) => r[side].run.count > 0)
    .map((r) => r[side].run.median_seconds)
    .sort((a, b) => a - b);
  if (v.length === 0) return 0;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? (v[m] as number) : ((v[m - 1] as number) + (v[m] as number)) / 2;
}

export function Compare() {
  const client = useClient();
  const { days } = useAnalyticsRange();
  const trends = useLoad(
    () => unwrap(client.GET('/api/v1/insights/trends', { params: { query: { days } } })),
    [client, days],
  );
  return (
    <Load
      result={trends.result}
      what="the repositories of the pool"
      reload={trends.reload}
    >
      {(t) =>
        t.repositories.length === 0 ? (
          <Empty title={W.compareNone} />
        ) : (
          <Picked trends={bySlowdown(t.repositories)} days={days} />
        )
      }
    </Load>
  );
}

function Picked({ trends, days }: { trends: Trend[]; days: RangeDays }) {
  const client = useClient();
  const [repo, setRepo] = useState<string>(trends[0]?.repository ?? '');
  const [out, setOut] = useState<{ days: number; data: Comparison } | undefined>();
  // A repository that left the list (the range changed) falls back to the slowest one.
  useEffect(() => {
    if (!trends.some((x) => x.repository === repo) && trends[0])
      setRepo(trends[0].repository);
  }, [trends, repo]);
  const trend = trends.find((x) => x.repository === repo);
  const run = useCommand(async () => {
    const data = await unwrap(
      client.GET('/api/v1/compare', { params: { query: { repository: repo, days } } }),
    );
    setOut({ days, data });
    return true;
  });
  const shown = out && out.data.repository === repo ? out : undefined;
  const stale = shown !== undefined && shown.days !== days;
  return (
    <Stack>
      <Text>{W.compareLead(repo, rangeWords(days))}</Text>
      <Pane title={W.comparePane}>
        <SelectField
          label={W.compareRepository}
          value={repo}
          onChange={setRepo}
          choices={trends.map((x) => ({ value: x.repository, label: x.repository }))}
        />
        {run.error ? (
          <Message tone="problem">{`Could not compare. ${run.error}`}</Message>
        ) : null}
        {stale ? <Message tone="note">{W.compareStale}</Message> : null}
      </Pane>
      {shown && !stale ? (
        shown.data.excluded ? (
          <Message tone="note">{shown.data.reason ?? W.compareExcluded}</Message>
        ) : shown.data.rows.length === 0 ? (
          <Empty title={W.compareEmpty} />
        ) : (
          <PaneColumns>
            <Pane title={W.compareRunTime}>
              <Text>
                {`Median ${formatDuration(middleRun(shown.data.rows, 'crsp'))} on crsp; about ${formatDuration(middleRun(shown.data.rows, 'hosted'))} on GitHub-hosted.`}
              </Text>
              {trend ? (
                <TrendBars
                  label={`${repo} run time`}
                  values={trend.points.map((p) => p.median_seconds)}
                />
              ) : null}
              <Text tone="muted">{waitLine(shown.data.rows)}</Text>
              <Text tone="muted">
                {W.compareTotal(
                  shown.data.total_minutes_saved,
                  shown.data.total_cost_avoided_usd,
                )}
              </Text>
            </Pane>
            <Pane title={W.compareByJob} count={shown.data.rows.length}>
              <Table
                caption={`Jobs of ${repo} on crsp and on GitHub-hosted runners`}
                columns={columns}
                rows={shown.data.rows}
                rowKey={(r) => r.job}
                rowLabel={(r) => r.job}
              />
            </Pane>
          </PaneColumns>
        )
      ) : (
        <Empty title={W.compareBefore} />
      )}
      <ActionBar
        primary={
          <Button
            kind="primary"
            busy={run.busy}
            busyLabel={W.compareRunning}
            disabled={repo === ''}
            reason={repo === '' ? W.compareChoose : undefined}
            onPress={() => void run.run()}
          >
            {W.compareRun}
          </Button>
        }
      />
    </Stack>
  );
}
