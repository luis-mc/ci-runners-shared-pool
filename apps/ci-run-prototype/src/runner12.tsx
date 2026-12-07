// LOOK202 (D307): the page of one runner. A compact header (system, type, size, state, current job) stays on every tab;
// Overview, Setup, Health and Events are tabs picked by ?tab= so a tab can be linked and survives a reload. Setup,
// health checks and events are mock data derived from the runner's definition.
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  FactGrid,
  Message,
  Page,
  PageHeader,
  Pane,
  SelectField,
  Spark,
  Status,
  Table,
  Tabs,
  type Column,
} from '@crsp/ui';
import { clock, dur, machineLoadAt } from './data';
import {
  KIND_WORD,
  OS_WORD,
  backendKind,
  isLiveJob,
  jobItems,
  jobsOnMachine,
  metricsOf,
  runnerOf,
} from './ia11';
import { machineProblems, usePoolProblems } from './elements9';
import { ProblemsPane } from './doctor214';
import { Live } from './pages5';
import { machinePath } from './pool';
import { runnerPath } from './places';
import { ObjectActions } from './objectactions';
import { setupCrumbs, usePageCrumbs } from './crumbs207';
import { RUNNERS_PATH } from './reporting11';
import {
  HistoryTable,
  RUNNER_STATE,
  Recommendations,
  adviceFor,
  runnerRows,
  usePoolDefault,
  type RunnerRow,
} from './pool11';
import { SettingRow, SettingRows } from './settingrow';
import { machineHealthAt, runFix, setRunnerPhase, useStore } from './store';
import { useSim } from './sim';
import { Bar } from './bars11';
import { machineById } from './fleet';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'setup', label: 'Setup' },
  { id: 'health', label: 'Health' },
  { id: 'events', label: 'Events' },
] as const;

const hash = (x: string) => [...x].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

const TYPE_WORD = {
  docker: 'Job container, a new one per job',
  tart: 'VM clone, a fresh clone per job',
  host: 'Persistent, cleaned after each job',
  native: 'Persistent service, cleaned after each job',
} as const;

interface Event {
  at: string;
  what: string;
  kind: 'ok' | 'running' | 'waiting' | 'failed';
}

const RUNNER_SETTINGS = [
  {
    key: 'timeout',
    name: 'Job timeout',
    help: 'crsp stops a job that runs longer than this.',
    choices: [
      { value: '1', label: '1 hour' },
      { value: '2', label: '2 hours' },
      { value: '6', label: '6 hours' },
    ],
    def: '6',
  },
  {
    key: 'slots',
    name: 'Jobs at a time',
    help: 'How many jobs this runner takes at once.',
    choices: [
      { value: '1', label: 'One' },
      { value: '2', label: 'Two' },
    ],
    def: '1',
  },
] as const;

/** The settings of one runner in the same row pattern as the machine page; the default is the machine's (LOOK203). */
function RunnerSettings({
  machine,
  cleanDefault,
}: {
  machine: string;
  cleanDefault: string;
}) {
  const rows = [
    ...RUNNER_SETTINGS,
    {
      key: 'clean',
      name: 'Clean the workspace',
      help: 'When a runner wipes the folder a job worked in.',
      choices: [
        { value: 'every', label: 'After every job' },
        { value: 'idle', label: 'When the runner is idle' },
      ],
      def: cleanDefault,
    },
  ];
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.key, r.def])),
  );
  return (
    <SettingRows>
      {rows.map((r) => (
        <SettingRow
          key={r.key}
          name={r.name}
          scope={`${machine} default`}
          defaultText={r.choices.find((c) => c.value === r.def)?.label ?? r.def}
          same={(vals[r.key] ?? r.def) === r.def}
          onUseDefault={() => setVals({ ...vals, [r.key]: r.def })}
          control={
            <SelectField
              label={r.name}
              help={r.help}
              value={vals[r.key] ?? r.def}
              choices={r.choices}
              onChange={(v) => setVals({ ...vals, [r.key]: v })}
            />
          }
        />
      ))}
    </SettingRows>
  );
}

export function RunnerPageScreen() {
  const { t } = useSim();
  const s = useStore();
  const [q, setQ] = useSearchParams();
  const { machine = '', runner = '' } = useParams();
  const problems = usePoolProblems();
  const cleanDefault = usePoolDefault('clean')?.value ?? 'every';
  const m = machineById(machine);
  const r = m ? runnerOf(m, runner) : undefined;
  usePageCrumbs(
    m && r ? setupCrumbs('Runners', RUNNERS_PATH, `${runner} on ${m.name}`) : null,
  );
  if (!m || !r)
    return (
      <Page>
        <PageHeader title="Runner not found" lead="This runner is not on the pool." />
        <Message tone="note">
          Open <Link to={RUNNERS_PATH}>Runners</Link> to see every runner.
        </Message>
      </Page>
    );
  const tab = TABS.find((x) => x.id === q.get('tab'))?.id ?? 'overview';
  const row = runnerRows(t).find(
    (x) => x.m.id === m.id && x.short === runner,
  ) as RunnerRow;
  const jobs = jobsOnMachine(jobItems(t), m.id, runner).slice(0, 12);
  const done = jobs.filter((j) => !isLiveJob(j));
  const passed = done.filter((j) => j.state === 'passed').length;
  const cpuSeries = jobs.flatMap((j) => metricsOf(j.job).cpuSeries).slice(0, 24);
  const health = machineHealthAt(m.id, t, s);
  const load = machineLoadAt(m, t);
  const mine = machineProblems(problems, m.id).filter((p) =>
    p.at?.some((x) => x.kind === 'runner' && x.machine === m.id && x.runner === runner),
  );
  const kind = backendKind(r);
  const h = hash(r.name);
  const cores = Math.max(1, Math.floor(m.cores / m.slots));
  const memGb = Math.max(1, Math.floor(m.memoryGb / m.slots));
  const diskGb = 20 + (h % 4) * 10;
  const system = `${OS_WORD[m.os]} ${m.arch === 'amd64' ? 'x64' : 'arm64'}`;
  const phase =
    s.added.find((x) => x.name === r.name)?.phase ?? s.runners[r.name] ?? 'online';
  const state =
    phase === 'removed'
      ? { kind: 'off' as const, word: 'removed' }
      : phase === 'paused' || phase === 'drained'
        ? { kind: 'off' as const, word: 'paused' }
        : RUNNER_STATE[row.state];
  const live = row.job;
  const ranFor = live ? dur(live.ran) : '';
  const version = health.agent ?? '0.1.28';
  const hb =
    row.state === 'offline' ? 'offline since the last report' : `${1 + (h % 4)} s ago`;
  const avgRun = done.length
    ? dur(done.reduce((n, j) => n + j.ran, 0) / done.length)
    : 'no data';
  const avgWait = done.length
    ? dur(done.reduce((n, j) => n + j.waited, 0) / done.length)
    : 'no data';
  const events: Event[] = [
    ...(live
      ? [{ at: clock(t), what: `Took job ${live.job.name}`, kind: 'running' as const }]
      : []),
    { at: 'Today 09:41', what: 'Cleaned up after the last job', kind: 'ok' },
    { at: 'Today 07:12', what: `Updated to agent ${version}`, kind: 'ok' },
    { at: 'Today 07:11', what: 'Restarted by the update', kind: 'waiting' },
    ...(mine.length
      ? [
          {
            at: 'Today 06:50',
            what: mine[0]?.title ?? 'Problem found',
            kind: 'failed' as const,
          },
        ]
      : []),
    { at: 'Yesterday 18:30', what: 'Paused and resumed by hand', kind: 'waiting' },
    { at: 'Yesterday 08:03', what: `Registered with GitHub as ${r.name}`, kind: 'ok' },
  ];
  const checks = [
    {
      name: 'Hook socket reachable',
      ok: row.state !== 'offline',
      note: 'The runner answers the crsp hook.',
    },
    {
      name: 'Container DNS resolves',
      ok: h % 7 !== 0 && row.state !== 'offline',
      note: 'github.com and the registry resolve from inside a job.',
    },
    {
      name: 'Disk free',
      ok: h % 5 !== 0,
      note:
        h % 5 !== 0
          ? `${diskGb - 6} GB free of ${diskGb} GB.`
          : 'Under 10% free; clean-up runs after the next job.',
    },
    {
      name: 'Registration valid',
      ok: row.state !== 'offline',
      note: 'GitHub shows the runner online.',
    },
  ];
  const eventCols: Column<Event>[] = [
    { id: 'at', header: 'When', cell: (e) => e.at },
    { id: 'what', header: 'What', cell: (e) => e.what },
    {
      id: 'k',
      header: 'Kind',
      cell: (e) => (
        <Status
          kind={e.kind}
          word={
            e.kind === 'ok'
              ? 'done'
              : e.kind === 'failed'
                ? 'error'
                : e.kind === 'running'
                  ? 'now'
                  : 'changed'
          }
        />
      ),
    },
  ];
  const checkCols: Column<(typeof checks)[number]>[] = [
    { id: 'n', header: 'Check', cell: (c) => c.name },
    {
      id: 's',
      header: 'Result',
      cell: (c) => (
        <Status kind={c.ok ? 'ok' : 'failed'} word={c.ok ? 'passes' : 'fails'} />
      ),
    },
    { id: 'c', header: 'Detail', cell: (c) => c.note },
  ];
  return (
    <Page>
      <PageHeader
        title={`${runner} on ${m.name}`}
        lead={`${system}, ${KIND_WORD[kind]}.`}
      />
      <Live text={`Live. State and load update as the runner reports (${clock(t)}).`} />
      <FactGrid
        dense
        items={[
          {
            name: 'System',
            value: `${system} ${kind === 'native' ? 'service' : kind === 'docker' ? 'container' : kind === 'tart' ? 'VM' : 'host runner'}`,
          },
          { name: 'Type', value: TYPE_WORD[kind] },
          {
            name: 'Size',
            value: `${cores} CPU cores, ${memGb} GB memory, ${diskGb} GB disk`,
          },
          { name: 'State', value: <Status {...state} /> },
          {
            name: 'Current job',
            value: live ? (
              <Link className="ds-link" to={`/jobs/${live.job.link}?job=${live.job.id}`}>
                {live.job.name}
              </Link>
            ) : (
              'nothing'
            ),
          },
        ]}
      />
      <ProblemsPane problems={mine} />
      <Tabs
        label={`${runner} sections`}
        tabs={TABS}
        current={tab}
        onChange={(id) => setQ(id === 'overview' ? {} : { tab: id }, { replace: true })}
      />
      {tab === 'overview' ? (
        <>
          <Pane title="Now">
            <FactGrid
              dense
              items={[
                { name: 'Job', value: live ? live.job.name : 'nothing' },
                {
                  name: 'Run',
                  value: live ? (
                    <Link
                      className="ds-link"
                      to={`/runs/${live.run.id}`}
                      title={live.run.title}
                    >{`${live.run.repo.replace(/^[^/]+\//, '')} #${live.run.number} ${live.run.title}`}</Link>
                  ) : (
                    'none'
                  ),
                },
                {
                  name: 'Step',
                  value: live
                    ? (['Set up', 'Install', 'Build', 'Test'][h % 4] ?? 'Build')
                    : 'none',
                },
                { name: 'Elapsed', value: live ? ranFor : 'none' },
                {
                  name: 'Log',
                  value: live ? (
                    <Link
                      className="ds-link"
                      to={`/jobs/${live.job.link}?job=${live.job.id}`}
                    >
                      Open the log
                    </Link>
                  ) : (
                    'none'
                  ),
                },
                { name: 'Last seen', value: hb },
                { name: 'Uptime', value: health.uptime ?? `${3 + (h % 20)} days` },
                { name: 'Jobs today', value: String(row.today) },
                {
                  name: 'Success rate',
                  value: done.length
                    ? `${Math.round((passed / done.length) * 100)}%`
                    : 'no finished job',
                },
                { name: 'Average duration', value: avgRun },
                { name: 'Average queue wait', value: avgWait },
                ...(row.cpu === undefined
                  ? []
                  : [
                      {
                        name: 'CPU',
                        value: <Bar label={`CPU of ${runner}`} value={row.cpu} />,
                      },
                      {
                        name: 'Memory',
                        value: <Bar label={`Memory of ${runner}`} value={row.mem ?? 0} />,
                      },
                      {
                        name: 'Disk',
                        value: <Bar label={`Disk of ${runner}`} value={30 + (h % 40)} />,
                      },
                    ]),
                ...(cpuSeries.length
                  ? [
                      {
                        name: 'CPU, last 30 min',
                        value: (
                          <Spark label="CPU over its jobs" values={cpuSeries} unit="%" />
                        ),
                      },
                    ]
                  : []),
                {
                  name: 'Machine',
                  value: (
                    <Link
                      className="ds-link"
                      to={machinePath(m.id)}
                    >{`${m.name}, ${load.busy} of ${m.slots} slots busy`}</Link>
                  ),
                },
              ]}
            />
          </Pane>
          <Pane title="Last 10 jobs" count={Math.min(jobs.length, 10)}>
            {jobs.length ? (
              <HistoryTable jobs={jobs.slice(0, 10)} />
            ) : (
              <Message tone="note">
                No job ran on this runner in the recorded runs.
              </Message>
            )}
          </Pane>
        </>
      ) : null}
      {tab === 'setup' ? (
        <Pane title="Setup">
          <FactGrid
            dense
            items={[
              {
                name: 'Labels (runs-on)',
                value: ['self-hosted', ...r.labels].join(', '),
              },
              {
                name: 'Image',
                value:
                  kind === 'docker'
                    ? 'crsp/std/linux-base, layers node22, go1.27'
                    : kind === 'tart'
                      ? 'macos15-xcode16, layer xcode16.2'
                      : `${OS_WORD[m.os]} host, no image`,
              },
              {
                name: 'Image built',
                value:
                  kind === 'host' || kind === 'native'
                    ? 'not applicable'
                    : '2 days ago, version 3',
              },
              {
                name: 'Runner version',
                value: `${version}${h % 3 === 0 ? ', update available (0.1.29)' : ', up to date'}`,
              },
              {
                name: 'Registration',
                value: `Repository scope, GitHub runner id ${100000 + (h % 90000)}, group Default`,
              },
              { name: 'Registered', value: 'Yesterday 08:03' },
              {
                name: 'Service account',
                value: m.os === 'windows' ? 'NT SERVICE\\crsp-runner' : 'crsp-runner',
              },
              {
                name: 'Work folder',
                value: `${m.os === 'windows' ? 'D:\\crsp\\work' : '/var/crsp/work'}/${runner}, ${(2 + (h % 9)).toFixed(1)} GB`,
              },
              {
                name: 'Tool cache',
                value: `${m.os === 'windows' ? 'D:\\crsp\\tools' : '/var/crsp/tools'}, shared by the machine, ${4 + (h % 5)} GB`,
              },
              {
                name: 'Network',
                value: 'DNS from the host (1.1.1.1, 8.8.8.8), no proxy',
              },
              { name: 'Allowed repositories', value: 'Every repository that opted in' },
            ]}
          />
          <RunnerSettings machine={m.name} cleanDefault={cleanDefault} />
          <p className="p-fold-line">
            Mock values for the review; the real page reads them from the agent.
          </p>
        </Pane>
      ) : null}
      {tab === 'health' ? (
        <>
          <Table
            caption="Checks for this runner"
            columns={checkCols}
            rows={checks}
            rowKey={(c) => c.name}
          />
          <Pane title="Recommendations">
            <Recommendations items={adviceFor(jobs, 'runner', m)} />
          </Pane>
        </>
      ) : null}
      {tab === 'events' ? (
        <Table
          caption="Events of this runner, newest first"
          columns={eventCols}
          rows={events}
          rowKey={(e) => e.at + e.what}
        />
      ) : null}
      <ObjectActions
        label="Runner"
        name={runner}
        paused={phase === 'paused' || phase === 'drained'}
        onPause={() => setRunnerPhase(r.name, 'paused')}
        onResume={() => setRunnerPhase(r.name, 'online')}
        restartBusy={Boolean(s.busy[`restart-${r.name}`])}
        restarted={Boolean(s.fixed[`restart-${r.name}`])}
        onRestart={() =>
          runFix(`restart-${r.name}`, 1600, {
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc restarted ${runner} on ${m.name}.`,
            code: `runner.restart machine=${m.id} runner=${runner} actor=luis-mc`,
          })
        }
        removeBusy={phase === 'removing'}
        removed={phase === 'removed'}
        removePath={`${runnerPath(m.id, runner)}/remove`}
        lockedReason={row.state === 'offline' ? `${runner} is offline.` : undefined}
      />
    </Page>
  );
}
