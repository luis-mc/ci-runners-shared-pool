// LOOK196/LOOK197: Runs, the console's first screen (D302). Two lists of CI runs on the pool: Running now (every run with a job queued or running, live on
// the mock clock) and Past runs (the latest 20 that finished, newest first, filtered by result and repository). A row
// opens in place to the run's job timeline (the shared Waterfall); the run's name opens the run page and a job bar opens
// the job page. One layout, shared parts only (CORE-1 to CORE-7); the demo data is in runlists10.ts.
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CappedList,
  DateTime,
  Message,
  Page,
  PageHeader,
  Pane,
  Segmented,
  SelectField,
  Status,
  Table,
  Waterfall,
  type Column,
  type StatusKind,
  type WaterfallRow,
} from '@crsp/ui';
import { dur, repoShort } from './data';
import { jobPath, msAt, runPath } from './pool';
import { Freshness } from './parts';
import { useSim } from './sim';
import { clock } from './data';
import {
  PAST,
  RUNNING,
  RUN_REPOS,
  GITHUB_HOSTED,
  endTOf,
  jobStateAt,
  machineLabel,
  machinesOf,
  runEndSec,
  runStateAt,
  type JobAt,
  type RunResult,
  type RunStateAt,
  type TRun,
} from './runlists10';

export const RUNS_PATH = '/runs';

const KIND: Record<RunStateAt, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  failing: 'failed',
  passed: 'ok',
  failed: 'failed',
  cancelled: 'off',
};

const machineName = machineLabel;

/** One job as a bar: queue wait light, run solid, red when it failed, a forecast bracket while it runs. */
function waterfallRow(a: JobAt, nav: (to: string) => void): WaterfallRow | null {
  if (a.state === 'hidden') return null;
  const j = a.job;
  const status: StatusKind =
    a.state === 'waiting'
      ? 'waiting'
      : a.state === 'running'
        ? 'running'
        : a.state === 'passed'
          ? 'ok'
          : a.state === 'failed'
            ? 'failed'
            : 'off';
  const startSec = a.state === 'waiting' ? a.endSec : j.startSec;
  const forecastEnd = Math.max(j.startSec + typical(j.name), a.endSec + 30);
  const detail =
    a.state === 'waiting'
      ? `waiting ${dur(a.waited)} in the queue for ${j.machine === GITHUB_HOSTED ? 'a GitHub-hosted runner' : `a runner on ${machineName(j.machine)}`}`
      : a.state === 'running'
        ? `running ${dur(a.ran)}, waited ${dur(a.waited)}; forecast ${dur(forecastEnd * 0.92 - j.startSec)} to ${dur(forecastEnd * 1.08 - j.startSec)}`
        : `${a.state} after ${dur(a.ran)}, waited ${dur(a.waited)}`;
  return {
    id: j.id,
    label: j.name,
    sublabel: `${j.machine === GITHUB_HOSTED ? 'GitHub-hosted' : `${j.runner} on ${machineName(j.machine)}`}, queue ${dur(a.state === 'waiting' ? a.waited : j.startSec - j.queueSec)}`,
    status,
    startSec,
    endSec: a.endSec,
    waitFromSec: j.queueSec,
    forecast:
      a.state === 'running'
        ? { loSec: forecastEnd * 0.92, hiSec: forecastEnd * 1.08 }
        : undefined,
    value: a.state === 'waiting' ? `waits ${dur(a.waited)}` : dur(a.ran),
    detail,
    onOpen: () => nav(jobPath(j.link)),
  };
}

/** How long a live job usually takes, for its forecast bracket: the base of its name in the demo. */
function typical(name: string): number {
  if (name.startsWith('e2e') || name.startsWith('web e2e')) return 330;
  if (name === 'plugin tests') return 110;
  if (name === 'link check') return 75;
  return 200;
}

/** The job timeline of a run: one bar per job on one time axis counted from the run's start. */
function RunTimeline({ run, t }: { run: TRun; t: number }) {
  const nav = useNavigate();
  const live = run.result === undefined;
  const age = live ? t - run.startT : runEndSec(run);
  const rows = run.jobs
    .map((j) => waterfallRow(jobStateAt(j, age), (to) => void nav(to)))
    .filter((r): r is WaterfallRow => r !== null);
  return (
    <Waterfall
      label={`Jobs of ${run.workflow} #${run.number}`}
      rows={rows}
      nowSec={live ? age : undefined}
      emptyText="No job is queued yet."
    />
  );
}

const refCell = (run: TRun) => run.ref;

function runColumns(t: number, past: boolean): Column<TRun>[] {
  const state = (r: TRun) => runStateAt(r, t);
  return [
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
        <Link className="ds-link" to={runPath(r.link)}>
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
    { id: 'ref', header: 'Branch or PR', cell: refCell, grow: 1, line: 2 },
    {
      id: 'machines',
      header: 'Machines',
      cell: (r) => <CappedList items={machinesOf(r)} />,
      title: (r) => machinesOf(r).join(', '),
      grow: 1,
      secondary: true,
      line: 2,
    },
    {
      id: 'time',
      header: past ? 'Took' : 'Elapsed',
      cell: (r) => dur(past ? runEndSec(r) : t - r.startT),
      sort: (r) => (past ? runEndSec(r) : t - r.startT),
      line: 1,
    },
    {
      id: 'when',
      header: past ? 'Ended' : 'Started',
      cell: (r) => <DateTime value={msAt(past ? endTOf(r) : r.startT)} />,
      sort: (r) => (past ? endTOf(r) : r.startT),
      line: 2,
    },
  ];
}

const RESULTS: readonly { value: RunResult; label: string }[] = [
  { value: 'passed', label: 'Passed' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function RunsScreen() {
  const { t } = useSim();
  const [result, setResult] = useState<RunResult | ''>('');
  const [repo, setRepo] = useState('');
  const running = RUNNING.filter((r) => {
    const s = runStateAt(r, t);
    return s === 'running' || s === 'failing' || s === 'waiting';
  });
  const past = useMemo(
    () =>
      PAST.filter((r) => (!result || r.result === result) && (!repo || r.repo === repo)),
    [result, repo],
  );
  const failedNow = running.filter((r) => runStateAt(r, t) === 'failing').length;

  return (
    <Page>
      <PageHeader
        title="Runs"
        lead={`${running.length} ${running.length === 1 ? 'run' : 'runs'} running now${failedNow ? `, ${failedNow} with a failed job` : ''}. The latest ${PAST.length} that finished are below.`}
      />
      <Freshness at={clock(t)} by="runner" />
      {running.length === 0 ? (
        <Message tone="note">No run is queued or running on the pool.</Message>
      ) : (
        <Table
          title="Running now"
          caption="Runs running now"
          columns={runColumns(t, false)}
          rows={running}
          rowKey={(r) => r.id}
          rowLabel={(r) => `${r.workflow} #${r.number} in ${repoShort(r.repo)}`}
          detail={{
            label: 'Jobs',
            rowOpen: true,
            render: (r) => <RunTimeline run={r} t={t} />,
          }}
          fold="lines"
        />
      )}
      <Pane title="Past runs" count={past.length}>
        <Segmented<RunResult>
          label="Result"
          value={result}
          onChange={setResult}
          options={RESULTS}
        />
        <SelectField
          label="Repository"
          value={repo}
          onChange={setRepo}
          choices={[
            { value: '', label: 'Every repository' },
            ...RUN_REPOS.map((r) => ({ value: r, label: repoShort(r) })),
          ]}
        />
        {past.length === 0 ? (
          <Message tone="note">
            No finished run matches. Choose All or another repository to see them.
          </Message>
        ) : (
          <Table
            caption="Past runs"
            columns={runColumns(t, true)}
            rows={past}
            rowKey={(r) => r.id}
            rowLabel={(r) => `${r.workflow} #${r.number} in ${repoShort(r.repo)}`}
            detail={{
              label: 'Jobs',
              rowOpen: true,
              render: (r) => <RunTimeline run={r} t={t} />,
            }}
            fold="lines"
          />
        )}
      </Pane>
    </Page>
  );
}
