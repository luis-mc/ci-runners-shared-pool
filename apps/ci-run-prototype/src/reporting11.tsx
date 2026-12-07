// LOOK198 (D303-D305): the reporting screens. Repositories (first), Runs and Jobs, each with Live and History, filtered
// by machine and runner, and offered as a list, a timeline or the layout's own visual (the same data in each view).
// Shared parts only (CORE-1 to CORE-7); the demo data is in ia11.ts and runlists10.ts.
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  CappedList,
  CardGrid,
  Card,
  Chips,
  CodeBlock,
  DateTime,
  FactGrid,
  ListToolbar,
  Message,
  Page,
  PageHeader,
  Pane,
  STATUS_GLYPH,
  SearchBar,
  Segmented,
  SelectField,
  Spark,
  Status,
  Table,
  Waterfall,
  type Column,
  type StatusKind,
  type WaterfallRow,
} from '@crsp/ui';
import { clock, dur, repoShort, type RunDef, type RunView } from './data';
import {
  ALL_RUNS,
  MACHINE_CHOICES,
  RUNNER_CHOICES,
  historyJobs,
  isLiveJob,
  jobItems,
  lastTen,
  liveRunsOf,
  logTail,
  matchesWhere,
  metricsOf,
  queuedJobsOf,
  runMetrics,
  runningJobsOf,
  stepsOf,
  type JobItem,
} from './ia11';
import { allRepos } from './elements9';
import { Bar } from './bars11';
import { Freshness, StateWord } from './parts';
import { jobPath, machinePath, msAt, runPath } from './pool';
import { KIND, RunTimeline } from './runs10';
import {
  GITHUB_HOSTED,
  PAST,
  RUNNING,
  endTOf,
  jobStateAt,
  machineLabel,
  machinesOf,
  runEndSec,
  runStateAt,
  type RunResult,
  type RunStateAt,
  type TRun,
} from './runlists10';
import { useSim } from './sim';
import { useStore } from './store';
import { VisualBody } from './visual';
import type { LayoutVisual } from './visuals';

export const REPOSITORIES_LIVE = '/repositories';
export const REPOSITORIES_HISTORY = '/repositories/history';
export const JOBS_LIVE = '/jobs';
export const JOBS_HISTORY = '/jobs/history';
export const RUNS_LIVE = '/runs';
export const RUNS_HISTORY = '/runs/history';
export const RUNNERS_PATH = '/pool/runners';
export const runnerPage = (machine: string, runner: string) =>
  `${RUNNERS_PATH}/${machine}/${runner}`;

// ---------------------------------------------------------------------------------------------------------------
// Small shared bits

/** One value of the address (`?machine=`), so a filter survives a reload and a link can set it. */
function useParam(name: string): [string, (v: string) => void] {
  const [p, setP] = useSearchParams();
  return [
    p.get(name) ?? '',
    (v: string) =>
      setP(
        (old) => {
          const n = new URLSearchParams(old);
          if (v) n.set(name, v);
          else n.delete(name);
          return n;
        },
        { replace: true },
      ),
  ];
}

type View = 'list' | 'timeline' | 'visual';

function ViewSwitch({
  view,
  onChange,
  visual,
}: {
  view: View;
  onChange: (v: View) => void;
  visual: LayoutVisual;
}) {
  return (
    <Segmented<View>
      label="View"
      allLabel={null}
      value={view}
      onChange={(v) => onChange(v || 'list')}
      options={[
        { value: 'list', label: 'List' },
        { value: 'timeline', label: 'Timeline' },
        { value: 'visual', label: visual.name },
      ]}
    />
  );
}

/** The machine and runner filters of Runs and Jobs (D304); the runner list follows the machine. */
function WhereFilters({
  machine,
  runner,
  onMachine,
  onRunner,
}: {
  machine: string;
  runner: string;
  onMachine: (v: string) => void;
  onRunner: (v: string) => void;
}) {
  const runners = RUNNER_CHOICES.filter(
    (r) => !machine || r.value.startsWith(`${machine}/`),
  );
  return (
    <>
      <SelectField
        label="Machine"
        value={machine}
        onChange={(v) => {
          onMachine(v);
          if (runner && v && !runner.startsWith(`${v}/`)) onRunner('');
        }}
        choices={[{ value: '', label: 'Every machine' }, ...MACHINE_CHOICES]}
      />
      <SelectField
        label="Runner"
        value={runner}
        onChange={onRunner}
        choices={[{ value: '', label: 'Every runner' }, ...runners]}
      />
    </>
  );
}

const RESULTS: readonly { value: RunResult; label: string }[] = [
  { value: 'passed', label: 'Passed' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const RUN_REPO_CHOICES = [...new Set(ALL_RUNS.map((r) => r.repo))];

const markKind = (r: RunResult): StatusKind =>
  r === 'passed' ? 'ok' : r === 'failed' ? 'failed' : 'off';

/** The results of the last runs as marks: a glyph and, for a screen reader, the count in words (UX-58). */
function Marks({ results }: { results: readonly RunResult[] }) {
  const passed = results.filter((r) => r === 'passed').length;
  const text = `${passed} of ${results.length} passed, newest first: ${results.join(', ')}`;
  return (
    <span role="img" aria-label={text} title={text}>
      {results.map((r) => STATUS_GLYPH[markKind(r)]).join(' ')}
    </span>
  );
}

const pct = (n: number) => `${n}%`;

function where(job: { machine: string; runner: string }): ReactNode {
  return job.machine === GITHUB_HOSTED ? (
    machineLabel(job.machine)
  ) : (
    <Link className="ds-link" to={machinePath(job.machine)}>
      {machineLabel(job.machine)}
    </Link>
  );
}

function runnerLink(job: { machine: string; runner: string }): ReactNode {
  return job.machine === GITHUB_HOSTED ? (
    job.runner
  ) : (
    <Link className="ds-link" to={runnerPage(job.machine, job.runner)}>
      {job.runner}
    </Link>
  );
}

const runLink = (r: TRun) => `${runPath(r.link)}?run=${r.id}`;
const jobLink = (j: JobItem) => `${jobPath(j.job.link)}?job=${j.job.id}`;

// ---------------------------------------------------------------------------------------------------------------
// Repositories (D303): the first screen

interface RepoRow {
  repo: string;
  name: string;
  active: number;
  queued: number;
  runningJobs: number;
  last: RunResult[];
  state: 'active' | 'queued' | 'idle';
}

function repoRows(repos: readonly string[], t: number): RepoRow[] {
  return repos
    .map((repo): RepoRow => {
      const active = liveRunsOf(repo, t).length;
      const queued = queuedJobsOf(repo, t);
      return {
        repo,
        name: repoShort(repo),
        active,
        queued,
        runningJobs: runningJobsOf(repo, t),
        last: lastTen(repo),
        state: active
          ? queued && !runningJobsOf(repo, t)
            ? 'queued'
            : 'active'
          : 'idle',
      };
    })
    .sort(
      (a, b) =>
        b.active - a.active || b.queued - a.queued || a.name.localeCompare(b.name),
    );
}

const REPO_STATE: Record<RepoRow['state'], { kind: StatusKind; word: string }> = {
  active: { kind: 'running', word: 'running' },
  queued: { kind: 'waiting', word: 'queued' },
  idle: { kind: 'off', word: 'idle' },
};

export function RepositoriesLiveScreen() {
  const { t } = useSim();
  const s = useStore();
  const [q, setQ] = useState('');
  const [f, setF] = useState<'' | RepoRow['state']>('');
  const rows = repoRows(allRepos(s), t);
  const shown = rows.filter(
    (r) => (!f || r.state === f) && r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const active = rows.reduce((n, r) => n + r.active, 0);
  const queued = rows.reduce((n, r) => n + r.queued, 0);
  const columns: Column<RepoRow>[] = [
    {
      id: 'state',
      header: 'Status',
      cell: (r) => <Status {...REPO_STATE[r.state]} />,
      sort: (r) => r.state,
      line: 1,
    },
    {
      id: 'name',
      header: 'Repository',
      grow: 2,
      cell: (r) => (
        <Link className="ds-link" to={`${RUNS_LIVE}?repo=${r.repo}`}>
          {r.name}
        </Link>
      ),
      sort: (r) => r.name,
      title: (r) => r.repo,
      line: 1,
    },
    {
      id: 'active',
      header: 'Active runs',
      cell: (r) => String(r.active),
      sort: (r) => r.active,
      line: 2,
    },
    {
      id: 'queued',
      header: 'Queued jobs',
      cell: (r) => String(r.queued),
      sort: (r) => r.queued,
      line: 2,
    },
    {
      id: 'last',
      header: 'Last 10 runs',
      cell: (r) => <Marks results={r.last} />,
      sort: (r) => r.last.filter((x) => x === 'passed').length,
      line: 2,
    },
    {
      id: 'rate',
      header: 'Passed',
      cell: (r) => (
        <Bar
          label={`Passed of the last ${r.last.length} runs of ${r.name}`}
          value={Math.round(
            (r.last.filter((x) => x === 'passed').length / Math.max(1, r.last.length)) *
              100,
          )}
          warnAt={101}
        />
      ),
      secondary: true,
    },
  ];
  return (
    <Page>
      <PageHeader
        title="Repositories"
        lead={`${active} ${active === 1 ? 'run is' : 'runs are'} active across ${rows.filter((r) => r.active).length} of ${rows.length} repositories, ${queued} ${queued === 1 ? 'job waits' : 'jobs wait'} for a runner.`}
      />
      <Freshness at={clock(t)} by="runner" />
      <Pane title="Repositories" count={shown.length}>
        <ListToolbar
          label="Repositories"
          search={<SearchBar value={q} onChange={setQ} label="Search repositories" />}
          filters={
            <Chips
              label="Status"
              options={[
                { value: 'active', label: 'Running' },
                { value: 'queued', label: 'Queued' },
                { value: 'idle', label: 'Idle' },
              ]}
              value={f}
              onChange={setF}
              allLabel="All"
            />
          }
          count={`${shown.length} ${shown.length === 1 ? 'repository' : 'repositories'}`}
        />
        <Table
          caption="Repositories with their active and queued runs and their last 10 runs"
          columns={columns}
          rows={shown}
          rowKey={(r) => r.repo}
          rowLabel={(r) => r.name}
          fold="lines"
          detail={{
            label: 'Runs',
            rowOpen: true,
            render: (r) => <RepoRuns repo={r.repo} t={t} />,
          }}
        />
      </Pane>
    </Page>
  );
}

function RepoRuns({ repo, t }: { repo: string; t: number }) {
  const live = liveRunsOf(repo, t);
  if (live.length === 0)
    return <Message tone="note">No run is queued or running in this repository.</Message>;
  return (
    <>
      {live.map((r) => (
        <RunTimeline key={r.id} run={r} t={t} />
      ))}
    </>
  );
}

export function RepositoriesHistoryScreen() {
  const { t } = useSim();
  const s = useStore();
  const rows = repoRows(allRepos(s), t);
  const columns: Column<RepoRow>[] = [
    {
      id: 'name',
      header: 'Repository',
      grow: 2,
      cell: (r) => (
        <Link className="ds-link" to={`${RUNS_HISTORY}?repo=${r.repo}`}>
          {r.name}
        </Link>
      ),
      sort: (r) => r.name,
      line: 1,
    },
    {
      id: 'last',
      header: 'Last 10 runs',
      cell: (r) => <Marks results={r.last} />,
      line: 1,
    },
    {
      id: 'rate',
      header: 'Passed',
      cell: (r) => (
        <Bar
          label={`Passed of the last ${r.last.length} runs of ${r.name}`}
          value={Math.round(
            (r.last.filter((x) => x === 'passed').length / Math.max(1, r.last.length)) *
              100,
          )}
          warnAt={101}
        />
      ),
      sort: (r) => r.last.filter((x) => x === 'passed').length,
      line: 2,
    },
    {
      id: 'took',
      header: 'Average run',
      cell: (r) => {
        const mine = PAST.filter((x) => x.repo === r.repo);
        return mine.length
          ? dur(mine.reduce((n, x) => n + runEndSec(x), 0) / mine.length)
          : 'no run yet';
      },
      line: 2,
    },
    {
      id: 'when',
      header: 'Last run ended',
      cell: (r) => {
        const last = PAST.find((x) => x.repo === r.repo);
        return last ? <DateTime value={msAt(endTOf(last))} /> : 'never';
      },
      line: 2,
    },
  ];
  return (
    <Page>
      <PageHeader
        title="Repositories history"
        lead="How each repository did over its last 10 finished runs. A name opens its finished runs."
      />
      <Pane title="Repositories" count={rows.length}>
        <Table
          caption="Repositories with their finished runs"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.repo}
          rowLabel={(r) => r.name}
          fold="lines"
        />
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Runs (D303): Live and History

function runFilter(
  runs: readonly TRun[],
  repo: string,
  machine: string,
  runner: string,
): TRun[] {
  return runs.filter(
    (r) => (!repo || r.repo === repo) && matchesWhere(r.jobs, machine, runner),
  );
}

/** What the run is doing now: its metrics in one fact grid. */
function RunFacts({ run, t }: { run: TRun; t: number }) {
  const live = run.result === undefined;
  const age = live ? t - run.startT : runEndSec(run);
  const at = run.jobs.map((j) => jobStateAt(j, age));
  const m = runMetrics(run);
  const count = (s: string) => at.filter((a) => a.state === s).length;
  return (
    <FactGrid
      dense
      items={[
        live
          ? { name: 'Elapsed', value: dur(age) }
          : { name: 'Took', value: dur(m.took) },
        {
          name: 'Jobs',
          value: live
            ? `${count('running')} running, ${count('waiting')} queued, ${count('passed')} passed, ${count('failed')} failed`
            : `${m.jobs} jobs, ${m.failed} failed`,
        },
        { name: 'Queue wait in all', value: dur(m.waited) },
        { name: 'CPU on average', value: pct(m.cpuAvg) },
        { name: 'Memory at its peak', value: pct(m.memPeak) },
        { name: 'Machines', value: <CappedList items={machinesOf(run)} /> },
      ]}
    />
  );
}

/** The live log tail of the job that runs now (the one that started last). */
function RunLog({ run, t }: { run: TRun; t: number }) {
  const age = t - run.startT;
  const now = run.jobs
    .map((j) => jobStateAt(j, age))
    .filter((a) => a.state === 'running' || a.state === 'failed')
    .sort((a, b) => b.job.startSec - a.job.startSec)[0];
  if (!now) return <Message tone="note">No job of this run has started yet.</Message>;
  return (
    <CodeBlock
      label={`Log tail of ${now.job.name}`}
      text={`${now.job.name} on ${machineLabel(now.job.machine)}\n${logTail(now.job, now.state, now.ran)}`}
    />
  );
}

/** The report of a finished run: one row per job with where it ran, its times and its load. */
function RunReport({ run }: { run: TRun }) {
  const rows = run.jobs.map((job) => ({ job }));
  const columns: Column<{ job: TRun['jobs'][number] }>[] = [
    {
      id: 'result',
      header: 'Result',
      cell: (r) => (
        <Status
          kind={markKind(r.job.result ?? 'passed')}
          word={r.job.result ?? 'passed'}
        />
      ),
    },
    {
      id: 'job',
      header: 'Job',
      grow: 2,
      cell: (r) => (
        <Link className="ds-link" to={`${jobPath(r.job.link)}?job=${r.job.id}`}>
          {r.job.name}
        </Link>
      ),
      title: (r) => r.job.name,
    },
    { id: 'machine', header: 'Machine', cell: (r) => where(r.job), grow: 1 },
    { id: 'runner', header: 'Runner', cell: (r) => runnerLink(r.job) },
    { id: 'wait', header: 'Waited', cell: (r) => dur(r.job.startSec - r.job.queueSec) },
    { id: 'took', header: 'Took', cell: (r) => dur(r.job.durSec) },
    {
      id: 'cpu',
      header: 'CPU',
      cell: (r) => <Bar label={`CPU of ${r.job.name}`} value={metricsOf(r.job).cpuAvg} />,
      secondary: true,
    },
    {
      id: 'mem',
      header: 'Memory',
      cell: (r) => (
        <Bar label={`Memory of ${r.job.name}`} value={metricsOf(r.job).memPeak} />
      ),
      secondary: true,
    },
  ];
  return (
    <Table
      caption={`Report of ${run.workflow} #${run.number}`}
      columns={columns}
      rows={rows}
      rowKey={(r) => r.job.id}
    />
  );
}

function runColumns(t: number, history: boolean): Column<TRun>[] {
  const state = (r: TRun) => runStateAt(r, t);
  const cols: Column<TRun>[] = [
    {
      id: 'status',
      header: 'Status',
      cell: (r) => <Status kind={KIND[state(r)]} word={state(r)} />,
      sort: (r) => state(r),
      line: 1,
    },
    {
      id: 'run',
      header: 'Run',
      grow: 2,
      cell: (r) => (
        <Link className="ds-link" to={runLink(r)}>
          {r.workflow} #{r.number}
        </Link>
      ),
      title: (r) => `${r.workflow} #${r.number}`,
      line: 1,
    },
    {
      id: 'repo',
      header: 'Repository',
      grow: 2,
      cell: (r) => repoShort(r.repo),
      sort: (r) => r.repo,
      line: 2,
    },
    { id: 'ref', header: 'Branch or PR', cell: (r) => r.ref, grow: 1, line: 2 },
    {
      id: 'machines',
      header: 'Machines',
      cell: (r) => <CappedList items={machinesOf(r)} />,
      title: (r) => machinesOf(r).join(', '),
      grow: 1,
      secondary: true,
    },
    {
      id: 'time',
      header: history ? 'Took' : 'Elapsed',
      cell: (r) => dur(history ? runEndSec(r) : t - r.startT),
      sort: (r) => (history ? runEndSec(r) : t - r.startT),
      line: 1,
    },
    {
      id: 'cpu',
      header: 'CPU',
      cell: (r) => <Bar label={`CPU of run ${r.number}`} value={runMetrics(r).cpuAvg} />,
      sort: (r) => runMetrics(r).cpuAvg,
      secondary: true,
    },
    {
      id: 'mem',
      header: 'Memory',
      cell: (r) => (
        <Bar label={`Memory of run ${r.number}`} value={runMetrics(r).memPeak} />
      ),
      sort: (r) => runMetrics(r).memPeak,
      secondary: true,
    },
    {
      id: 'when',
      header: history ? 'Ended' : 'Started',
      cell: (r) => <DateTime value={msAt(history ? endTOf(r) : r.startT)} />,
      sort: (r) => (history ? endTOf(r) : r.startT),
      line: 2,
    },
  ];
  return cols;
}

export function RunsLiveScreen({ visual }: { visual: LayoutVisual }) {
  const { t } = useSim();
  const [view, setView] = useParam('view');
  const [repo, setRepo] = useParam('repo');
  const [machine, setMachine] = useParam('machine');
  const [runner, setRunner] = useParam('runner');
  const running = runFilter(
    RUNNING.filter((r) => runStateAt(r, t) !== 'passed' && runStateAt(r, t) !== 'failed'),
    repo,
    machine,
    runner,
  );
  const failedNow = running.filter((r) => runStateAt(r, t) === 'failing').length;
  const v: View = view === 'timeline' || view === 'visual' ? view : 'list';
  return (
    <Page>
      <PageHeader
        title="Runs"
        lead={`${running.length} ${running.length === 1 ? 'run' : 'runs'} running now${failedNow ? `, ${failedNow} with a failed job` : ''}. Each shows the machine and runner every job took.`}
      />
      <Freshness at={clock(t)} by="runner" />
      <ViewSwitch
        view={v}
        onChange={(x) => setView(x === 'list' ? '' : x)}
        visual={visual}
      />
      {v === 'visual' ? (
        <VisualBody visual={visual} />
      ) : (
        <>
          <Pane title="Filters">
            <SelectField
              label="Repository"
              value={repo}
              onChange={setRepo}
              choices={[
                { value: '', label: 'Every repository' },
                ...RUN_REPO_CHOICES.map((r) => ({ value: r, label: repoShort(r) })),
              ]}
            />
            <WhereFilters
              machine={machine}
              runner={runner}
              onMachine={setMachine}
              onRunner={setRunner}
            />
          </Pane>
          {running.length === 0 ? (
            <Message tone="note">
              No run is queued or running here. Change the filters to see more.
            </Message>
          ) : v === 'timeline' ? (
            running.map((r) => (
              <Pane
                key={r.id}
                title={`${r.workflow} #${r.number} in ${repoShort(r.repo)}`}
              >
                <RunTimeline run={r} t={t} />
              </Pane>
            ))
          ) : (
            <Table
              title="Running now"
              caption="Runs running now"
              columns={runColumns(t, false)}
              rows={running}
              rowKey={(r) => r.id}
              rowLabel={(r) => `${r.workflow} #${r.number} in ${repoShort(r.repo)}`}
              fold="lines"
              detail={{
                label: 'Jobs',
                rowOpen: true,
                render: (r) => (
                  <>
                    <RunTimeline run={r} t={t} />
                    <RunFacts run={r} t={t} />
                    <RunLog run={r} t={t} />
                  </>
                ),
              }}
            />
          )}
        </>
      )}
    </Page>
  );
}

export function RunsHistoryScreen() {
  const { t } = useSim();
  const [result, setResult] = useParam('result');
  const [repo, setRepo] = useParam('repo');
  const [machine, setMachine] = useParam('machine');
  const [runner, setRunner] = useParam('runner');
  const past = runFilter(
    PAST.filter((r) => !result || r.result === result),
    repo,
    machine,
    runner,
  );
  return (
    <Page>
      <PageHeader
        title="Runs history"
        lead={`The latest ${PAST.length} runs that finished, newest first. A row opens its job timeline, its metrics and its report.`}
      />
      <Pane title="Finished runs" count={past.length}>
        <Segmented<RunResult>
          label="Result"
          value={result as RunResult | ''}
          onChange={(v) => setResult(v)}
          options={RESULTS}
        />
        <SelectField
          label="Repository"
          value={repo}
          onChange={setRepo}
          choices={[
            { value: '', label: 'Every repository' },
            ...RUN_REPO_CHOICES.map((r) => ({ value: r, label: repoShort(r) })),
          ]}
        />
        <WhereFilters
          machine={machine}
          runner={runner}
          onMachine={setMachine}
          onRunner={setRunner}
        />
        {past.length === 0 ? (
          <Message tone="note">
            No finished run matches. Choose All or another repository, machine or runner
            to see them.
          </Message>
        ) : (
          <Table
            caption="Finished runs"
            columns={runColumns(t, true)}
            rows={past}
            rowKey={(r) => r.id}
            rowLabel={(r) => `${r.workflow} #${r.number} in ${repoShort(r.repo)}`}
            fold="lines"
            detail={{
              label: 'Jobs',
              rowOpen: true,
              render: (r) => (
                <>
                  <RunTimeline run={r} t={t} />
                  <RunFacts run={r} t={t} />
                  <RunReport run={r} />
                </>
              ),
            }}
          />
        )}
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Jobs (D303): Live and History

const JOB_KIND: Record<string, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  cancelled: 'off',
};

/** The job on its own time axis: the wait for a runner, then its steps. */
export function JobTimeline({ item, dense = false }: { item: JobItem; dense?: boolean }) {
  const { job, state, waited, ran } = item;
  const live = state === 'running' || state === 'waiting';
  const waitEnd = state === 'waiting' ? waited : job.startSec - job.queueSec;
  const rows: WaterfallRow[] = [
    {
      id: `${job.id}-queue`,
      label: 'Waiting for a runner',
      sublabel: `${job.runner} on ${machineLabel(job.machine)}`,
      status: 'waiting',
      startSec: 0,
      endSec: waitEnd,
      value: dur(waitEnd),
      detail: `waited ${dur(waitEnd)} in the queue`,
    },
    ...stepsOf(job, ran, state).map((s, i, all): WaterfallRow => {
      const last = i === all.length - 1;
      const status: StatusKind = s.failed
        ? 'failed'
        : state === 'cancelled'
          ? 'off'
          : live && last
            ? 'running'
            : 'ok';
      return {
        id: `${job.id}-${i}`,
        label: s.name,
        status,
        startSec: s.from,
        endSec: s.to,
        value: dur(s.to - s.from),
        detail: `${status === 'running' ? 'running' : status === 'failed' ? 'failed after' : 'took'} ${dur(s.to - s.from)}`,
      };
    }),
  ];
  return (
    <Waterfall
      label={`Timeline of ${job.name}`}
      rows={rows}
      nowSec={live ? waitEnd + ran : undefined}
      emptyText="This job has not started."
      dense={dense}
    />
  );
}

/** Full metrics of one job. */
function JobFacts({ item, t }: { item: JobItem; t: number }) {
  const m = metricsOf(item.job);
  const live = isLiveJob(item);
  const nowIdx = Math.floor(t / 6) % m.cpuSeries.length;
  return (
    <FactGrid
      dense
      items={[
        {
          name: 'Where it ran',
          value: (
            <>
              {runnerLink(item.job)} on {where(item.job)}
            </>
          ),
        },
        { name: 'Waited for a runner', value: dur(item.waited) },
        { name: live ? 'Running for' : 'Took', value: dur(item.ran) },
        {
          name: live ? 'CPU now' : 'CPU on average',
          value: pct(live ? (m.cpuSeries[nowIdx] ?? m.cpuAvg) : m.cpuAvg),
        },
        { name: 'Memory at its peak', value: pct(m.memPeak) },
        { name: 'Disk written', value: `${m.diskIoMb} MB` },
      ]}
    />
  );
}

function jobColumns(t: number, history: boolean): Column<JobItem>[] {
  return [
    {
      id: 'status',
      header: 'Status',
      cell: (r) => <Status kind={JOB_KIND[r.state] ?? 'off'} word={r.state} />,
      sort: (r) => r.state,
      line: 1,
    },
    {
      id: 'job',
      header: 'Job',
      grow: 2,
      cell: (r) => (
        <Link className="ds-link" to={jobLink(r)}>
          {r.job.name}
        </Link>
      ),
      title: (r) => r.job.name,
      sort: (r) => r.job.name,
      line: 1,
    },
    {
      id: 'run',
      header: 'Run',
      grow: 1,
      cell: (r) => (
        <Link className="ds-link" to={runLink(r.run)}>
          {repoShort(r.run.repo)} #{r.run.number}
        </Link>
      ),
      title: (r) => `${repoShort(r.run.repo)} #${r.run.number}`,
      line: 2,
    },
    { id: 'machine', header: 'Machine', cell: (r) => where(r.job), grow: 1, line: 2 },
    { id: 'runner', header: 'Runner', cell: (r) => runnerLink(r.job), line: 2 },
    {
      id: 'wait',
      header: 'Waited',
      cell: (r) => dur(r.waited),
      sort: (r) => r.waited,
      secondary: true,
    },
    {
      id: 'time',
      header: history ? 'Took' : 'Running for',
      cell: (r) => dur(r.ran),
      sort: (r) => r.ran,
      line: 1,
    },
    {
      id: 'cpu',
      header: 'CPU',
      cell: (r) => {
        const m = metricsOf(r.job);
        return (
          <Bar
            label={`CPU of ${r.job.name}`}
            value={
              history || r.state === 'waiting'
                ? m.cpuAvg
                : (m.cpuSeries[Math.floor(t / 6) % m.cpuSeries.length] ?? m.cpuAvg)
            }
          />
        );
      },
      sort: (r) => metricsOf(r.job).cpuAvg,
      secondary: true,
    },
    {
      id: 'mem',
      header: 'Memory',
      cell: (r) => (
        <Bar label={`Memory of ${r.job.name}`} value={metricsOf(r.job).memPeak} />
      ),
      sort: (r) => metricsOf(r.job).memPeak,
      secondary: true,
    },
    {
      id: 'trend',
      header: 'CPU trend',
      cell: (r) => (
        <Spark
          label={`CPU of ${r.job.name}`}
          values={metricsOf(r.job).cpuSeries}
          unit="%"
          live={!history}
        />
      ),
      secondary: true,
    },
  ];
}

/** Every active job on one time axis, grouped by its run (the timeline view of Jobs). */
function ActiveJobsTimeline({ items }: { items: readonly JobItem[] }) {
  const navigate = useNavigate();
  const first = Math.min(...items.map((i) => i.run.startT));
  const nav = (to: string) => () => void navigate(to);
  const rows: WaterfallRow[] = items.map((i) => {
    const off = i.run.startT - first;
    const waitEnd = i.state === 'waiting' ? i.waited : i.job.startSec - i.job.queueSec;
    return {
      id: i.job.id,
      label: i.job.name,
      sublabel: `${i.job.runner} on ${machineLabel(i.job.machine)}`,
      group: `${repoShort(i.run.repo)} #${i.run.number}`,
      status: JOB_KIND[i.state] ?? 'off',
      startSec: off + i.job.queueSec + (i.state === 'waiting' ? i.waited : waitEnd),
      endSec: off + i.job.startSec + i.ran,
      waitFromSec: off + i.job.queueSec,
      value: dur(i.ran),
      detail: `${i.state} ${dur(i.state === 'waiting' ? i.waited : i.ran)}`,
      onOpen: nav(jobLink(i)),
    };
  });
  return (
    <Waterfall
      label="Active jobs"
      rows={rows}
      nowSec={Math.max(...rows.map((r) => r.endSec))}
      emptyText="No job is active."
    />
  );
}

export function JobsLiveScreen({ visual }: { visual: LayoutVisual }) {
  const { t } = useSim();
  const [view, setView] = useParam('view');
  const [machine, setMachine] = useParam('machine');
  const [runner, setRunner] = useParam('runner');
  const items = jobItems(t)
    .filter((j) => isLiveJob(j) && matchesWhere([j.job], machine, runner))
    .sort((a, b) => Number(b.state === 'running') - Number(a.state === 'running'));
  const running = items.filter((j) => j.state === 'running').length;
  const v: View = view === 'timeline' || view === 'visual' ? view : 'list';
  return (
    <Page>
      <PageHeader
        title="Jobs"
        lead={`${running} ${running === 1 ? 'job runs' : 'jobs run'} now and ${items.length - running} ${items.length - running === 1 ? 'waits' : 'wait'} for a runner. A job opens its own page.`}
      />
      <Freshness at={clock(t)} by="runner" />
      <ViewSwitch
        view={v}
        onChange={(x) => setView(x === 'list' ? '' : x)}
        visual={visual}
      />
      {v === 'visual' ? (
        <VisualBody visual={visual} />
      ) : (
        <>
          <Pane title="Filters">
            <WhereFilters
              machine={machine}
              runner={runner}
              onMachine={setMachine}
              onRunner={setRunner}
            />
          </Pane>
          {items.length === 0 ? (
            <Message tone="note">
              No job is active here. Change the filters to see more.
            </Message>
          ) : v === 'timeline' ? (
            <Pane title="Active jobs" count={items.length}>
              <ActiveJobsTimeline items={items} />
            </Pane>
          ) : (
            <Table
              title="Active jobs"
              caption="Jobs that run or wait now"
              columns={jobColumns(t, false)}
              rows={items}
              rowKey={(r) => r.job.id}
              rowLabel={(r) => r.job.name}
              fold="lines"
              detail={{
                label: 'Timeline',
                rowOpen: true,
                render: (r) => (
                  <>
                    <JobTimeline item={r} />
                    <JobFacts item={r} t={t} />
                    <CodeBlock
                      label={`Log tail of ${r.job.name}`}
                      text={logTail(r.job, r.state, r.ran)}
                    />
                  </>
                ),
              }}
            />
          )}
        </>
      )}
    </Page>
  );
}

export function JobsHistoryScreen() {
  const { t } = useSim();
  const [result, setResult] = useParam('result');
  const [repo, setRepo] = useParam('repo');
  const [machine, setMachine] = useParam('machine');
  const [runner, setRunner] = useParam('runner');
  const all = historyJobs(jobItems(t));
  const items = all
    .filter(
      (j) =>
        (!result || j.state === result) &&
        (!repo || j.run.repo === repo) &&
        matchesWhere([j.job], machine, runner),
    )
    .slice(0, 80);
  return (
    <Page>
      <PageHeader
        title="Jobs history"
        lead={`Jobs of the latest ${PAST.length} finished runs, newest first. A row opens the job timeline with its full metrics.`}
      />
      <Pane title="Finished jobs" count={items.length}>
        <Segmented<RunResult>
          label="Result"
          value={result as RunResult | ''}
          onChange={(v) => setResult(v)}
          options={RESULTS}
        />
        <SelectField
          label="Repository"
          value={repo}
          onChange={setRepo}
          choices={[
            { value: '', label: 'Every repository' },
            ...RUN_REPO_CHOICES.map((r) => ({ value: r, label: repoShort(r) })),
          ]}
        />
        <WhereFilters
          machine={machine}
          runner={runner}
          onMachine={setMachine}
          onRunner={setRunner}
        />
        {items.length === 0 ? (
          <Message tone="note">
            No finished job matches. Choose All or another repository, machine or runner
            to see them.
          </Message>
        ) : (
          <Table
            caption="Finished jobs"
            columns={jobColumns(t, true)}
            rows={items}
            rowKey={(r) => r.job.id}
            rowLabel={(r) => r.job.name}
            fold="lines"
            detail={{
              label: 'Timeline',
              rowOpen: true,
              render: (r) => (
                <>
                  <JobTimeline item={r} />
                  <JobFacts item={r} t={t} />
                </>
              ),
            }}
          />
        )}
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The run page and the job page get the same parts

/** The run the address names (`?run=`), else the first run of the demo that links to this page. */
export function useTRun(link: string): TRun | undefined {
  const [p] = useSearchParams();
  const id = p.get('run');
  return (
    (id ? ALL_RUNS.find((r) => r.id === id) : undefined) ??
    ALL_RUNS.find((r) => String(r.link) === link)
  );
}

export function useJobItem(link: string): JobItem | undefined {
  const { t } = useSim();
  const [p] = useSearchParams();
  const id = p.get('job');
  const items = jobItems(t);
  return (
    (id ? items.find((i) => i.job.id === id) : undefined) ??
    items.find((i) => String(i.job.link) === link)
  );
}

/** The facts of a run in one strip: result, counts, workflow, commit, event, queue wait, load, artifacts. LOOK199. */
function RunStrip({
  def,
  view,
  run,
  t,
}: {
  def: RunDef;
  view: RunView;
  run: TRun | undefined;
  t: number;
}) {
  const [asked, setAsked] = useState('');
  // One model per page: the jobs table and the strip both come from the run record when there is one.
  const age = run ? (run.result === undefined ? t - run.startT : runEndSec(run)) : 0;
  const at = run ? run.jobs.map((j) => jobStateAt(j, age)) : [];
  const state = run ? runStateAt(run, t) : view.state;
  const open = run
    ? run.result === undefined
    : view.state === 'running' || view.state === 'waiting';
  const elapsed = run ? age : view.elapsed;
  const names = run
    ? at.map((a) => a.state).filter((s) => s !== 'hidden')
    : view.jobs.map((j) => j.state as string);
  const counts = [...new Set(names)]
    .map((s) => `${names.filter((n) => n === s).length} ${s}`)
    .join(', ');
  const m = run ? runMetrics(run) : undefined;
  const waited = run
    ? dur(m?.waited ?? 0)
    : dur(view.jobs.reduce((a, j) => a + (j.state === 'skipped' ? 0 : j.waited), 0));
  return (
    <FactGrid
      dense
      items={[
        {
          name: open ? 'Running for' : 'Result',
          value: (
            <>
              {run ? (
                <Status kind={KIND[state as RunStateAt]} word={state} />
              ) : (
                <StateWord state={view.state} />
              )}{' '}
              {open ? dur(elapsed) : `after ${dur(elapsed)}`}
            </>
          ),
        },
        { name: 'Jobs', value: counts },
        { name: 'Queue wait in all', value: waited },
        ...(m
          ? [
              {
                name: 'CPU on average',
                value: <Bar label="CPU of the run" value={m.cpuAvg} />,
              },
              {
                name: 'Memory at its peak',
                value: <Bar label="Memory of the run" value={m.memPeak} />,
              },
            ]
          : []),
        { name: 'Workflow', value: `${def.workflow} (${def.workflowFile})` },
        { name: 'Commit', value: `${def.sha} on ${def.branch}` },
        { name: 'Event', value: `${def.event}, by ${def.actor}` },
        ...(run
          ? [{ name: 'Machines', value: <CappedList items={machinesOf(run)} /> }]
          : []),
        {
          name: `Artifacts ${def.artifacts.length}`,
          value: def.artifacts.length ? (
            <>
              {def.artifacts.map((a) => `${a.name} (${a.size})`).join(', ')}{' '}
              <Button onPress={() => setAsked('Download started from crsp.')}>
                Download
              </Button>
              {asked ? <span role="status"> {asked}</span> : null}
            </>
          ) : (
            'none'
          ),
        },
        ...(def.previousRunId
          ? [
              {
                name: 'Earlier attempt',
                value: (
                  <Link className="ds-link" to={runPath(def.previousRunId)}>
                    attempt {def.attempt - 1} of #{def.number}
                  </Link>
                ),
              },
            ]
          : []),
      ]}
    />
  );
}

/** The jobs of a run as one table (queue wait, where, took, load as columns) beside the dense timeline and the log. */
function RunJobsTable({ run, t }: { run: TRun; t: number }) {
  const live = run.result === undefined;
  const age = live ? t - run.startT : runEndSec(run);
  const rows = run.jobs
    .map((j) => jobStateAt(j, age))
    .filter((a) => a.state !== 'hidden');
  const columns: Column<(typeof rows)[number]>[] = [
    {
      id: 'status',
      header: 'Status',
      cell: (a) => <Status kind={JOB_KIND[a.state] ?? 'off'} word={a.state} />,
      sort: (a) => a.state,
    },
    {
      id: 'job',
      header: 'Job',
      grow: 2,
      cell: (a) => (
        <Link className="ds-link" to={`${jobPath(a.job.link)}?job=${a.job.id}`}>
          {a.job.name}
        </Link>
      ),
      title: (a) => a.job.name,
      sort: (a) => a.job.name,
    },
    {
      id: 'runner',
      header: 'Runner',
      grow: 1,
      cell: (a) => runnerLink(a.job),
      title: (a) => `${a.job.runner} on ${machineLabel(a.job.machine)}`,
    },
    {
      id: 'wait',
      header: 'Queue wait',
      cell: (a) => dur(a.waited),
      sort: (a) => a.waited,
    },
    {
      id: 'took',
      header: live ? 'Running for' : 'Took',
      cell: (a) => dur(a.ran),
      sort: (a) => a.ran,
    },
    {
      id: 'cpu',
      header: 'CPU',
      cell: (a) => <Bar label={`CPU of ${a.job.name}`} value={metricsOf(a.job).cpuAvg} />,
      sort: (a) => metricsOf(a.job).cpuAvg,
      secondary: true,
    },
    {
      id: 'mem',
      header: 'Memory',
      cell: (a) => (
        <Bar label={`Memory of ${a.job.name}`} value={metricsOf(a.job).memPeak} />
      ),
      sort: (a) => metricsOf(a.job).memPeak,
      secondary: true,
    },
  ];
  return (
    <Table
      caption={`Jobs of ${run.workflow} #${run.number}`}
      columns={columns}
      rows={rows}
      rowKey={(a) => a.job.id}
    />
  );
}

/** Under the run page's header: the facts strip, then the jobs table with the timeline and the live log beside it. */
export function RunOverview({
  def,
  view,
  link,
}: {
  def: RunDef;
  view: RunView;
  link: string;
}) {
  const { t } = useSim();
  const run = useTRun(link);
  const live =
    run !== undefined && run.result === undefined && runStateAt(run, t) !== 'passed';
  return (
    <>
      <Pane title="Run">
        <RunStrip def={def} view={view} run={run} t={t} />
      </Pane>
      {run ? (
        <CardGrid columns="split">
          <Card title="Jobs" count={run.jobs.length}>
            <RunJobsTable run={run} t={t} />
          </Card>
          <CardGrid columns={1}>
            <Card title="Timeline">
              <RunTimeline run={run} t={t} dense />
            </Card>
            {live ? (
              <Card title="Live log tail">
                <RunLog run={run} t={t} />
              </Card>
            ) : null}
          </CardGrid>
        </CardGrid>
      ) : null}
    </>
  );
}

/** Beside the steps of the job page: its timeline, its load over time and its log (in this console, not on GitHub). */
export function JobSide({ link }: { link: string }) {
  const { t } = useSim();
  const item = useJobItem(link);
  if (!item) return null;
  const m = metricsOf(item.job);
  const live = isLiveJob(item);
  const nowIdx = Math.floor(t / 6) % m.cpuSeries.length;
  return (
    <CardGrid columns={1}>
      <Card title="Load">
        <FactGrid
          dense
          items={[
            {
              name: live ? 'CPU now' : 'CPU on average',
              value: (
                <Bar
                  label="CPU"
                  value={live ? (m.cpuSeries[nowIdx] ?? m.cpuAvg) : m.cpuAvg}
                />
              ),
            },
            {
              name: 'Memory at its peak',
              value: <Bar label="Memory" value={m.memPeak} />,
            },
            { name: 'Disk written', value: `${m.diskIoMb} MB` },
          ]}
        />
        <Spark label="CPU over the job" values={m.cpuSeries} unit="%" live={live} />
        <Spark label="Memory over the job" values={m.memSeries} unit="%" live={live} />
      </Card>
      <Card title="Timeline">
        <JobTimeline item={item} dense />
      </Card>
      <Card title={live ? 'Live log tail' : 'Log'}>
        <CodeBlock
          label={`Log of ${item.job.name}`}
          text={logTail(item.job, item.state, item.ran)}
        />
      </Card>
    </CardGrid>
  );
}
