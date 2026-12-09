// Analytics > Charts (CRSP746, prototype LOOK215 `ChartsScreen`): jobs per day with the forecast, the wait and run
// time per day, pool CPU and memory, the forecast for the next days and the busiest hours, over the one range. The
// daily-summaries export sits at the end of the filter row. A chart has a text equivalent (UX-41, UX-17).
import {
  CardGrid,
  ExportButton,
  Heatmap,
  Page,
  PageHeader,
  Pane,
  TrendChart,
  fileNameOf,
  type Point,
  type Series,
} from '@crsp/ui';
import { useClient, type Schemas } from '../../api/api';
import { Load } from '../common';
import { ANALYTICS_WORDS as W, plural } from './analyticsWords';
import { useJobStats } from './data';
import { AnalyticsFilters, EmptyHistory } from './filters';
import { rangeWords, useAnalyticsRange } from './range';

type Day = Schemas['DayStat'];
type Stats = Schemas['JobStats'];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
/** A day as the prototype's axis says it: "21 Nov" (the API's days are UTC dates). */
export const dayLabel = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/** An hour as the prototype's axis says it: "13:00" (the API's hour starts are UTC). */
export const hourLabel = (start: string): string =>
  new Date(start).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });

/** The share of days with a forecast whose job count was within 20% of it, in percent (the aim is 80%). */
export function forecastHit(days: readonly Day[]): number | undefined {
  const rated = days.filter((d) => d.jobs_forecast !== undefined && d.jobs > 0);
  if (rated.length === 0) return undefined;
  const inside = rated.filter(
    (d) => Math.abs(d.jobs - (d.jobs_forecast ?? 0)) <= d.jobs * 0.2,
  ).length;
  return Math.round((inside / rated.length) * 100);
}

/** An older controller leaves `bucket` out of the answer, which means day. */
export const isHourly = (s: Stats): boolean => s.bucket === 'hour';

const dayPoints = (
  days: readonly Day[],
  y: (d: Day) => number | undefined,
  hourly = false,
): Point[] =>
  days.flatMap((d) => {
    const v = y(d);
    return v === undefined
      ? []
      : [{ x: hourly ? hourLabel(d.day) : dayLabel(d.day), y: v }];
  });

export function chartsOf(s: Stats): {
  title: string;
  unit: 'count' | 'seconds' | 'percent';
  series: Series[];
}[] {
  const next = s.forecast_next ?? [];
  const hourly = isHourly(s);
  const per = hourly ? 'hour' : 'day';
  return [
    {
      title: `Jobs per ${per}`,
      unit: 'count',
      series: [
        {
          id: 'actual',
          label: 'Jobs',
          kind: 'column',
          points: dayPoints(s.days, (d) => d.jobs, hourly),
        },
        {
          id: 'forecast',
          label: 'Forecast',
          points: dayPoints(s.days, (d) => d.jobs_forecast, hourly),
        },
      ],
    },
    {
      title: `Wait per ${per}, slow end`,
      unit: 'seconds',
      series: [
        {
          id: 'wait',
          label: W.slowEnd,
          points: dayPoints(s.days, (d) => d.wait_p90, hourly),
        },
      ],
    },
    {
      title: `Run time per ${per}`,
      unit: 'seconds',
      series: [
        {
          id: 'run',
          label: 'Median run time',
          points: dayPoints(s.days, (d) => d.run_p50, hourly),
        },
      ],
    },
    {
      title: 'CPU and memory, pool average',
      unit: 'percent',
      series: [
        { id: 'cpu', label: 'CPU', points: dayPoints(s.days, (d) => d.cpu_pct, hourly) },
        {
          id: 'mem',
          label: 'Memory',
          points: dayPoints(s.days, (d) => d.mem_pct, hourly),
        },
      ],
    },
    {
      title: `Forecast, next ${plural(next.length || 7, 'day', 'days')}`,
      unit: 'count',
      series: [
        {
          id: 'f',
          label: 'Jobs, forecast',
          points: next.map((f) => ({
            x: dayLabel(f.day),
            y: f.jobs,
            lo: f.lo,
            hi: f.hi,
          })),
        },
      ],
    },
  ];
}

/** The busiest hours: one row a weekday, Monday first; the contract counts 0 as Sunday. */
export function hourRows(s: Stats): { label: string; values: number[] }[] {
  return WEEKDAYS.map((label, i) => {
    const weekday = (i + 1) % 7;
    return {
      label,
      values: Array.from(
        { length: 24 },
        (_, hour) =>
          (s.hours ?? []).find((h) => h.weekday === weekday && h.hour === hour)?.count ??
          0,
      ),
    };
  });
}

export function Charts() {
  const { days } = useAnalyticsRange();
  const client = useClient();
  const { result, reload } = useJobStats(days, days === 1 ? 'hour' : undefined);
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
  const hit = result.state === 'ready' ? forecastHit(result.data.days) : undefined;
  const empty = result.state === 'ready' && result.data.days.every((d) => d.jobs === 0);
  return (
    <Page>
      <PageHeader
        title={W.charts}
        lead={`Per ${result.state === 'ready' && isHourly(result.data) ? 'hour' : 'day'}, ${rangeWords(days)}.${hit === undefined ? '' : ` Forecast hit ${hit}% (aim 80%).`}`}
      />
      <AnalyticsFilters
        label={W.charts}
        extra={
          <ExportButton
            what="daily summaries"
            label={W.exportCsv}
            run={exportSummaries}
          />
        }
      />
      {empty ? <EmptyHistory /> : null}
      <Load result={result} what="the charts" reload={reload}>
        {(s) => (
          <CardGrid columns={2}>
            {chartsOf(s).map((ch) => (
              <Pane key={ch.title} title={ch.title}>
                <TrendChart
                  label={ch.title}
                  series={empty ? [] : ch.series}
                  unit={ch.unit}
                  emptyText={W.noLive}
                />
              </Pane>
            ))}
            <Pane title="Busiest hours">
              <Heatmap label="Jobs by weekday and hour" rows={hourRows(s)} unit="count" />
            </Pane>
          </CardGrid>
        )}
      </Load>
    </Page>
  );
}
