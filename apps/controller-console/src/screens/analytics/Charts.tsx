// Analytics > Charts (LOOK183, Q-A11): the prototype's charts on the one shared range. Pool CPU and memory, jobs and
// waits per day, the forecast for the next days and how it held ("within 20%"), the CPU of each machine today, the
// run time per day, the daily-summaries export and the busiest hours. A chart supports the words beside it and has a
// text equivalent (UX-41, UX-17). This file passes data only.
import {
  ActionBar,
  ExportButton,
  Heatmap,
  Pane,
  PaneColumns,
  Stack,
  Text,
  TrendChart,
  fileNameOf,
  formatNumber,
  type Point,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { CpuPerMachine } from '../jobs/ChartsMachines';
import { rangeWords, useAnalyticsRange } from './range';

type Day = Schemas['DayStat'];

export const CHARTS_WORDS = {
  lead: (days: number) =>
    `Jobs, waits and load per day over ${rangeWords(days)}, the busiest hours and what comes next.`,
  jobs: 'Jobs per day',
  wait: 'Wait per day, slow end',
  load: 'CPU and memory, pool average',
  next: 'Forecast: next 7 days',
  versus: 'Forecast against what happened',
  runTime: 'Run time per day',
  busiest: 'Busiest hours',
  busiestFold: 'Jobs by weekday and hour of the day',
  exportTitle: 'Export',
  exportLabel: 'Export as CSV',
  exportWhat: 'daily summaries',
  emptyJobs: 'No jobs in this range.',
  emptyWait: 'No waits in this range.',
  emptyLoad: 'No load data.',
  emptyHistory: 'Not enough history.',
  emptyRuns: 'No runs in this range.',
  /** The share of days whose job count was within 20% of the forecast. */
  held: (pct: number) =>
    `${formatNumber(pct)}% of the days were within 20% of the forecast. The aim is about 80%.`,
  noForecastDays: 'No day of this range had a forecast yet.',
  covered: (have: number, want: number) =>
    `History reaches back ${have} of ${want} days.`,
} as const;

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

/** The pool's stats of the range: per day jobs and waits, the forecast, the busiest hours. */
function useChartStats(days: number) {
  const client = useClient();
  return useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/jobs/stats', {
          params: { query: { days: days as 1 | 7 | 14 | 30 | 90 } },
          signal,
        }),
      ),
    [client, days],
  );
}

const at = (day: string): number => Date.parse(`${day}T00:00:00Z`);

/** The share of days with a forecast whose job count was within 20% of it (the aim is about 80%). */
export function withinTwentyPercent(days: readonly Day[]): {
  inside: number;
  of: number;
} {
  const rated = days.filter((d) => d.jobs_forecast !== undefined && d.jobs > 0);
  const inside = rated.filter(
    (d) => Math.abs(d.jobs - (d.jobs_forecast ?? 0)) <= d.jobs * 0.2,
  ).length;
  return { inside, of: rated.length };
}

const dayPoints = (days: readonly Day[], y: (d: Day) => number | undefined): Point[] =>
  days.flatMap((d) => {
    const v = y(d);
    return v === undefined ? [] : [{ x: at(d.day), y: v }];
  });

export function ChartsTab() {
  const { days } = useAnalyticsRange();
  const client = useClient();
  const { result, reload } = useChartStats(days);
  const exportSummaries = async () => {
    const to = new Date();
    const from = new Date(to.getTime() - days * 86_400_000);
    const res = await client.GET('/api/v1/exports/job-summaries', {
      params: { query: { from: from.toISOString(), to: to.toISOString() } },
      parseAs: 'blob',
    });
    if (!res.response.ok) {
      const env = res.error as { error?: { message?: string } } | undefined;
      throw new Error(
        env?.error?.message ?? `The controller answered ${res.response.status}.`,
      );
    }
    return {
      blob: res.data as Blob,
      filename: fileNameOf(res.response.headers.get('Content-Disposition')),
    };
  };
  return (
    <Stack gap="section">
      <Text tone="muted">{CHARTS_WORDS.lead(days)}</Text>
      <Load result={result} what="the charts" reload={reload}>
        {(s) => {
          const held = withinTwentyPercent(s.days);
          const W = CHARTS_WORDS;
          return (
            <>
              <PaneColumns>
                <Pane title={W.jobs}>
                  <TrendChart
                    label={W.jobs}
                    unit="count"
                    emptyText={W.emptyJobs}
                    series={[
                      {
                        id: 'jobs',
                        label: 'Jobs',
                        kind: 'column',
                        points: dayPoints(s.days, (d) => d.jobs),
                      },
                    ]}
                  />
                </Pane>
                <Pane title={W.wait}>
                  <TrendChart
                    label="Wait per day"
                    unit="seconds"
                    emptyText={W.emptyWait}
                    series={[
                      {
                        id: 'wait',
                        label: 'Slow end of the wait',
                        points: dayPoints(s.days, (d) => d.wait_p90),
                      },
                    ]}
                  />
                </Pane>
                <Pane title={W.load}>
                  <TrendChart
                    label="CPU and memory"
                    unit="percent"
                    emptyText={W.emptyLoad}
                    series={[
                      {
                        id: 'cpu',
                        label: 'CPU',
                        points: dayPoints(s.days, (d) => d.cpu_pct),
                      },
                      {
                        id: 'mem',
                        label: 'Memory',
                        points: dayPoints(s.days, (d) => d.mem_pct),
                      },
                    ]}
                  />
                </Pane>
                <Pane title={W.next}>
                  <TrendChart
                    label="Jobs forecast with range"
                    unit="count"
                    emptyText={W.emptyHistory}
                    series={[
                      {
                        id: 'next',
                        label: 'Jobs, forecast',
                        points: (s.forecast_next ?? []).map((f) => ({
                          x: at(f.day),
                          y: f.jobs,
                          lo: f.lo,
                          hi: f.hi,
                        })),
                      },
                    ]}
                  />
                </Pane>
              </PaneColumns>
              <Pane title={W.versus}>
                <Stack>
                  <Text>
                    {held.of === 0
                      ? W.noForecastDays
                      : W.held(Math.round((held.inside / held.of) * 100))}
                  </Text>
                  <TrendChart
                    label="Jobs, forecast against actual"
                    unit="count"
                    emptyText={W.emptyHistory}
                    series={[
                      {
                        id: 'actual',
                        label: 'Actual jobs',
                        kind: 'column',
                        points: dayPoints(s.days, (d) => d.jobs),
                      },
                      {
                        id: 'forecast',
                        label: 'Forecast',
                        points: dayPoints(s.days, (d) => d.jobs_forecast),
                      },
                    ]}
                  />
                </Stack>
              </Pane>
              <PaneColumns>
                <CpuPerMachine />
                <Pane title={W.runTime}>
                  <TrendChart
                    label="Median run time"
                    unit="seconds"
                    emptyText={W.emptyRuns}
                    series={[
                      {
                        id: 'run',
                        label: 'Median run time',
                        points: dayPoints(s.days, (d) => d.run_p50),
                      },
                    ]}
                  />
                </Pane>
              </PaneColumns>
              <Pane title={W.exportTitle}>
                <ActionBar
                  primary={
                    <ExportButton
                      what={W.exportWhat}
                      label={W.exportLabel}
                      run={exportSummaries}
                    />
                  }
                />
              </Pane>
              <Pane title={W.busiest} fold={{ summary: W.busiestFold }}>
                <Heatmap
                  label="Jobs started by weekday and hour"
                  unit="count"
                  rows={WEEKDAYS.map((label, i) => {
                    // The contract counts 0 as Sunday; the rows start on Monday.
                    const weekday = (i + 1) % 7;
                    return {
                      label,
                      short: label.slice(0, 3),
                      values: Array.from(
                        { length: 24 },
                        (_, hour) =>
                          s.hours.find((h) => h.weekday === weekday && h.hour === hour)
                            ?.count ?? 0,
                      ),
                    };
                  })}
                />
              </Pane>
            </>
          );
        }}
      </Load>
    </Stack>
  );
}
