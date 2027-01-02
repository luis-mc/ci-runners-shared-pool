// Analytics > Compare (CRSP746, prototype LOOK215 `CompareScreen`; observability R5.34): one repository's jobs on crsp
// and on GitHub-hosted runners over the one range. The repository is the page's second filter, the slowest first.
// The comparison reads GitHub (ten a minute per person): it loads once per repository and range a person picks, and
// reads only.
import {
  FactGrid,
  Message,
  Page,
  PageHeader,
  Pane,
  Table,
  TrendBars,
  formatDuration,
  useQueryFilters,
  type Column,
} from '@snap/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { money } from '../savings/words';
import { ANALYTICS_WORDS as W } from './analyticsWords';
import { useTrends } from './data';
import { AnalyticsFilters, EmptyHistory } from './filters';
import { rangeWords, useAnalyticsRange, type RangeDays } from './range';
import { repoShort } from './words';

type Row = Schemas['SpeedRow'];
type Trend = Schemas['InsightTrendRepository'];

const secs = (n: number | undefined, count: number): string =>
  count === 0 || n === undefined ? 'not known' : formatDuration(n);

const columns: Column<Row>[] = [
  { id: 'job', header: W.job, cell: (r) => r.job, grow: 2, line: 1 },
  {
    id: 'crsp',
    header: W.onCrsp,
    cell: (r) => secs(r.crsp.run.median_seconds, r.crsp.run.count),
    sort: (r) => r.crsp.run.median_seconds,
    line: 2,
  },
  {
    id: 'gh',
    header: W.onGitHub,
    cell: (r) => secs(r.hosted.run.median_seconds, r.hosted.run.count),
    sort: (r) => r.hosted.run.median_seconds,
    line: 2,
  },
  {
    id: 'runs',
    header: W.runs,
    cell: (r) => String(r.crsp.run.count),
    sort: (r) => r.crsp.run.count,
    secondary: true,
  },
  {
    id: 'cost',
    header: W.wouldCost,
    cell: (r) => money(r.cost_avoided_usd),
    sort: (r) => r.cost_avoided_usd,
    line: 1,
  },
];

/** The pool's repositories, the one that slowed most first (the prototype's default is the slowest). */
export function bySlowdown(items: readonly Trend[]): Trend[] {
  return [...items].sort(
    (a, b) => (b.change_percent ?? -Infinity) - (a.change_percent ?? -Infinity),
  );
}

/** The slow end (p95) of the queue wait on one side, over the jobs that ran there. */
export function slowWait(rows: readonly Row[], side: 'crsp' | 'hosted'): number {
  return Math.max(
    0,
    ...rows.map((r) => (r[side].queue.count > 0 ? r[side].queue.p95_seconds : 0)),
  );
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

function Comparison({
  repo,
  trend,
  days,
}: {
  repo: string;
  trend: Trend;
  days: RangeDays;
}) {
  const client = useClient();
  const r = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/compare', { params: { query: { repository: repo, days } } }),
      ),
    [client, repo, days],
  );
  return (
    <Load
      result={r.result}
      what={`the comparison of ${repoShort(repo)}`}
      reload={r.reload}
    >
      {(c) =>
        c.excluded ? (
          <Message tone="note">
            {c.reason ?? 'This repository cannot be compared.'}
          </Message>
        ) : (
          <>
            <FactGrid
              dense
              items={[
                {
                  name: `${W.median} ${W.onCrsp}`,
                  value: formatDuration(middleRun(c.rows, 'crsp')),
                },
                {
                  name: `${W.median} ${W.onGitHub}`,
                  value: `about ${formatDuration(middleRun(c.rows, 'hosted'))}`,
                },
                {
                  name: `${W.slowEnd} wait`,
                  value: `crsp ${formatDuration(slowWait(c.rows, 'crsp'))}, GitHub-hosted ${formatDuration(slowWait(c.rows, 'hosted'))}`,
                },
                {
                  name: W.trend,
                  value: (
                    <TrendBars
                      label={`${repoShort(repo)} run time`}
                      values={trend.points.map((p) => p.median_seconds)}
                    />
                  ),
                },
              ]}
            />
            <Pane title={W.jobs} count={c.rows.length}>
              <Table<Row>
                caption={`Jobs of ${repoShort(repo)}`}
                columns={columns}
                rows={c.rows}
                rowKey={(x) => x.job}
                fold="lines"
              />
            </Pane>
          </>
        )
      }
    </Load>
  );
}

export function Compare() {
  const { days } = useAnalyticsRange();
  const t = useTrends(days);
  const [fv, setFv] = useQueryFilters(['repo']);
  const trends = t.result.state === 'ready' ? bySlowdown(t.result.data.repositories) : [];
  const picked = trends.find((x) => x.repository === fv.repo) ?? trends[0];
  const repo = picked?.repository ?? '';
  return (
    <Page>
      <PageHeader
        title={W.compare}
        lead={
          repo
            ? `${repoShort(repo)} on crsp and on GitHub-hosted runners, ${rangeWords(days)}.`
            : `On crsp and on GitHub-hosted runners, ${rangeWords(days)}.`
        }
      />
      <AnalyticsFilters
        label={W.compare}
        filters={
          trends.length
            ? [
                {
                  id: 'repo',
                  label: W.repo,
                  value: repo,
                  options: trends.map((x) => ({
                    value: x.repository,
                    label: repoShort(x.repository),
                  })),
                },
              ]
            : []
        }
        onChange={setFv}
      />
      <Load result={t.result} what="the repositories of the pool" reload={t.reload}>
        {() =>
          picked ? (
            <Comparison repo={repo} trend={picked} days={days} />
          ) : (
            <EmptyHistory />
          )
        }
      </Load>
    </Page>
  );
}
