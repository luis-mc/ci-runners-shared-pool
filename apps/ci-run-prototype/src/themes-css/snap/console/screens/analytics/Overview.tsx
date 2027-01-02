// Analytics > Overview (CRSP746, prototype LOOK215 `AnalyticsScreen`, D328): the few numbers and the suggestions that
// save time or money, each with its one action; healthy things fold to one line. The range is the first filter of the
// page top. Every number comes from the controller; a pane that cannot load says so on its own.
import {
  BarList,
  CardGrid,
  FactGrid,
  LinkButton,
  Page,
  PageHeader,
  Pane,
  StatGrid,
  StatTile,
  Status,
  Table,
  TextLink,
  formatDuration,
  type BarItem,
  type Column,
  type SummaryItem,
} from '@snap/ui';
import type { Schemas } from '../../api/api';
import { Load } from '../common';
import {
  JOBS_HISTORY,
  MACHINES_PATH,
  POOL_TIMELINE,
  listPath,
} from '../crsp/common/paths';
import { useFindings } from '../insights/api';
import { ranked, type Finding } from '../insights/words';
import { repoPath } from '../jobs/words';
import { money } from '../savings/words';
import { ANALYTICS_WORDS as W, plural } from './analyticsWords';
import {
  useCauses,
  useJobStats,
  useMachineList,
  useSavings,
  useTrends,
  useWaitingNow,
  useWaits,
} from './data';
import { AnalyticsFilters, EmptyHistory } from './filters';
import { GuardrailsPane } from './GuardrailsPane';
import { COMPARE_PATH, FAILURES_PATH, SAVINGS_PATH, SUGGESTIONS_PATH } from './paths';
import { rangeWords, useAnalyticsRange, type RangeDays } from './range';
import { SuggestionTable } from './SuggestionParts';
import { TestsPane } from './TestsPane';
import {
  changeWord,
  movedRepositories,
  passRate,
  repoShort,
  roundedChange,
  slowestSystems,
  systemHistory,
  systemLabel,
  systemNote,
  type MachineLite,
} from './words';

type Trend = Schemas['InsightTrendRepository'];
type WaitRow = Schemas['WaitSplitRow'];
type Causes = Schemas['InsightFailureCauses'];

const seconds = (s: number | undefined): string =>
  s === undefined ? 'not known' : formatDuration(s);

const clockNow = (): string =>
  new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** A count on the title line: "2 changes to make". */
const fact = (
  count: number,
  [one, many]: readonly [string, string],
  tone?: SummaryItem['tone'],
): SummaryItem => ({ count, word: one, plural: many, tone });

/** The lead: what the open suggestions would save and what the pool saved (LOOK215). */
export function overviewLead(
  open: number,
  minutes: number,
  saved: number | undefined,
  days: number,
): string {
  const words = rangeWords(days);
  const sav = saved === undefined ? '' : money(saved);
  if (open > 0)
    return `${plural(open, 'change saves', 'changes save')} about ${minutes} min a week.${sav ? ` Saved ${sav} in ${words}.` : ''}`;
  return `Nothing to change.${sav ? ` Saved ${sav} in ${words}.` : ''}`;
}

/** The causes of the failed jobs, in the order of the prototype, each with the page it opens. */
export function causeItems(c: Causes): BarItem[] {
  const row = (
    key: string,
    label: string,
    value: number,
    linkName: string,
    to: string,
  ): BarItem => ({ key, label, value, text: plural(value, 'job', 'jobs'), linkName, to });
  return [
    row(
      'code',
      'The code',
      c.code,
      'Failed by code',
      listPath(JOBS_HISTORY, { result: 'failed' }),
    ),
    row('flaky', 'A flaky test', c.flaky, 'Flaky', FAILURES_PATH),
    row('runner', 'The runner or machine', c.runner, 'Failed by the runner', '/doctor'),
    row(
      'cancel',
      'Cancelled by a newer push',
      c.cancelled,
      'Cancelled',
      listPath(JOBS_HISTORY, { result: 'cancelled' }),
    ),
  ];
}

export const trendColumns: Column<Trend>[] = [
  {
    id: 'repo',
    header: W.repo,
    cell: (r) => (
      <TextLink to={repoPath(r.repository)}>{repoShort(r.repository)}</TextLink>
    ),
    grow: 2,
  },
  {
    id: 'change',
    header: W.change,
    cell: (r) => (
      <Status kind={roundedChange(r) > 8 ? 'waiting' : 'ok'} word={changeWord(r)} />
    ),
    sort: (r) => r.change_percent ?? 0,
  },
  {
    id: 'median',
    header: W.median,
    cell: (r) => seconds(r.median_seconds),
    sort: (r) => r.median_seconds ?? 0,
    secondary: true,
  },
];

const labelColumns: Column<WaitRow>[] = [
  { id: 'labels', header: W.labelsAskedFor, grow: 2, cell: (r) => <code>{r.key}</code> },
  { id: 'jobs', header: W.jobs, cell: (r) => String(r.jobs), sort: (r) => r.jobs },
  {
    id: 'median',
    header: W.median,
    cell: (r) => seconds(r.wait.p50_seconds),
    sort: (r) => r.wait.p50_seconds ?? -1,
  },
  {
    id: 'slow',
    header: W.slowEnd,
    cell: (r) => seconds(r.wait.p90_seconds),
    sort: (r) => r.wait.p90_seconds ?? -1,
  },
];

function Tiles({ days, minutes }: { days: RangeDays; minutes: number | undefined }) {
  const stats = useJobStats(days);
  const causes = useCauses(days);
  const machines = useMachineList();
  const savings = useSavings(days);
  const total =
    stats.result.state === 'ready'
      ? stats.result.data.days.reduce((n, d) => n + d.jobs, 0)
      : undefined;
  const rate =
    total !== undefined && causes.result.state === 'ready'
      ? passRate(total, causes.result.data)
      : undefined;
  const online =
    machines.result.state === 'ready'
      ? machines.result.data.items.filter((m) => m.online)
      : undefined;
  const slots = online?.reduce((n, m) => n + (m.settings?.job_slots ?? 0), 0);
  const busy = online?.reduce((n, m) => n + m.slots_used, 0);
  const saved =
    savings.result.state === 'ready' ? savings.result.data.total.money : undefined;
  return (
    <StatGrid>
      <StatTile
        label={W.couldSave}
        {...(minutes === undefined ? {} : { value: String(minutes), unit: 'min' })}
        tone={minutes ? 'time' : 'ok'}
        to={SUGGESTIONS_PATH}
      />
      <StatTile
        label={W.saved}
        {...(saved === undefined ? {} : { value: money(saved) })}
        tone="money"
        to={SAVINGS_PATH}
      />
      <StatTile
        label={W.passRate}
        {...(rate === undefined ? {} : { value: String(rate), unit: '%' })}
        tone={rate === undefined || rate >= 90 ? 'ok' : 'warn'}
        to={listPath(JOBS_HISTORY, { result: 'failed' })}
      />
      <StatTile
        label={W.poolBusy}
        {...(slots === undefined ? {} : { value: `${busy ?? 0} of ${slots}` })}
        tone="info"
        to={POOL_TIMELINE}
      />
    </StatGrid>
  );
}

function Slower({ days }: { days: RangeDays }) {
  const r = useTrends(days);
  const moved =
    r.result.state === 'ready' ? movedRepositories(r.result.data.repositories) : [];
  return (
    <Pane
      title={W.slower}
      {...(r.result.state === 'ready' ? { count: moved.length } : {})}
      to={COMPARE_PATH}
    >
      <Load result={r.result} what="the repositories that got slower" reload={r.reload}>
        {() =>
          moved.length === 0 ? (
            <Status kind="ok" word="Every repository within 5%" />
          ) : (
            <Table<Trend>
              caption={W.slower}
              columns={trendColumns}
              rows={moved.slice(0, 4)}
              rowKey={(x) => String(x.repository_id)}
            />
          )
        }
      </Load>
    </Pane>
  );
}

function WaitingWhy({ days }: { days: RangeDays }) {
  const r = useWaits(days, 'os_arch');
  const m = useMachineList();
  const machines: MachineLite[] = m.result.state === 'ready' ? m.result.data.items : [];
  return (
    <Pane
      title={W.waitingWhy}
      {...(r.result.state === 'ready' ? { count: r.result.data.rows.length } : {})}
    >
      <Load result={r.result} what="the waits by system" reload={r.reload}>
        {(d) => (
          <BarList
            label={`${W.slowEnd} of the wait by system, ${rangeWords(days)}`}
            items={slowestSystems(d.rows).map((x): BarItem => ({
              key: x.key,
              label: `${systemLabel(x.key)} (${systemNote(x.key, machines)})`,
              value: x.wait.p90_seconds ?? 0,
              text: `${W.slowEnd.toLowerCase()} ${seconds(x.wait.p90_seconds)}`,
              linkName: `Jobs for ${systemLabel(x.key)}`,
              to: systemHistory(x.key),
            }))}
          />
        )}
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
        {(c) => (
          <BarList
            label={`Failed jobs by cause, ${rangeWords(days)}`}
            items={causeItems(c)}
          />
        )}
      </Load>
    </Pane>
  );
}

/** The end of the page, folded to one line: waits by label, tests, guardrails and the other pages. */
function More({ days }: { days: RangeDays }) {
  const r = useWaits(days, 'label');
  const rows = r.result.state === 'ready' ? slowestSystems(r.result.data.rows) : [];
  return (
    <Pane
      title={W.more}
      fold={{
        summary: `Tests, guardrails, waits by ${rows.length} label sets, run failures, queue`,
      }}
    >
      <Load result={r.result} what="the waits by label" reload={r.reload}>
        {() => (
          <Table<WaitRow>
            caption="Waits by runner label"
            columns={labelColumns}
            rows={rows}
            rowKey={(x) => x.key}
            oneLine
          />
        )}
      </Load>
      <TestsPane />
      <GuardrailsPane />
      <FactGrid
        dense
        items={[
          {
            name: 'Run failures',
            value: <TextLink to={FAILURES_PATH}>Which workflows fail most</TextLink>,
          },
          {
            name: 'Queue',
            value: (
              <TextLink to={MACHINES_PATH}>
                Load and slots, on Setup &gt; Machines
              </TextLink>
            ),
          },
        ]}
      />
    </Pane>
  );
}

function Suggestions({
  open,
  onChanged,
}: {
  open: readonly Finding[];
  onChanged: () => void;
}) {
  return (
    <Pane
      title={W.suggestions}
      count={open.length}
      tone={open.length ? 'needs' : undefined}
      actions={<LinkButton to={SUGGESTIONS_PATH}>All suggestions</LinkButton>}
    >
      {open.length === 0 ? (
        <Status kind="ok" word={W.allGood} />
      ) : (
        <SuggestionTable rows={open.slice(0, 3)} onChanged={onChanged} />
      )}
    </Pane>
  );
}

export function Overview() {
  const { days } = useAnalyticsRange();
  const findings = useFindings(undefined);
  const stats = useJobStats(days);
  const savings = useSavings(days);
  const waiting = useWaitingNow();
  const open =
    findings.result.state === 'ready' ? ranked(findings.result.data.items) : undefined;
  const minutes = open?.reduce((n, f) => n + f.minutes_saved_week, 0);
  const empty =
    stats.result.state === 'ready' && stats.result.data.days.every((d) => d.jobs === 0);
  const saved =
    savings.result.state === 'ready' ? savings.result.data.total.money : undefined;
  const waitingNow = waiting.result.state === 'ready' ? waiting.result.data : undefined;
  const lead = empty
    ? 'No history yet.'
    : open
      ? overviewLead(open.length, minutes ?? 0, saved, days)
      : '';
  const waitLine =
    waitingNow === undefined
      ? ''
      : `${W.waitingNow}: ${plural(waitingNow, 'job', 'jobs')}.`;
  const facts = empty
    ? undefined
    : [
        ...(open ? [fact(open.length, W.changesToMake)] : []),
        ...(waitingNow === undefined ? [] : [fact(waitingNow, W.jobsWaiting, 'warning')]),
      ];
  return (
    <Page>
      <PageHeader
        title={W.title}
        lead={empty ? lead : undefined}
        facts={facts}
        live={{
          at: clockNow(),
          text: `Live. Numbers include every job up to ${days === 1 ? 'now' : 'today'}, and move as jobs finish. ${empty ? '' : `${lead} ${waitLine}`}`.trim(),
        }}
        controls={<AnalyticsFilters label={W.title} />}
      />
      {empty ? (
        <EmptyHistory />
      ) : (
        <>
          <Tiles days={days} minutes={minutes} />
          <Load result={findings.result} what="the suggestions" reload={findings.reload}>
            {() => <Suggestions open={open ?? []} onChanged={findings.reload} />}
          </Load>
          <CardGrid columns={3}>
            <Slower days={days} />
            <WaitingWhy days={days} />
            <RunnerOrCode days={days} />
          </CardGrid>
          <More days={days} />
        </>
      )}
    </Page>
  );
}
