// CRSP735 WP-C2, CRSP772 (D425, prototype `runner12.RunnerPageScreen`): Setup > Runners > one runner. The head (title, live
// line, the facts, what needs the person) stays on every tab; Overview, Setup, Health and Events are tabs picked by `?tab=`
// (Overview is no query); the one ActionBar is at the end. Left, no API data: Last seen, Uptime, CPU/Memory/Disk bars, the
// machine's slots, Image, Image built, Service account, Work folder, Tool cache, Network, Allowed repositories, Restart.
import { ElementProblems, onRunner } from '../../../doctor/ElementProblems';
import {
  DateTime,
  FactGrid,
  PageHeader,
  Message,
  Pane,
  SettingRow,
  SettingRows,
  Stack,
  Status,
  Table,
  Tabs,
  TextLink,
  formatTime,
  useNow,
  type Column,
} from '@crsp/ui';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { Load } from '../../../common';
import { KIND_NAMES, OS_WORD, typeText } from '../../../runners/kinds';
import { RunnerDetail, keepsText, uncleanText } from '../../../runners/RunnerPage';
import { isolationText, runnerStatus } from '../../../runners/Runners';
import { JobDetail, jobColumns } from '../../common/JobRows';
import { dur } from '../../common/format';
import { JobLink, MachineLink, RunLink } from '../../common/links';
import { useFinishedJobs, useLiveJobs } from '../../common/model/hooks';
import { useRecommendations } from '../../common/model/seams';
import { usePageCrumbs } from '../../../../shell/pageCrumbs';
import { MACHINES_PATH, RUNNERS_PATH, runPath } from '../../common/paths';
import { Recommendations } from '../../common/runnerParts';
import { RunnerActionBar } from './RunnerActionBar';
import { RUNNER_WORDS as W } from './words';

type Runner = Schemas['Runner'];
type FactItem = { name: string; value: ReactNode };
type AuditEvent = Schemas['AuditEvent'];
type JobStatsSet = Schemas['JobStatsSet'];

const TABS = [
  { id: 'overview', label: W.tabOverview },
  { id: 'setup', label: W.tabSetup },
  { id: 'health', label: W.tabHealth },
  { id: 'events', label: W.tabEvents },
] as const;
type TabId = (typeof TABS)[number]['id'];

const SYSTEM = (r: Runner) => `${OS_WORD[r.os]} ${r.arch}`;

/** The jobs of this runner over the last 7 days (`getRunnerJobStats`); a controller that cannot say shows "no data". */
function useJobStats(id: string): JobStatsSet | undefined {
  const client = useClient();
  const { result } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/runners/{runnerId}/job-stats', {
          params: { path: { runnerId: id }, query: { window: '7d' } },
        }),
      ).then((d) => d.stats),
    [id],
  );
  return result.state === 'ready' ? result.data : undefined;
}

function NowPane({ r }: { r: Runner }) {
  const live = useLiveJobs({ runner: r.name });
  const stats = useJobStats(r.id);
  const item =
    live.state === 'ready'
      ? live.data.rows.find((j) => j.state === 'running')
      : undefined;
  const step = item?.view.steps.find((s) => s.state === 'running');
  const facts: FactItem[] = [
    {
      name: 'Job',
      value: item ? (
        <JobLink job={{ id: item.id, runId: item.run.id, name: item.job.name }} />
      ) : (
        W.nothing
      ),
    },
    {
      name: 'Run',
      value: item ? <RunLink run={item.run} job={item.id} /> : W.none,
    },
    { name: 'Step', value: step ? step.name : W.none },
    { name: 'Elapsed', value: item ? dur(item.ran) : W.none },
    {
      name: 'Log',
      value: item ? (
        <TextLink to={runPath(item.run.id, item.id)}>{W.openLog}</TextLink>
      ) : (
        W.none
      ),
    },
    { name: W.jobsWindow, value: stats ? String(stats.counts.total) : W.noData },
    {
      name: W.successRate,
      value: !stats
        ? W.noData
        : stats.counts.total > 0
          ? `${Math.round((stats.rates?.succeeded ?? 0) * 100)}%`
          : W.noFinished,
    },
    {
      name: W.avgDuration,
      value: stats?.avg_run_seconds !== undefined ? dur(stats.avg_run_seconds) : W.noData,
    },
    {
      name: W.avgQueueWait,
      value:
        stats?.avg_queue_wait_seconds !== undefined
          ? dur(stats.avg_queue_wait_seconds)
          : W.noData,
    },
    {
      name: 'Machine',
      value: <MachineLink id={r.machine_id} name={r.machine_name} />,
    },
  ];
  return (
    <Pane title="Now">
      <FactGrid dense items={facts} />
    </Pane>
  );
}

function LastJobs({ r }: { r: Runner }) {
  const done = useFinishedJobs({ runner: r.name }, 10);
  return (
    <Load result={done} what="the jobs of this runner" reload={() => undefined}>
      {(page) => {
        const rows = page.rows.slice(0, 10);
        return (
          <Pane title="Last 10 jobs" count={rows.length}>
            {rows.length === 0 ? (
              <Message tone="note">{W.noJobs}</Message>
            ) : (
              <Table
                caption={W.jobsCaption}
                columns={jobColumns(true)}
                rows={rows}
                rowKey={(j) => j.job.id}
                rowLabel={(j) => j.job.name}
                fold="lines"
                detail={{
                  label: 'Timeline',
                  rowOpen: true,
                  render: (j) => <JobDetail item={j} />,
                }}
              />
            )}
          </Pane>
        );
      }}
    </Load>
  );
}

export function RunnerPage() {
  return (
    <RunnerDetail
      compose={({
        r,
        problems,
        keepControl,
        keeps,
        saveKeeps,
        gate,
        dependencies,
        admin,
        why,
        reload,
      }) => (
        <RunnerBodyView
          r={r}
          problems={problems}
          keepControl={keepControl}
          keeps={keeps}
          saveKeeps={saveKeeps}
          gate={gate}
          dependencies={dependencies}
          admin={admin}
          why={why}
          reload={reload}
        />
      )}
    />
  );
}

interface Check {
  name: string;
  ok: boolean;
  note: string;
}

/** The checks of a runner, each read from what the controller knows of it (no probe of its own). */
export function checksOf(r: Runner): Check[] {
  const offline = r.state === 'offline' || r.state === 'unknown';
  const registered =
    r.github_runner_id !== undefined && !r.can_reregister && r.state !== 'not_registered';
  const serviceDown =
    r.can_start === true || r.state === 'failed' || r.state === 'stopped';
  const dirty = Boolean(r.unclean_reason) || r.cleanup_pending === true;
  return [
    {
      name: W.checkOnline,
      ok: !offline && r.state !== 'not_registered',
      note:
        offline || r.state === 'not_registered'
          ? (r.reason ?? 'GitHub does not show the runner online.')
          : 'GitHub shows the runner online.',
    },
    {
      name: W.checkRegistered,
      ok: registered,
      note: registered
        ? `GitHub runner id ${r.github_runner_id}${
            r.registrations !== undefined ? `, ${r.registrations} registrations` : ''
          }.`
        : (r.reason ?? 'The runner has no registration at GitHub.'),
    },
    {
      name: W.checkService,
      ok: !serviceDown,
      note: serviceDown
        ? (r.failed_reason ?? r.reason ?? 'The service of this runner is stopped.')
        : 'The service of this runner runs.',
    },
    {
      name: W.checkWorkspace,
      ok: !dirty,
      note: r.unclean_reason
        ? uncleanText(r.unclean_reason)
        : r.cleanup_pending
          ? 'Cleaning up now.'
          : 'The last job left nothing behind.',
    },
  ];
}

function ChecksTable({ r }: { r: Runner }) {
  const columns: Column<Check>[] = [
    { id: 'n', header: 'Test', cell: (c) => c.name },
    {
      id: 's',
      header: 'Result',
      cell: (c) => (
        <Status kind={c.ok ? 'ok' : 'failed'} word={c.ok ? W.passes : W.fails} />
      ),
    },
    { id: 'c', header: 'Detail', grow: 3, wrap: true, cell: (c) => c.note },
  ];
  return (
    <Table
      caption={W.checksCaption}
      columns={columns}
      rows={checksOf(r)}
      rowKey={(c) => c.name}
    />
  );
}

function EventsTable({ r }: { r: Runner }) {
  const client = useClient();
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/audit', {
          params: {
            query: { target_type: 'runner', target_id: r.id, kind: 'all', limit: 100 },
          },
        }),
      ),
    [r.id],
  );
  const columns: Column<AuditEvent>[] = [
    { id: 'at', header: 'When', cell: (e) => <DateTime value={e.at} /> },
    { id: 'what', header: 'What', grow: 3, wrap: true, cell: (e) => e.sentence },
    {
      id: 'kind',
      header: 'Kind',
      cell: (e) =>
        e.result === 'refused' ? (
          <Status kind="failed" word="refused" />
        ) : (
          <Status kind="ok" word={e.kind === 'machine' ? 'reported' : 'done'} />
        ),
    },
  ];
  return (
    <Load result={result} what="the events of this runner" reload={reload}>
      {(page) => {
        const rows = [...page.items].sort((a, b) => b.at.localeCompare(a.at));
        return rows.length === 0 ? (
          <Message tone="note">{W.noEvents}</Message>
        ) : (
          <Table
            caption={W.eventsCaption}
            columns={columns}
            rows={rows}
            rowKey={(e) => String(e.id)}
          />
        );
      }}
    </Load>
  );
}

function registrationText(r: Runner): string {
  const scope =
    r.scope.kind === 'pool'
      ? 'Pool runner'
      : r.scope.kind === 'organization'
        ? 'Organization scope'
        : 'Repository scope';
  return r.registrations !== undefined
    ? `${scope}, ${r.registrations} registrations`
    : scope;
}

function RunnerBodyView({
  r,
  problems,
  keepControl,
  keeps,
  saveKeeps,
  gate,
  dependencies,
  admin,
  why,
  reload,
}: {
  r: Runner;
  problems: ReactNode;
  keepControl: ReactNode;
  keeps: boolean;
  saveKeeps: (next: boolean) => void;
  gate: ReactNode;
  dependencies: ReactNode;
  admin: boolean;
  why: string | undefined;
  reload: () => void;
}) {
  usePageCrumbs([
    { label: 'Pool', to: '/repositories' },
    { label: 'Runners', to: RUNNERS_PATH },
    { label: r.name },
  ]);
  const [query, setQuery] = useSearchParams();
  const now = useNow();
  const at = formatTime(now);
  const tab: TabId = TABS.find((t) => t.id === query.get('tab'))?.id ?? 'overview';
  const recommendations = useRecommendations({ runner: r.id });
  const s = runnerStatus(r);
  const persistent = r.kind === 'persistent';
  const facts: FactItem[] = [
    { name: 'System', value: SYSTEM(r) },
    {
      name: 'Type',
      value: [typeText(r), keepsText(r)].filter(Boolean).join('. '),
    },
    ...(r.size_class ? [{ name: 'Size', value: r.size_class }] : []),
    { name: 'State', value: <Status kind={s.kind} word={s.word} /> },
    {
      name: 'Current job',
      value: r.current_job ? (
        <JobLink
          job={{
            id: r.current_job.id,
            runId: r.current_job.run_id,
            name: r.current_job.job_name,
          }}
        />
      ) : (
        W.nothing
      ),
    },
  ];
  const setup: FactItem[] = [
    { name: 'Labels (runs-on)', value: r.labels.join(', ') },
    { name: 'Isolation', value: isolationText(r) },
    { name: 'Backend', value: r.backend },
    {
      name: 'Machine',
      value: (
        <TextLink to={`${MACHINES_PATH}/${r.machine_id}`}>{r.machine_name}</TextLink>
      ),
    },
    ...(r.runner_version ? [{ name: 'Runner version', value: r.runner_version }] : []),
    { name: 'Registration', value: registrationText(r) },
    ...(r.created_at
      ? [{ name: 'Registered', value: <DateTime value={r.created_at} /> }]
      : []),
    ...(r.github_runner_id !== undefined
      ? [{ name: 'GitHub runner id', value: String(r.github_runner_id) }]
      : []),
  ];
  return (
    <>
      <PageHeader
        title={r.name}
        lead={`${SYSTEM(r)}, ${KIND_NAMES[r.kind]}.`}
        live={{ at, text: W.liveLine(at) }}
      />
      <FactGrid dense items={facts} />
      <ElementProblems match={onRunner(r.name)} />
      {problems}
      <Tabs
        label={W.pageTabs}
        tabs={TABS}
        current={tab}
        onChange={(id) =>
          setQuery(id === 'overview' ? {} : { tab: id }, { replace: true })
        }
      />
      {tab === 'overview' ? (
        <>
          <NowPane r={r} />
          <LastJobs r={r} />
        </>
      ) : null}
      {tab === 'setup' ? (
        <Stack>
          <Pane title="Setup">
            <FactGrid dense items={setup} />
            {persistent ? (
              <SettingRows>
                <SettingRow
                  name={W.keepName}
                  scope={W.keepScope}
                  defaultText={W.keepDefault}
                  same={keeps}
                  onUseDefault={() => saveKeeps(true)}
                  control={keepControl}
                />
              </SettingRows>
            ) : null}
          </Pane>
          {gate}
          {dependencies}
        </Stack>
      ) : null}
      {tab === 'health' ? (
        <>
          <ChecksTable r={r} />
          {recommendations && recommendations.length > 0 ? (
            <Pane title="Recommendations" count={recommendations.length}>
              <Recommendations items={recommendations} />
            </Pane>
          ) : null}
        </>
      ) : null}
      {tab === 'events' ? <EventsTable r={r} /> : null}
      <RunnerActionBar r={r} admin={admin} why={why} onChanged={reload} />
    </>
  );
}
