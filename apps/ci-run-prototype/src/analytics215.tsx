// LOOK215 (D328): Analytics in the shared parts. The landing page leads with the few numbers and the suggestions that
// save time or money, each with its one action; healthy things fold to one line. The sub-pages (Suggestions, Savings,
// Compare, Charts, Run elsewhere) are the lists of the Pool pages: the shared FilterBar (the range is its first
// filter, one store value for every page), StatGrid, Table with row detail and FactGrid. Charts use the shared
// TrendChart, Heatmap, BarList and TrendBars. No load bars here (D327: Setup > Machines only). Values follow the
// simulated clock; nothing has a refresh button. Demo: `?show=viewer`, `?show=analytics-empty` (a new pool).
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BarList,
  CardGrid,
  CodeBlock,
  ExportButton,
  FactGrid,
  FilterBar,
  Heatmap,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  RowPressAction,
  StatGrid,
  StatTile,
  Status,
  Steps,
  Table,
  Tabs,
  TextLink,
  TrendBars,
  TrendChart,
  useQueryFilters,
  type BarItem,
  type Column,
  type FilterDef,
  type Series,
} from '@crsp/ui';
import {
  JOBS,
  clock,
  MACHINES,
  dur,
  jobAt,
  machineLoadAt,
  machineStateAt,
  repoShort,
} from './data';
import { demoOn } from './demo';
import { HISTORY_PATH } from './history6';
import { GuardrailsPane, TestsPane } from './tests6';
import { jobSecs, rand, repoPath, runsOnLine, seedOf } from './pages5';
import { useSim } from './sim';
import {
  RANGES,
  applySuggestion,
  hideSuggestion,
  runFix,
  setRange,
  showSuggestion,
  useStore,
  type RangeId,
  type Store,
} from './store';
import {
  JOB_REPO,
  RATE,
  WHY,
  dayLabels,
  elsewhere,
  failuresFor,
  money,
  rangeInfo,
  repoTrends,
  savings,
  scaled,
  suggestions,
  waitByLabel,
  waitBySystem,
  type Away,
  type LabelWait,
  type RepoTrend,
  type Suggestion,
} from './analyticsdata';
import { CLOUD_PATH, MACHINES_SETUP_PATH } from './places';
import { MACHINES_PATH } from './links';
import { isViewer } from './settings215';
import { ANALYTICS_WORDS as W, SETTINGS_WORDS, TOP_WORDS } from './words';
import { fact } from './parts';

export const ANALYTICS_PATH = '/analytics';
export const SUGGESTIONS_PATH = '/analytics/suggestions';
export const SAVINGS_PATH = '/analytics/savings';
export const COMPARE_PATH = '/analytics/compare';
export const CHARTS_PATH = '/analytics/charts';
export const ELSEWHERE_PATH = '/analytics/elsewhere';
export const FAILURES_PATH = '/analytics/failures';
export const suggestionPath = (id: string) => `${SUGGESTIONS_PATH}/${id}`;

/** A new pool has no history yet (`?show=analytics-empty`). */
const isEmpty = () => demoOn('analytics-empty');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------------------------------------------------------
// The range: the first filter of every Analytics page (one store value)

function rangeFilter(range: RangeId): FilterDef {
  return {
    id: 'range',
    label: W.range,
    value: range,
    options: RANGES.map((r) => ({ value: r.id, label: r.label })),
  };
}

/** The FilterBar of an Analytics page: the range first, then the page's own filters. */
function AnalyticsFilters({
  label,
  filters = [],
  onChange,
  count,
  extra,
}: {
  label: string;
  filters?: readonly FilterDef[];
  onChange?: (id: string, v: string) => void;
  count?: string;
  extra?: ReactNode;
}) {
  const { range } = useStore();
  return (
    <FilterBar
      label={label}
      filters={[rangeFilter(range), ...filters]}
      onChange={(id, v) =>
        id === 'range' ? v && setRange(v as RangeId) : onChange?.(id, v)
      }
      count={count}
      extra={extra}
    />
  );
}

function EmptyHistory() {
  return (
    <Message tone="note">No finished job yet. Analytics fills in as jobs finish.</Message>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Suggestions: one action each

type SuggestionState = 'open' | 'applied' | 'hidden';
const stateOf = (x: Suggestion, s: Store): SuggestionState =>
  s.applied[x.id] ? 'applied' : s.hidden[x.id] ? 'hidden' : 'open';

/** The open suggestions and the minutes a week they could save: the same list and store the Suggestions page uses (D350). */
export function openSuggestions(s: Store): { count: number; minutes: number } {
  const open = isEmpty()
    ? []
    : suggestions(s.range).filter((x) => stateOf(x, s) === 'open');
  const total = open.reduce((n, x) => n + x.minutes, 0);
  // The list's minutes cover the chosen range; Doctor says them per week.
  return {
    count: open.length,
    minutes: Math.round((total * 7) / rangeInfo(s.range).days),
  };
}

/** The one action of a suggestion: Apply (after its review on its page when it changes a file), or the page that does it. */
function SuggestionAction({ x }: { x: Suggestion }) {
  const s = useStore();
  const st = stateOf(x, s);
  if (st === 'hidden')
    return (
      <RowPressAction
        label={W.show}
        name={x.title}
        press={{ onPress: () => showSuggestion(x.id) }}
      />
    );
  if (st === 'applied') return <Status kind="ok" word={W.applied} />;
  if (x.apply)
    return (
      <RowPressAction
        label={x.apply.label}
        name={x.title}
        press={{
          onPress: () => x.apply && applySuggestion(x.id, x.apply.text),
          busy: Boolean(s.busy[x.id]),
          busyLabel: W.applying,
          disabled: isViewer(),
          reason: SETTINGS_WORDS.viewer,
        }}
      />
    );
  if (x.to) return <LinkButton to={x.to.to}>{x.to.label}</LinkButton>;
  return <TextLink to={suggestionPath(x.id)}>{W.details}</TextLink>;
}

function suggestionColumns(words: string): Column<Suggestion>[] {
  return [
    {
      id: 'title',
      header: W.suggestions,
      grow: 3,
      cell: (x) => <TextLink to={suggestionPath(x.id)}>{x.title}</TextLink>,
      title: (x) => x.title,
      line: 1,
    },
    {
      id: 'saves',
      header: W.saves,
      cell: (x) => `${x.minutes} min`,
      sort: (x) => x.minutes,
      title: () => `About, in ${words}`,
      line: 2,
    },
    { id: 'conf', header: W.confidence, cell: (x) => x.confidence, secondary: true },
    { id: 'act', header: W.action, cell: (x) => <SuggestionAction x={x} />, line: 2 },
  ];
}

function suggestionFacts(x: Suggestion) {
  return [
    { name: W.why, value: x.why },
    { name: W.measured, value: x.measured },
    { name: W.now, value: x.now },
    { name: W.after, value: x.after },
    { name: W.firstSeen, value: `${x.firstSeen}, last ${x.lastSeen}` },
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Analytics (landing)

export function AnalyticsScreen() {
  const { t } = useSim();
  const s = useStore();
  const info = rangeInfo(s.range);
  const empty = isEmpty();
  const all = suggestions(s.range);
  const open = empty ? [] : all.filter((x) => stateOf(x, s) === 'open');
  const minutes = open.reduce((n, x) => n + x.minutes, 0);
  const sav = savings(s.range);
  const trends = repoTrends(s.range);
  const moved = trends.filter((r) => Math.abs(r.change) >= 5 || r.flaky > 0);
  const waits = waitBySystem(t, s.range);
  const fails = failuresFor(t, s.range);
  const totalJobs = scaled(260, s.range);
  const failed = fails.total - fails.cancel;
  const pass = Math.round((1 - failed / totalJobs) * 100);
  const online = MACHINES.filter((m) => machineStateAt(m, t) === 'online');
  const slots = online.reduce((n, m) => n + m.runners.length, 0);
  const busy = online.reduce((n, m) => n + machineLoadAt(m, t).busy, 0);
  const waitingNow = JOBS.filter((d) => jobAt(d, t).state === 'waiting').length;
  const waitItems: BarItem[] = waits.map((w) => ({
    key: w.key,
    label: `${w.label} (${w.note})`,
    value: w.p90,
    text: `${W.slowEnd.toLowerCase()} ${dur(w.p90)}`,
    linkName: `Jobs for ${w.label}`,
    to: `${HISTORY_PATH}?q=label:${w.key === 'win' ? 'windows' : w.key === 'arm' ? 'arm64' : w.key}`,
  }));
  const causes: BarItem[] = [
    {
      key: 'code',
      label: 'The code',
      value: fails.code,
      text: `${fails.code} jobs`,
      linkName: 'Failed by code',
      to: `${HISTORY_PATH}?result=failed`,
    },
    {
      key: 'flaky',
      label: 'A flaky test',
      value: fails.flaky,
      text: `${fails.flaky} jobs`,
      linkName: 'Flaky',
      to: FAILURES_PATH,
    },
    {
      key: 'runner',
      label: 'The runner or machine',
      value: fails.runner,
      text: `${fails.runner} jobs`,
      linkName: 'Failed by the runner',
      to: '/doctor',
    },
    {
      key: 'cancel',
      label: 'Cancelled by a newer push',
      value: fails.cancel,
      text: `${fails.cancel} jobs`,
      linkName: 'Cancelled',
      to: `${HISTORY_PATH}?result=cancelled`,
    },
  ];
  const lead = empty
    ? 'No history yet.'
    : open.length
      ? `${plural(open.length, 'change saves', 'changes save')} about ${minutes} min in ${info.words}. Saved ${money(sav.total)} so far.`
      : `Nothing to change. Saved ${money(sav.total)} in ${info.words}.`;
  const waitLine = `${W.waitingNow}: ${plural(waitingNow, 'job', 'jobs')}.`;
  return (
    <Page>
      <PageHeader
        title={W.title}
        lead={empty ? lead : undefined}
        facts={
          empty
            ? undefined
            : [
                fact(open.length, TOP_WORDS.changesToMake),
                fact(waitingNow, TOP_WORDS.jobsWaiting, 'warning'),
              ]
        }
        live={{
          at: clock(t),
          text: `Live. Numbers include every job up to ${s.range === '24h' ? 'now' : 'today'}, and move as jobs finish. ${empty ? '' : `${lead} ${waitLine}`}`.trim(),
        }}
        controls={<AnalyticsFilters label={W.title} />}
      />
      {empty ? (
        <EmptyHistory />
      ) : (
        <>
          <StatGrid>
            <StatTile
              label={W.couldSave}
              value={String(minutes)}
              unit="min"
              tone={minutes ? 'time' : 'ok'}
              to={SUGGESTIONS_PATH}
            />
            <StatTile
              label={W.saved}
              value={money(sav.total)}
              tone="money"
              to={SAVINGS_PATH}
            />
            <StatTile
              label={W.passRate}
              value={String(pass)}
              unit="%"
              tone={pass >= 90 ? 'ok' : 'warn'}
              to={`${HISTORY_PATH}?result=failed`}
            />
            <StatTile
              label={W.poolBusy}
              value={`${busy} of ${slots}`}
              tone="info"
              to="/runs"
            />
          </StatGrid>
          <Pane
            title={W.suggestions}
            count={open.length}
            tone={open.length ? 'needs' : undefined}
            actions={<LinkButton to={SUGGESTIONS_PATH}>All suggestions</LinkButton>}
          >
            {open.length === 0 ? (
              <Status kind="ok" word={W.allGood} />
            ) : (
              <Table<Suggestion>
                caption={W.suggestions}
                columns={suggestionColumns(info.words)}
                rows={open.slice(0, 3)}
                rowKey={(x) => x.id}
                rowLabel={(x) => x.title}
                fold="lines"
              />
            )}
          </Pane>
          <CardGrid columns={3}>
            <Pane title={W.slower} count={moved.length} to={COMPARE_PATH}>
              {moved.length === 0 ? (
                <Status kind="ok" word="Every repository within 5%" />
              ) : (
                <Table<RepoTrend>
                  caption={W.slower}
                  columns={trendColumns()}
                  rows={moved.slice(0, 4)}
                  rowKey={(r) => r.repo}
                />
              )}
            </Pane>
            <Pane title={W.waitingWhy} count={waits.length}>
              <BarList
                label={`${W.slowEnd} of the wait by system, ${info.words}`}
                items={waitItems}
              />
            </Pane>
            <Pane title={W.runnerOrCode} count={fails.total}>
              <BarList label={`Failed jobs by cause, ${info.words}`} items={causes} />
            </Pane>
          </CardGrid>
          <AnalyticsMore t={t} range={s.range} />
        </>
      )}
    </Page>
  );
}

function trendColumns(): Column<RepoTrend>[] {
  return [
    {
      id: 'repo',
      header: W.repo,
      cell: (r) => (
        <Link className="ds-link" to={repoPath(r.repo)}>
          {repoShort(r.repo)}
        </Link>
      ),
      grow: 2,
    },
    {
      id: 'change',
      header: W.change,
      cell: (r) => (
        <Status
          kind={r.change > 8 ? 'waiting' : 'ok'}
          word={
            r.change > 0
              ? `${r.change}% slower`
              : r.change < 0
                ? `${-r.change}% faster`
                : 'same'
          }
        />
      ),
      sort: (r) => r.change,
    },
    {
      id: 'median',
      header: W.median,
      cell: (r) => dur(r.now),
      sort: (r) => r.now,
      secondary: true,
    },
  ];
}

const labelColumns: Column<LabelWait>[] = [
  {
    id: 'labels',
    header: W.labelsAskedFor,
    grow: 2,
    cell: (r) => <code>{r.labels}</code>,
  },
  { id: 'jobs', header: W.jobs, cell: (r) => String(r.jobs), sort: (r) => r.jobs },
  { id: 'median', header: W.median, cell: (r) => dur(r.median), sort: (r) => r.median },
  { id: 'slow', header: W.slowEnd, cell: (r) => dur(r.slow), sort: (r) => r.slow },
];

/** The end of the page, folded to one line: tests, guardrails, waits by label and the other pages. */
function AnalyticsMore({ t, range }: { t: number; range: RangeId }) {
  const labels = waitByLabel(t, range);
  return (
    <Pane
      title={W.more}
      fold={{
        summary: `Tests, guardrails, waits by ${labels.length} label sets, run failures, queue`,
      }}
    >
      <Table<LabelWait>
        caption="Waits by runner label"
        columns={labelColumns}
        rows={labels}
        rowKey={(r) => r.labels}
        oneLine
      />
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

// ---------------------------------------------------------------------------------------------------------------
// Suggestions (list) and one suggestion

export function SuggestionsScreen() {
  const s = useStore();
  const info = rangeInfo(s.range);
  const [fv, setFv] = useQueryFilters(['status']);
  const status = (fv.status ?? 'open') as SuggestionState | 'all';
  const all = isEmpty() ? [] : suggestions(s.range);
  const count = (st: SuggestionState) => all.filter((x) => stateOf(x, s) === st).length;
  const rows = all.filter((x) => status === 'all' || stateOf(x, s) === status);
  return (
    <Page>
      <PageHeader
        title={W.suggestions}
        lead={`Ranked by minutes saved in ${info.words}. Nothing changes until you press its action.`}
      />
      <AnalyticsFilters
        label={W.suggestions}
        filters={[
          {
            id: 'status',
            label: W.status,
            kind: 'chips',
            value: status === 'open' && !fv.status ? 'open' : status,
            options: [
              { value: 'all', label: 'All', count: all.length },
              { value: 'open', label: W.open, count: count('open') },
              { value: 'applied', label: W.applied, count: count('applied') },
              { value: 'hidden', label: W.hidden, count: count('hidden') },
            ],
          },
        ]}
        onChange={setFv}
        count={plural(rows.length, 'suggestion', 'suggestions')}
      />
      {isEmpty() ? <EmptyHistory /> : null}
      <Pane title={W.suggestions} count={rows.length}>
        {rows.length === 0 ? (
          <Message tone="note">{W.noSuggestion}</Message>
        ) : (
          <Table<Suggestion>
            caption={W.suggestions}
            columns={suggestionColumns(info.words)}
            rows={rows}
            rowKey={(x) => x.id}
            rowLabel={(x) => x.title}
            fold="lines"
            detail={{
              label: W.details,
              render: (x) => <FactGrid dense items={suggestionFacts(x)} />,
            }}
          />
        )}
      </Pane>
    </Page>
  );
}

export function SuggestionScreen() {
  const { id } = useParams();
  const s = useStore();
  const info = rangeInfo(s.range);
  const x = suggestions(s.range).find((v) => v.id === id);
  if (!x)
    return (
      <Page>
        <PageHeader title="No such suggestion" lead="It was applied or removed." />
      </Page>
    );
  const st = stateOf(x, s);
  return (
    <Page>
      <PageHeader
        title={x.title}
        lead={`Saves about ${x.minutes} min in ${info.words}. Confidence ${x.confidence}.`}
      />
      {st === 'applied' ? (
        <Message tone="done">Applied. crsp checks the saving on the next runs.</Message>
      ) : null}
      {st === 'hidden' ? (
        <Message tone="note">Hidden for 7 days. It comes back if it still holds.</Message>
      ) : null}
      <Pane
        title={W.measured}
        tone={st === 'open' ? 'needs' : undefined}
        actions={
          <>
            <SuggestionAction x={x} />
            {st === 'open' ? (
              <RowPressAction
                label={W.hide}
                name={x.title}
                press={{
                  onPress: () => hideSuggestion(x.id, x.title),
                  disabled: isViewer(),
                  reason: SETTINGS_WORDS.viewer,
                }}
              />
            ) : null}
          </>
        }
      >
        <FactGrid dense items={suggestionFacts(x)} />
        {x.code ? <CodeBlock label={`Change for ${x.title}`} text={x.code} /> : null}
      </Pane>
      <Pane title={W.steps} count={x.steps.length} fold={{ summary: x.steps[0] ?? '' }}>
        <Steps label={`Steps for ${x.title}`} steps={x.steps} />
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Savings

export function SavingsScreen() {
  const { range } = useStore();
  const info = rangeInfo(range);
  const sav = savings(range);
  const [fv, setFv] = useQueryFilters(['view']);
  const view = fv.view === 'machine' ? 'machine' : 'repo';
  type M = (typeof sav.byMachine)[number];
  type R = (typeof sav.byRepo)[number];
  const mc: Column<M>[] = [
    {
      id: 'm',
      header: W.machine,
      cell: (r) => <TextLink to={`${MACHINES_SETUP_PATH}/${r.id}`}>{r.name}</TextLink>,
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
      cell: (r) => String(r.minutes),
      sort: (r) => r.minutes,
      line: 2,
    },
    {
      id: 's',
      header: W.saved,
      cell: (r) => money(r.saved),
      sort: (r) => r.saved,
      line: 1,
    },
  ];
  const rc: Column<R>[] = [
    {
      id: 'r',
      header: W.repo,
      cell: (r) => (
        <Link className="ds-link" to={repoPath(r.repo)}>
          {repoShort(r.repo)}
        </Link>
      ),
      grow: 2,
      line: 1,
    },
    {
      id: 'min',
      header: W.minutes,
      cell: (r) => String(r.minutes),
      sort: (r) => r.minutes,
      line: 2,
    },
    {
      id: 's',
      header: W.saved,
      cell: (r) => money(r.saved),
      sort: (r) => r.saved,
      line: 1,
    },
  ];
  return (
    <Page>
      <PageHeader
        title={W.savings}
        lead={`Against GitHub-hosted runners, ${info.words}.`}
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
      {isEmpty() ? (
        <EmptyHistory />
      ) : (
        <>
          <StatGrid>
            <StatTile label={W.saved} value={money(sav.total)} tone="money" />
            <StatTile
              label={W.minutes}
              value={String(sav.totalMin)}
              unit="min"
              tone="time"
            />
            <StatTile
              label={W.jobs}
              value={String(sav.byMachine.reduce((n, m) => n + m.jobs, 0))}
              tone="info"
            />
          </StatGrid>
          <Pane
            title={view === 'repo' ? W.byRepo : W.byMachine}
            count={view === 'repo' ? sav.byRepo.length : sav.byMachine.length}
            footer={W.rates}
          >
            {view === 'repo' ? (
              <Table<R>
                caption={W.byRepo}
                columns={rc}
                rows={sav.byRepo}
                rowKey={(r) => r.repo}
                fold="lines"
              />
            ) : (
              <Table<M>
                caption={W.byMachine}
                columns={mc}
                rows={sav.byMachine}
                rowKey={(r) => r.id}
                fold="lines"
              />
            )}
          </Pane>
        </>
      )}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Compare

export function CompareScreen() {
  const { range } = useStore();
  const info = rangeInfo(range);
  const trends = repoTrends(range);
  const [fv, setFv] = useQueryFilters(['repo']);
  const repo = trends.some((x) => x.repo === fv.repo)
    ? (fv.repo as string)
    : (trends[0] as RepoTrend).repo;
  const tr = trends.find((x) => x.repo === repo) as RepoTrend;
  const names = [
    ...new Set(
      JOBS.filter((j) => !j.skipped && JOB_REPO.get(j.id) === repo).map((j) => j.name),
    ),
  ].slice(0, 6);
  const rows = names.map((name, i) => {
    const d = JOBS.find((j) => j.name === name && JOB_REPO.get(j.id) === repo);
    const secs = d ? jobSecs(d) : 60;
    const os =
      d?.machine === 'macmini' ? 'macos' : d?.machine === 'winbuild' ? 'win' : 'linux';
    const hosted = Math.round(
      secs * (os === 'macos' ? 1.1 : os === 'win' ? 1.7 : 1.5) + 8,
    );
    const runs = Math.max(1, Math.round(tr.runs * (1 - i * 0.1)));
    return {
      name,
      crsp: secs,
      hosted,
      runs,
      cost: (hosted / 60) * runs * (RATE[os] as number),
    };
  });
  type Row = (typeof rows)[number];
  const cols: Column<Row>[] = [
    { id: 'job', header: W.job, cell: (r) => r.name, grow: 2, line: 1 },
    {
      id: 'crsp',
      header: W.onCrsp,
      cell: (r) => dur(r.crsp),
      sort: (r) => r.crsp,
      line: 2,
    },
    {
      id: 'gh',
      header: W.onGitHub,
      cell: (r) => dur(r.hosted),
      sort: (r) => r.hosted,
      line: 2,
    },
    {
      id: 'runs',
      header: W.runs,
      cell: (r) => String(r.runs),
      sort: (r) => r.runs,
      secondary: true,
    },
    {
      id: 'cost',
      header: W.wouldCost,
      cell: (r) => money(r.cost),
      sort: (r) => r.cost,
      line: 1,
    },
  ];
  return (
    <Page>
      <PageHeader
        title={W.compare}
        lead={`${repoShort(repo)} on crsp and on GitHub-hosted runners, ${info.words}.`}
      />
      <AnalyticsFilters
        label={W.compare}
        filters={[
          {
            id: 'repo',
            label: W.repo,
            value: repo,
            options: trends.map((x) => ({ value: x.repo, label: repoShort(x.repo) })),
          },
        ]}
        onChange={setFv}
      />
      <FactGrid
        dense
        items={[
          { name: `${W.median} ${W.onCrsp}`, value: dur(tr.now) },
          {
            name: `${W.median} ${W.onGitHub}`,
            value: `about ${dur(Math.round(tr.now * 1.5))}`,
          },
          {
            name: `${W.slowEnd} wait`,
            value: `crsp ${dur(18)}, GitHub-hosted ${dur(6)}`,
          },
          {
            name: W.trend,
            value: <TrendBars label={`${repoShort(repo)} run time`} values={tr.series} />,
          },
        ]}
      />
      <Pane title={W.jobs} count={rows.length}>
        <Table<Row>
          caption={`Jobs of ${repoShort(repo)}`}
          columns={cols}
          rows={rows}
          rowKey={(r) => r.name}
          fold="lines"
        />
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Charts

function chartData(range: RangeId) {
  const info = rangeInfo(range);
  const n = range === '24h' ? 24 : info.days;
  const labels = dayLabels(range);
  const r = rand(seedOf('charts' + range));
  const jobs = labels.map((x, i) => ({
    x,
    y: Math.round(
      (range === '24h' ? 4 : 60) * (0.6 + r() * 0.8) * (1 + Math.sin(i / 2) * 0.2),
    ),
  }));
  const wait = labels.map((x) => ({ x, y: Math.round(10 + r() * 50) }));
  const cpu = labels.map((x, i) => ({
    x,
    y: Math.round(34 + Math.sin(i / 1.7) * 12 + r() * 8),
  }));
  const mem = labels.map((x, i) => ({
    x,
    y: Math.round(52 + Math.cos(i / 2.3) * 9 + r() * 6),
  }));
  const predicted = labels.map((x, i) => ({
    x,
    y: Math.round((jobs[i]?.y ?? 0) * (0.78 + ((i * 7) % 11) / 25)),
  }));
  const inside = jobs.filter(
    (a, i) => Math.abs(a.y - (predicted[i]?.y ?? 0)) <= a.y * 0.2,
  ).length;
  const last = jobs[jobs.length - 1]?.y ?? 40;
  const ahead = range === '24h' ? 6 : 7;
  const forecast = Array.from({ length: ahead }, (_, i) => ({
    x:
      range === '24h'
        ? `${String((9 + n + i) % 24).padStart(2, '0')}:00`
        : new Date(2026, 11, 5 + i).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
          }),
    y: last,
  }));
  const runTime = labels.map((x, i) => ({
    x,
    y: Math.round(420 + Math.sin(i / 2.2) * 60 + r() * 40 + i * 2),
  }));
  const hours = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, di) => ({
    label: d,
    values: Array.from({ length: 24 }, (_, h) =>
      Math.round(
        Math.max(
          0,
          (di < 5 ? 1 : 0.35) * 10 * Math.exp(-((h - 14) ** 2) / 40) * (0.7 + r() * 0.6),
        ),
      ),
    ),
  }));
  const csv = () =>
    new Blob(
      [
        [
          'date,jobs,forecast,wait slow end s,cpu pct,memory pct,median run s',
          ...labels.map(
            (x, i) =>
              `${x},${jobs[i]?.y},${predicted[i]?.y},${wait[i]?.y},${cpu[i]?.y},${mem[i]?.y},${runTime[i]?.y}`,
          ),
        ].join('\n'),
      ],
      { type: 'text/csv' },
    );
  return {
    jobs,
    wait,
    cpu,
    mem,
    predicted,
    hit: Math.round((inside / Math.max(1, jobs.length)) * 100),
    forecast,
    runTime,
    hours,
    csv,
    per: range === '24h' ? 'hour' : 'day',
    ahead,
  };
}

export function ChartsScreen() {
  const { range } = useStore();
  const info = rangeInfo(range);
  const c = chartData(range);
  const per = c.per;
  const charts: {
    title: string;
    unit: 'count' | 'seconds' | 'percent';
    series: Series[];
  }[] = [
    {
      title: `Jobs per ${per}`,
      unit: 'count',
      series: [
        { id: 'actual', label: 'Jobs', kind: 'column', points: c.jobs },
        { id: 'forecast', label: 'Forecast', points: c.predicted },
      ],
    },
    {
      title: `Wait per ${per}, slow end`,
      unit: 'seconds',
      series: [{ id: 'wait', label: W.slowEnd, points: c.wait }],
    },
    {
      title: `Run time per ${per}`,
      unit: 'seconds',
      series: [{ id: 'run', label: 'Median run time', points: c.runTime }],
    },
    {
      title: 'CPU and memory, pool average',
      unit: 'percent',
      series: [
        { id: 'cpu', label: 'CPU', points: c.cpu },
        { id: 'mem', label: 'Memory', points: c.mem },
      ],
    },
    {
      title: `Forecast, next ${c.ahead} ${per}s`,
      unit: 'count',
      series: [{ id: 'f', label: 'Jobs, forecast', points: c.forecast }],
    },
  ];
  return (
    <Page>
      <PageHeader
        title={W.charts}
        lead={`Per ${per}, ${info.words}. Forecast hit ${c.hit}% (aim 80%).`}
      />
      <AnalyticsFilters
        label={W.charts}
        extra={
          <ExportButton
            what="daily summaries"
            label={W.exportCsv}
            run={() => Promise.resolve({ blob: c.csv() })}
          />
        }
      />
      {isEmpty() ? <EmptyHistory /> : null}
      <CardGrid columns={2}>
        {charts.map((ch) => (
          <Pane key={ch.title} title={ch.title}>
            <TrendChart
              label={ch.title}
              series={isEmpty() ? [] : ch.series}
              unit={ch.unit}
              emptyText={W.noLive}
            />
          </Pane>
        ))}
        <Pane title="Busiest hours">
          <Heatmap label="Jobs by weekday and hour" rows={c.hours} unit="count" />
        </Pane>
      </CardGrid>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Run elsewhere: jobs other runners took, with cost and the action that moves them

const REASON_WORD: Record<Away['why'], string> = {
  labels: 'no crsp label',
  cloud: 'Cloud overflow',
  new: 'not on the pool',
};

function ElsewhereAction({ x }: { x: Away }) {
  const s = useStore();
  const id = `move-${x.id}`;
  if (s.fixed[id]) return <Status kind="ok" word={W.moved} />;
  if (x.why === 'cloud') return <LinkButton to={CLOUD_PATH}>{W.keepOnPool}</LinkButton>;
  return (
    <RowPressAction
      label={W.moveToPool}
      name={`${x.job} of ${repoShort(x.repo)}`}
      press={{
        onPress: () =>
          runFix(id, 1800, {
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc moved ${x.job} of ${repoShort(x.repo)} to the pool (pull request opened).`,
            code: `elsewhere.move repo=${x.repo} job=${x.job} actor=luis-mc`,
          }),
        busy: Boolean(s.busy[id]),
        busyLabel: W.moving,
        disabled: isViewer(),
        reason: SETTINGS_WORDS.viewer,
      }}
    />
  );
}

export function ElsewhereScreen() {
  const s = useStore();
  const info = rangeInfo(s.range);
  const [fv, setFv] = useQueryFilters(['why']);
  const why = fv.why ?? '';
  const all = isEmpty() ? [] : elsewhere(s.range);
  const left = all.filter((x) => !s.fixed[`move-${x.id}`]);
  const rows = all.filter((x) => !why || x.why === why);
  const cost = left.reduce((n, x) => n + x.cost, 0);
  const cols: Column<Away>[] = [
    {
      id: 'job',
      header: W.job,
      grow: 2,
      cell: (x) => (
        <>
          {x.job} <span>of</span>{' '}
          <Link className="ds-link" to={repoPath(x.repo)}>
            {repoShort(x.repo)}
          </Link>
        </>
      ),
      line: 1,
    },
    { id: 'where', header: W.ranOn, cell: (x) => x.where, secondary: true },
    {
      id: 'reason',
      header: W.reason,
      cell: (x) => REASON_WORD[x.why],
      line: 2,
    },
    {
      id: 'cost',
      header: W.cost,
      cell: (x) => money(x.cost),
      sort: (x) => x.cost,
      line: 2,
    },
    { id: 'act', header: W.action, cell: (x) => <ElsewhereAction x={x} />, line: 1 },
  ];
  return (
    <Page>
      <PageHeader
        title={W.elsewhere}
        lead={
          left.length
            ? `${plural(left.length, 'job', 'jobs')} ran off the pool in ${info.words}, ${money(cost)}.`
            : W.noElsewhere
        }
      />
      <AnalyticsFilters
        label={W.elsewhere}
        filters={[
          {
            id: 'why',
            label: W.reason,
            kind: 'chips',
            allLabel: 'All',
            value: why,
            options: (['labels', 'cloud', 'new'] as const).map((k) => ({
              value: k,
              label: REASON_WORD[k],
              count: all.filter((x) => x.why === k).length,
            })),
          },
        ]}
        onChange={setFv}
        count={plural(rows.length, 'job', 'jobs')}
      />
      <Pane
        title={W.elsewhere}
        count={rows.length}
        tone={left.length ? 'needs' : undefined}
      >
        {rows.length === 0 ? (
          <Status kind="ok" word={W.noElsewhere} />
        ) : (
          <Table<Away>
            caption={W.elsewhere}
            columns={cols}
            rows={rows}
            rowKey={(x) => x.id}
            rowLabel={(x) => x.job}
            fold="lines"
            detail={{
              label: W.details,
              render: (x) => (
                <>
                  <FactGrid
                    dense
                    items={[
                      { name: W.why, value: WHY[x.why] },
                      { name: W.ranOn, value: x.where },
                    ]}
                  />
                  {x.why === 'cloud' ? null : (
                    <CodeBlock
                      label={`runs-on for ${x.job}`}
                      text={runsOnLine(['crsp-pool', 'linux', 'x64'])}
                    />
                  )}
                </>
              ),
            }}
          />
        )}
      </Pane>
    </Page>
  );
}
