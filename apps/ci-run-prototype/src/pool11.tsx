// LOOK198 (D303, D305, D306): the Pool area, the management screens. Machines (overall metrics, defaults with "Apply to
// all machines", the list with resource bars and each machine's runners, filters, setup issues), Runners (the same for
// runners, and a full page per runner), Pool configuration (modes with mock data: AWS is not built) and the extras of
// the machine page (history, recommendations). Shared parts only (CORE-1 to CORE-7); the data is demo data.
import { useState, useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ActionBar,
  Button,
  CheckRow,
  ChoiceField,
  Dialog,
  FactGrid,
  LinkButton,
  Message,
  Meter,
  NumberField,
  OrderList,
  Page,
  PageHeader,
  Pane,
  RowPressAction,
  SelectField,
  Status,
  SettingRow,
  SettingRows,
  Table,
  TextField,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import {
  MACHINES,
  clock,
  dur,
  machineById,
  machineStateAt,
  repoShort,
  runnerShort,
  type MachineDef,
  type RunnerDef,
} from './data';
import { usePoolProblems } from './elements9';
import { ProblemsPane } from './doctor214';
import {
  KIND_WORD,
  OS_WORD,
  SIZE_WORD,
  backendKind,
  isLiveJob,
  jobItems,
  jobsOnMachine,
  kindOf,
  metricsOf,
  sizeOf,
  type JobItem,
  type MachineKind,
  type MachineSize,
} from './ia11';
import { Live } from './pages5';
import { machineRows, type MachineRow } from './machines8';
import { machinePath } from './pool';
import { INSTALLERS_PATH, MACHINES_SETUP_PATH, machineSetup } from './places';
import { runnerPage } from './reporting11';
import { useSim } from './sim';
import { Bar } from './bars11';
import { SETTING_DEFS, renamePool, useStore } from './store';
import { SettingLine, isViewer } from './settings215';
import { SETTINGS_WORDS as SW } from './words';
import { FilterBar, useQueryFilters } from './filterbar';
import {
  MACHINES_DEFAULTS_PATH,
  MACHINES_ISSUES_PATH,
  MACHINES_PATH,
  RUNNERS_ADD_PATH,
  RUNNERS_ISSUES_PATH,
  RUNNERS_PATH,
} from './links';
import { PageTabs, usePageTab, type PageTab } from './pagetabs';
import { ADD_RUNNER_WORDS, TAB_WORDS, TOP_WORDS, issuesLabel } from './words';
import { fact } from './parts';

// ---------------------------------------------------------------------------------------------------------------
// What the person changed in this session (defaults, pool configuration); a tiny store, so it survives a page change

interface Memory {
  /** Setting key -> default value. */
  defaults: Record<string, string>;
  /** Setting key -> machine id -> the value the machine has. */
  machine: Record<string, Record<string, string>>;
  /** The last "apply to all" sentence. */
  said: string;
  mode: PoolMode;
  order: string[];
  awsBudget: number;
  ghBudget: number;
  ghImages: string[];
  wait: number;
  region: string;
  maxInstances: number;
  saved: boolean;
}

type PoolMode = 'mine' | 'aws' | 'github' | 'mix';

/** The settings every machine has a default for (D306). The value of a machine starts as the demo machine's own. */
interface DefaultDef {
  key: string;
  name: string;
  help: string;
  choices: readonly { value: string; label: string }[];
  initial: string;
  own: (m: MachineDef) => string;
}

export const DEFAULT_DEFS: readonly DefaultDef[] = [
  {
    key: 'cpu',
    name: 'CPU budget',
    help: 'The share of the CPU the jobs may use before crsp stops giving the machine new jobs.',
    choices: [50, 60, 70, 80].map((n) => ({ value: String(n), label: `${n}%` })),
    initial: '60',
    own: (m) => String(m.cpuBudget),
  },
  {
    key: 'mem',
    name: 'Memory budget',
    help: 'The share of the memory the jobs may use before crsp stops giving the machine new jobs.',
    choices: [75, 85, 90].map((n) => ({ value: String(n), label: `${n}%` })),
    initial: '85',
    own: (m) => String(m.memoryBudget),
  },
  {
    key: 'free',
    name: 'Keep free on disk',
    help: 'crsp cleans caches when less than this is free.',
    choices: [10, 20, 50].map((n) => ({ value: String(n), label: `${n} GB` })),
    initial: '20',
    own: (m) => (m.id === 'linuxsrv' ? '50' : m.id === 'rpi5' ? '10' : '20'),
  },
  {
    key: 'clean',
    name: 'Clean the workspace',
    help: 'When a runner wipes the folder a job worked in.',
    choices: [
      { value: 'every', label: 'After every job' },
      { value: 'idle', label: 'When the runner is idle' },
    ],
    initial: 'every',
    own: (m) => (m.id === 'macmini' ? 'idle' : 'every'),
  },
];

const POOL_ITEMS = [
  { id: 'mine', label: 'My machines' },
  { id: 'aws', label: 'AWS' },
  { id: 'github', label: 'GitHub-hosted runners' },
];

function initialMemory(): Memory {
  return {
    defaults: Object.fromEntries(DEFAULT_DEFS.map((d) => [d.key, d.initial])),
    machine: Object.fromEntries(
      DEFAULT_DEFS.map((d) => [
        d.key,
        Object.fromEntries(MACHINES.map((m) => [m.id, d.own(m)])),
      ]),
    ),
    said: '',
    mode: 'mine',
    order: POOL_ITEMS.map((i) => i.id),
    awsBudget: 150,
    ghBudget: 40,
    ghImages: ['ubuntu-latest', 'windows-latest'],
    wait: 5,
    region: 'eu-west-1',
    maxInstances: 4,
    saved: false,
  };
}

let memory: Memory = initialMemory();
const listeners = new Set<() => void>();
const patch = (p: Partial<Memory>) => {
  memory = { ...memory, ...p };
  for (const l of listeners) l();
};
const useMemory = (): Memory =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => memory,
  );

/** The pool default of a setting (LOOK203): the machine page shows it beside the machine's own value. */
export function usePoolDefault(key: string): { value: string; label: string } | null {
  const mem = useMemory();
  const d = DEFAULT_DEFS.find((x) => x.key === key);
  if (!d) return null;
  const value = mem.defaults[key] ?? d.initial;
  return { value, label: d.choices.find((c) => c.value === value)?.label ?? value };
}

// ---------------------------------------------------------------------------------------------------------------
// Default settings with "Apply to all machines" (D306)

function DefaultSettings() {
  const mem = useMemory();
  const [ask, setAsk] = useState<DefaultDef | null>(null);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const differing = (d: DefaultDef) =>
    MACHINES.filter((m) => mem.machine[d.key]?.[m.id] !== mem.defaults[d.key]);
  const apply = (d: DefaultDef, ids: readonly string[]) => {
    const v = mem.defaults[d.key] ?? d.initial;
    patch({
      machine: {
        ...mem.machine,
        [d.key]: {
          ...(mem.machine[d.key] ?? {}),
          ...Object.fromEntries(ids.map((id) => [id, v])),
        },
      },
      said: `${d.name} is now ${d.choices.find((c) => c.value === v)?.label ?? v} on ${ids.length} ${ids.length === 1 ? 'machine' : 'machines'}.`,
    });
  };
  const press = (d: DefaultDef) => {
    const diff = differing(d);
    if (diff.length === 0)
      return apply(
        d,
        MACHINES.map((m) => m.id),
      );
    setTicked(new Set(diff.map((m) => m.id)));
    setAsk(d);
  };
  const columns: Column<DefaultDef>[] = [
    {
      id: 'default',
      header: 'Default for every machine',
      grow: 2,
      cell: (d) => (
        <SelectField
          label={d.name}
          help={d.help}
          value={mem.defaults[d.key] ?? d.initial}
          onChange={(v) => patch({ defaults: { ...mem.defaults, [d.key]: v }, said: '' })}
          choices={d.choices}
        />
      ),
    },
    {
      id: 'same',
      header: 'Machines with this value',
      cell: (d) => `${MACHINES.length - differing(d).length} of ${MACHINES.length}`,
      sort: (d) => MACHINES.length - differing(d).length,
    },
    {
      id: 'apply',
      header: 'Apply',
      cell: (d) => (
        <RowPressAction
          label="Apply to all machines"
          name={d.name}
          press={{ onPress: () => press(d) }}
        />
      ),
    },
  ];
  return (
    <Pane title="Default settings" count={DEFAULT_DEFS.length}>
      <p className="p-fold-line">
        A machine keeps its own value until you apply the default. Apply asks first when
        some machines differ.
      </p>
      {mem.said ? <Message tone="note">{mem.said}</Message> : null}
      <Table
        caption="Default settings of every machine"
        columns={columns}
        rows={DEFAULT_DEFS}
        rowKey={(d) => d.key}
      />
      {ask ? (
        <Dialog
          title={`Apply ${ask.name} to all machines`}
          onClose={() => setAsk(null)}
          primary={{
            label: `Overwrite ${ticked.size} ${ticked.size === 1 ? 'machine' : 'machines'}`,
            kind: 'danger',
            disabled: ticked.size === 0,
            reason: 'Tick at least one machine.',
            onPress: () => {
              apply(
                ask,
                MACHINES.filter(
                  (m) =>
                    ticked.has(m.id) ||
                    mem.machine[ask.key]?.[m.id] === mem.defaults[ask.key],
                ).map((m) => m.id),
              );
              setAsk(null);
            },
          }}
        >
          <p>
            These machines have another value than the default{' '}
            {ask.choices.find((c) => c.value === mem.defaults[ask.key])?.label}. Tick the
            ones to overwrite; the others keep theirs.
          </p>
          {differing(ask).map((m) => (
            <CheckRow
              key={m.id}
              label={m.name}
              help={`Has ${ask.choices.find((c) => c.value === mem.machine[ask.key]?.[m.id])?.label ?? 'its own value'} now`}
              checked={ticked.has(m.id)}
              onChange={(on) =>
                setTicked((old) => {
                  const n = new Set(old);
                  if (on) n.add(m.id);
                  else n.delete(m.id);
                  return n;
                })
              }
            />
          ))}
        </Dialog>
      ) : null}
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Runners of a machine, as lines

export interface RunnerRow {
  m: MachineDef;
  r: RunnerDef;
  short: string;
  state: 'busy' | 'idle' | 'offline' | 'draining';
  kind: StatusKind;
  job: JobItem | undefined;
  cpu: number | undefined;
  mem: number | undefined;
  today: number;
}

export const RUNNER_STATE: Record<
  RunnerRow['state'],
  { kind: StatusKind; word: string }
> = {
  busy: { kind: 'running', word: 'busy' },
  idle: { kind: 'ok', word: 'idle' },
  draining: { kind: 'waiting', word: 'finishing' },
  offline: { kind: 'off', word: 'offline' },
};

export function runnerRows(t: number): RunnerRow[] {
  const items = jobItems(t);
  return MACHINES.flatMap((m) => {
    const ms = machineStateAt(m, t);
    return m.runners.map((r): RunnerRow => {
      const short = runnerShort(r.name, m.id);
      const job = items.find(
        (i) => i.job.machine === m.id && i.job.runner === short && i.state === 'running',
      );
      const state: RunnerRow['state'] =
        ms === 'offline'
          ? 'offline'
          : job
            ? 'busy'
            : ms === 'draining'
              ? 'draining'
              : 'idle';
      const series = job ? metricsOf(job.job) : undefined;
      return {
        m,
        r,
        short,
        state,
        kind: RUNNER_STATE[state].kind,
        job,
        cpu:
          state === 'offline'
            ? undefined
            : series
              ? (series.cpuSeries[Math.floor(t / 6) % series.cpuSeries.length] ??
                series.cpuAvg)
              : 2,
        mem: state === 'offline' ? undefined : series ? series.memPeak : 4,
        today: items.filter((i) => i.job.machine === m.id && i.job.runner === short)
          .length,
      };
    });
  });
}

function runnerColumns(withMachine: boolean): Column<RunnerRow>[] {
  return [
    {
      id: 'status',
      header: 'Status',
      cell: (r) => <Status {...RUNNER_STATE[r.state]} />,
      sort: (r) => r.state,
      line: 1,
    },
    {
      id: 'name',
      header: 'Runner',
      grow: 2,
      cell: (r) => (
        <Link className="ds-link" to={runnerPage(r.m.id, r.short)}>
          {r.short}
        </Link>
      ),
      sort: (r) => r.short,
      line: 1,
    },
    ...(withMachine
      ? [
          {
            id: 'machine',
            header: 'Machine',
            grow: 1,
            cell: (r: RunnerRow) => (
              <Link className="ds-link" to={machinePath(r.m.id)}>
                {r.m.name}
              </Link>
            ),
            sort: (r: RunnerRow) => r.m.name,
            line: 2 as const,
          },
        ]
      : []),
    {
      id: 'type',
      header: 'Type',
      cell: (r) => KIND_WORD[backendKind(r.r)],
      secondary: true,
    },
    {
      id: 'job',
      header: 'Running',
      grow: 2,
      cell: (r) => r.job?.job.name ?? 'nothing',
      line: 2,
    },
    {
      id: 'cpu',
      header: 'CPU',
      cell: (r) =>
        r.cpu === undefined ? (
          'no data'
        ) : (
          <Bar label={`CPU of ${r.short}`} value={r.cpu} />
        ),
      sort: (r) => r.cpu ?? -1,
      secondary: true,
    },
    {
      id: 'mem',
      header: 'Memory',
      cell: (r) =>
        r.mem === undefined ? (
          'no data'
        ) : (
          <Bar label={`Memory of ${r.short}`} value={r.mem} />
        ),
      sort: (r) => r.mem ?? -1,
      secondary: true,
    },
    {
      id: 'today',
      header: 'Jobs today',
      cell: (r) => String(r.today),
      sort: (r) => r.today,
      secondary: true,
    },
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Machines (D305)

type Os = '' | MachineDef['os'];

export function MachinesScreen() {
  const { t } = useSim();
  const s = useStore();
  const nav = useNavigate();
  const problems = usePoolProblems();
  const [fv, setFv] = useQueryFilters(['os', 'size', 'type']);
  const os = (fv.os ?? '') as Os;
  const size = (fv.size ?? '') as '' | MachineSize;
  const type = (fv.type ?? '') as '' | MachineKind;
  const all = machineRows(t, s);
  const rows = all.filter(
    (r) =>
      (!os || r.m.os === os) &&
      (!size || sizeOf(r.m) === size) &&
      (!type || kindOf(r.m) === type || r.m.runners.some((x) => backendKind(x) === type)),
  );
  const needs = all.filter((r) => r.kind !== 'ok').length;
  const issues = problems.filter((p) =>
    p.at?.some((x) => x.kind === 'machine' || x.kind === 'runner'),
  );
  const runnersByMachine = (id: string) => runnerRows(t).filter((r) => r.m.id === id);
  const cols: Column<MachineRow>[] = [
    {
      id: 'status',
      header: 'Status',
      cell: (r) => (
        <Status
          kind={r.kind}
          word={r.problem && r.state === 'online' ? 'needs a look' : r.state}
        />
      ),
      sort: (r) => (r.kind === 'ok' ? 1 : 0),
      line: 1,
    },
    {
      id: 'name',
      header: 'Machine',
      grow: 2,
      cell: (r) => (
        <Link className="ds-link" to={machinePath(r.m.id)}>
          {r.m.name}
        </Link>
      ),
      sort: (r) => r.m.name,
      line: 1,
    },
    {
      id: 'slots',
      header: 'Slots busy',
      cell: (r) => (
        <Meter
          label={`Slots busy on ${r.m.name}`}
          value={r.busy}
          max={r.total}
          cells={r.total > 6 ? 6 : r.total}
          text={`${r.busy} of ${r.total}`}
          warnAt={101}
        />
      ),
      sort: (r) => r.busy,
      line: 1,
    },
    {
      id: 'cpu',
      header: 'CPU',
      cell: (r) =>
        r.cpu === undefined ? (
          'no data'
        ) : (
          <Bar label={`CPU of ${r.m.name}`} value={r.cpu} />
        ),
      sort: (r) => r.cpu ?? -1,
      secondary: true,
    },
    {
      id: 'mem',
      header: 'Memory',
      cell: (r) =>
        r.mem === undefined ? (
          'no data'
        ) : (
          <Bar label={`Memory of ${r.m.name}`} value={r.mem} />
        ),
      sort: (r) => r.mem ?? -1,
      secondary: true,
    },
    {
      id: 'disk',
      header: 'Disk used',
      cell: (r) =>
        r.diskUsed === undefined ? (
          'no data'
        ) : (
          <Bar label={`Disk used on ${r.m.name}`} value={r.diskUsed} warnAt={80} />
        ),
      sort: (r) => r.diskUsed ?? -1,
      secondary: true,
    },
    { id: 'system', header: 'System', cell: (r) => OS_WORD[r.m.os], secondary: true },
    { id: 'version', header: 'Version', cell: (r) => r.version, secondary: true },
    { id: 'seen', header: 'Last seen', cell: (r) => r.seen, line: 2 },
  ];
  // LOOK216 (owner, 07 Dec): three tabs, each at its own address; no stat cards (the rows hold the numbers).
  const tabs: PageTab[] = [
    { id: 'list', label: TAB_WORDS.list, to: MACHINES_PATH },
    { id: 'defaults', label: TAB_WORDS.defaults, to: MACHINES_DEFAULTS_PATH },
    {
      id: 'issues',
      label: issuesLabel(issues.length),
      to: MACHINES_ISSUES_PATH,
      tone: issues.length ? 'problem' : undefined,
    },
  ];
  const tab = usePageTab(tabs);
  return (
    <Page>
      <PageHeader
        title="Machines"
        facts={[
          fact(all.length, TOP_WORDS.machines),
          fact(needs, TOP_WORDS.needLook, 'warning'),
        ]}
        live={{
          at: clock(t),
          text: `Live. Load and state update as the machines report (${clock(t)}).`,
        }}
      />
      <PageTabs label="Machines sections" tabs={tabs} />
      {tab === 'defaults' ? <DefaultSettings /> : null}
      {tab === 'issues' ? (
        <ProblemsPane
          problems={issues}
          title="Machine and runner setup issues"
          emptyText="No machine or runner has a setup issue."
        />
      ) : null}
      {tab === 'list' ? (
        <>
          <FilterBar
            label="All machines"
            filters={[
              {
                id: 'os',
                label: 'System',
                kind: 'chips',
                allLabel: 'Every system',
                value: os,
                options: (['windows', 'macos', 'linux'] as const).map((o) => ({
                  value: o,
                  label: OS_WORD[o],
                })),
              },
              {
                id: 'size',
                label: 'Size',
                allLabel: 'Every size',
                value: size,
                options: (['small', 'medium', 'large'] as const).map((o) => ({
                  value: o,
                  label: SIZE_WORD[o],
                })),
              },
              {
                id: 'type',
                label: 'Type',
                allLabel: 'Every type',
                value: type,
                options: (['docker', 'tart', 'host', 'native'] as const).map((o) => ({
                  value: o,
                  label: KIND_WORD[o],
                })),
              },
            ]}
            onChange={setFv}
            count={`${rows.length} ${rows.length === 1 ? 'machine' : 'machines'}`}
          />
          <Pane title="All machines" count={rows.length}>
            {rows.length === 0 ? (
              <Message tone="note">
                No machine matches. Choose Every system, size or type.
              </Message>
            ) : (
              <Table<MachineRow>
                caption="Every machine of the pool, problems first"
                columns={cols}
                rows={rows}
                rowKey={(r) => r.m.id}
                rowLabel={(r) => r.m.name}
                fold="lines"
                detail={{
                  label: 'Runners',
                  rowOpen: true,
                  render: (r) => (
                    <Table<RunnerRow>
                      caption={`Runners of ${r.m.name}`}
                      columns={runnerColumns(false)}
                      rows={runnersByMachine(r.m.id)}
                      rowKey={(x) => x.r.name}
                      rowLabel={(x) => x.short}
                    />
                  ),
                }}
              />
            )}
          </Pane>
          <ActionBar
            label="Machines"
            primary={
              <Button
                kind="primary"
                onPress={() => void nav(`${MACHINES_SETUP_PATH}/add`)}
              >
                Add a machine
              </Button>
            }
            secondary={
              <Button onPress={() => void nav(INSTALLERS_PATH)}>{SW.installers}</Button>
            }
          />
        </>
      ) : null}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Runners

export function RunnersScreen() {
  const { t } = useSim();
  const nav = useNavigate();
  const rows = runnerRows(t);
  const problems = usePoolProblems();
  const busy = rows.filter((r) => r.state === 'busy').length;
  const idle = rows.filter((r) => r.state === 'idle').length;
  const off = rows.filter((r) => r.state === 'offline' || r.state === 'draining').length;
  // LOOK216: the runner problems (a runner's own setup); a machine's problems stay on Machines > Issues.
  const issues = problems.filter((p) => p.at?.some((x) => x.kind === 'runner'));
  const tabs: PageTab[] = [
    { id: 'list', label: TAB_WORDS.list, to: RUNNERS_PATH },
    {
      id: 'issues',
      label: issuesLabel(issues.length),
      to: RUNNERS_ISSUES_PATH,
      tone: issues.length ? 'problem' : undefined,
    },
  ];
  const tab = usePageTab(tabs);
  const [fv, setFv] = useQueryFilters(['state', 'machine']);
  const state = (fv.state ?? '') as '' | RunnerRow['state'];
  const machine = fv.machine ?? '';
  const shown = rows.filter(
    (r) => (!state || r.state === state) && (!machine || r.m.id === machine),
  );
  return (
    <Page>
      <PageHeader
        title="Runners"
        facts={[
          fact(rows.length, TOP_WORDS.runners),
          fact(busy, TOP_WORDS.busy),
          fact(idle, TOP_WORDS.idle),
          ...(off ? [fact(off, TOP_WORDS.notTaking, 'warning')] : []),
        ]}
        live={{
          at: clock(t),
          text: `Live. State and load update as the runners report (${clock(t)}).`,
        }}
      />
      <PageTabs label="Runners sections" tabs={tabs} />
      {tab === 'issues' ? (
        <ProblemsPane
          problems={issues}
          title={TAB_WORDS.runnerIssues}
          emptyText={TAB_WORDS.runnerIssuesEmpty}
        />
      ) : (
        <>
          <FilterBar
            label="All runners"
            filters={[
              {
                id: 'state',
                label: 'State',
                kind: 'chips',
                allLabel: 'Every state',
                value: state,
                options: (['busy', 'idle', 'draining', 'offline'] as const).map((o) => ({
                  value: o,
                  label: RUNNER_STATE[o].word,
                })),
              },
              {
                id: 'machine',
                label: 'Machine',
                allLabel: 'Every machine',
                value: machine,
                options: MACHINES.map((m) => ({ value: m.id, label: m.name })),
              },
            ]}
            onChange={setFv}
            count={`${shown.length} ${shown.length === 1 ? 'runner' : 'runners'}`}
          />
          <Pane title="All runners" count={shown.length}>
            {rows.length === 0 ? (
              <Message tone="note">
                {ADD_RUNNER_WORDS.empty}{' '}
                <LinkButton to={RUNNERS_ADD_PATH}>{ADD_RUNNER_WORDS.add}</LinkButton>
              </Message>
            ) : (
              <Table<RunnerRow>
                caption="Every runner of the pool"
                columns={runnerColumns(true)}
                rows={shown}
                rowKey={(r) => r.r.name}
                rowLabel={(r) => `${r.short} on ${r.m.name}`}
                fold="lines"
              />
            )}
          </Pane>
          <ActionBar
            label="Runners"
            primary={
              <Button kind="primary" onPress={() => void nav(RUNNERS_ADD_PATH)}>
                {ADD_RUNNER_WORDS.add}
              </Button>
            }
          />
        </>
      )}
    </Page>
  );
}

/** What crsp would do to a machine or runner, from what it measured. */
interface Advice {
  key: string;
  what: string;
  why: string;
  to?: string;
  link?: string;
}

export function adviceFor(
  jobs: readonly JobItem[],
  where: 'machine' | 'runner',
  m: MachineDef,
): Advice[] {
  const done = jobs.filter((j) => !isLiveJob(j));
  const failed = done.filter((j) => j.state === 'failed').length;
  const wait = done.length ? done.reduce((n, j) => n + j.waited, 0) / done.length : 0;
  const cpu = done.length
    ? done.reduce((n, j) => n + metricsOf(j.job).cpuAvg, 0) / done.length
    : 0;
  const out: Advice[] = [];
  if (wait > 20)
    out.push({
      key: 'wait',
      what: where === 'machine' ? 'Add a runner' : 'Add a runner on this machine',
      why: `Jobs wait ${dur(wait)} on average for a runner here.`,
      to: machineSetup(m.id),
      link: 'Open the machine setup',
    });
  if (failed >= 2)
    out.push({
      key: 'fail',
      what: 'Look at the failed jobs',
      why: `${failed} of the last ${done.length} jobs failed here.`,
      to: '/jobs/history?result=failed',
      link: 'Open failed jobs',
    });
  if (cpu > 60)
    out.push({
      key: 'cpu',
      what: 'Lower the slots or move big jobs',
      why: `Jobs use ${Math.round(cpu)}% of the CPU on average, above the ${m.cpuBudget}% budget.`,
    });
  if (done.length === 0)
    out.push({
      key: 'idle',
      what: 'Remove it or give it work',
      why: 'No job ran here in the recorded runs.',
    });
  if (out.length === 0)
    out.push({
      key: 'ok',
      what: 'Nothing to change',
      why: `Jobs wait ${dur(wait)} on average and ${failed} of ${done.length} failed.`,
    });
  return out;
}

export function Recommendations({ items }: { items: readonly Advice[] }) {
  const columns: Column<Advice>[] = [
    { id: 'what', header: 'Recommendation', grow: 1, wrap: true, cell: (a) => a.what },
    { id: 'why', header: 'Why', grow: 2, wrap: true, cell: (a) => a.why },
    {
      id: 'open',
      header: 'Where',
      cell: (a) =>
        a.to ? (
          <Link className="ds-link" to={a.to}>
            {a.link}
          </Link>
        ) : (
          ''
        ),
    },
  ];
  return (
    <Table
      caption="Recommendations"
      columns={columns}
      rows={items}
      rowKey={(a) => a.key}
    />
  );
}

export function HistoryTable({ jobs }: { jobs: readonly JobItem[] }) {
  const columns: Column<JobItem>[] = [
    {
      id: 'status',
      header: 'Result',
      cell: (j) => (
        <Status
          kind={
            j.state === 'failed'
              ? 'failed'
              : j.state === 'passed'
                ? 'ok'
                : j.state === 'running'
                  ? 'running'
                  : j.state === 'waiting'
                    ? 'waiting'
                    : 'off'
          }
          word={j.state}
        />
      ),
    },
    {
      id: 'job',
      header: 'Job',
      grow: 2,
      cell: (j) => (
        <Link className="ds-link" to={`/jobs/${j.job.link}?job=${j.job.id}`}>
          {j.job.name}
        </Link>
      ),
      title: (j) => j.job.name,
    },
    {
      id: 'run',
      header: 'Run',
      cell: (j) => (
        <Link className="ds-link" to={`/runs/${j.run.id}`}>
          {repoShort(j.run.repo)} #{j.run.number} {j.run.title}
        </Link>
      ),
      title: (j) => `${j.run.title} · ${repoShort(j.run.repo)} #${j.run.number}`,
    },
    { id: 'wait', header: 'Waited', cell: (j) => dur(j.waited), sort: (j) => j.waited },
    { id: 'took', header: 'Took', cell: (j) => dur(j.ran), sort: (j) => j.ran },
  ];
  return (
    <Table
      caption="Jobs that ran here, newest first"
      columns={columns}
      rows={jobs}
      rowKey={(j) => j.job.id}
    />
  );
}

/** Under the machine page's own panes: its history and what crsp recommends. */
export function MachineExtras({
  id,
  part,
}: {
  id: string;
  /** One part only (a tab of the machine page); no part = both with the action bar. */
  part?: 'history' | 'advice';
}) {
  const { t } = useSim();
  const m = machineById(id);
  if (!m) return null;
  const jobs = jobsOnMachine(jobItems(t), id).slice(0, 12);
  const done = jobs.filter((j) => !isLiveJob(j));
  const ok = done.filter((j) => j.state === 'passed').length;
  return (
    <>
      {part === 'advice' ? null : (
        <Pane title="History" count={jobs.length}>
          <FactGrid
            dense
            items={[
              { name: 'Jobs in the recorded runs', value: String(jobs.length) },
              {
                name: 'Passed',
                value: done.length ? `${ok} of ${done.length}` : 'no finished job',
              },
              {
                name: 'Waited on average',
                value: done.length
                  ? dur(done.reduce((n, j) => n + j.waited, 0) / done.length)
                  : 'no data',
              },
            ]}
          />
          <HistoryTable jobs={jobs} />
        </Pane>
      )}
      {part === 'history' ? null : (
        <Pane title="Recommendations">
          <Recommendations items={adviceFor(jobs, 'machine', m)} />
        </Pane>
      )}
      {part ? null : (
        <ActionBar
          label="Machine"
          primary={
            <LinkButton kind="primary" to={machineSetup(m.id)}>
              Change {m.name}
            </LinkButton>
          }
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Pool configuration (mock data: AWS is not built)

const MODES: readonly { value: PoolMode; label: string; description: string }[] = [
  {
    value: 'mine',
    label: 'Only my machines',
    description: 'Every job runs on a machine you own.',
  },
  {
    value: 'aws',
    label: 'Only AWS',
    description: 'Every job runs on an AWS instance crsp starts and stops.',
  },
  {
    value: 'github',
    label: 'Only GitHub runners',
    description: 'Every job runs on a GitHub-hosted runner.',
  },
  {
    value: 'mix',
    label: 'Mix with priority order and budgets',
    description:
      "Jobs take the first source in your order that has room, until that source's budget is spent.",
  },
];

const GH_IMAGES = [
  { id: 'ubuntu-latest', help: 'Linux, 4 cores' },
  { id: 'windows-latest', help: 'Windows, 4 cores' },
  { id: 'macos-latest', help: 'macOS, 3 cores' },
  { id: 'ubuntu-latest-8-cores', help: 'Larger Linux, billed per minute' },
  { id: 'windows-latest-8-cores', help: 'Larger Windows, billed per minute' },
] as const;

/** LOOK215 (owner, 07 Dec): the pool-wide values that left Settings, as SettingRows; each lives here only. */
function PoolSettingsPane() {
  const s = useStore();
  const [name, setName] = useState(s.poolName);
  const defs = SETTING_DEFS.filter((d) => d.group === 'Setup' && d.key !== 'cloud');
  return (
    <Pane title={SW.poolTitle} count={defs.length + 1}>
      <SettingRows>
        <SettingRow
          name={SW.poolName}
          scope={SW.scope}
          defaultText="crsp-home"
          same={s.poolName === 'crsp-home'}
          locked={isViewer() ? SW.viewer : undefined}
          onUseDefault={() => {
            renamePool('crsp-home');
            setName('crsp-home');
          }}
          control={
            <>
              <TextField
                label={SW.poolName}
                value={name}
                onChange={setName}
                width="short"
                readOnly={isViewer()}
              />
              <Button
                disabled={isViewer() || name.trim() === s.poolName || !name.trim()}
                reason={isViewer() ? SW.viewer : SW.renameReason}
                reasonQuiet
                onPress={() => renamePool(name)}
              >
                {SW.rename}
              </Button>
            </>
          }
        />
        {defs.map((d) => (
          <SettingLine key={d.key} d={d} values={s.settings} />
        ))}
      </SettingRows>
    </Pane>
  );
}

export function PoolConfigScreen() {
  const mem = useMemory();
  const spent = 62;
  const uses = mem.mode === 'mix' || mem.mode === 'aws';
  return (
    <Page>
      <PageHeader
        title="Pool configuration"
        lead="Where the jobs of your repositories run. These screens show mock data: AWS is not built yet, so nothing is created or charged."
      />
      <PoolSettingsPane />
      <Pane title="Mode" count={4}>
        <ChoiceField
          label="Where jobs run"
          value={mem.mode}
          onChange={(v) => patch({ mode: v as PoolMode, saved: false })}
          choices={MODES}
        />
      </Pane>
      {mem.mode === 'mine' || mem.mode === 'mix' ? (
        <Pane title="My machines">
          <FactGrid
            dense
            items={[
              { name: 'Machines', value: `${MACHINES.length}` },
              { name: 'Slots', value: `${MACHINES.reduce((n, m) => n + m.slots, 0)}` },
              {
                name: 'Manage',
                value: (
                  <Link className="ds-link" to="/pool/machines">
                    Open Machines
                  </Link>
                ),
              },
            ]}
          />
        </Pane>
      ) : null}
      {uses ? (
        <Pane title="AWS">
          <Message tone="note">
            AWS is not built yet. The values below are mock data; Save keeps them in this
            session only.
          </Message>
          <SelectField
            label="Region"
            value={mem.region}
            onChange={(v) => patch({ region: v, saved: false })}
            choices={[
              { value: 'eu-west-1', label: 'Europe (Ireland)' },
              { value: 'eu-central-1', label: 'Europe (Frankfurt)' },
              { value: 'us-east-1', label: 'US East (Virginia)' },
            ]}
          />
          <NumberField
            label="Most instances at once"
            value={mem.maxInstances}
            min={1}
            max={20}
            onChange={(v) => patch({ maxInstances: v, saved: false })}
          />
          <NumberField
            label="Monthly budget"
            unit="USD"
            value={mem.awsBudget}
            min={0}
            max={5000}
            onChange={(v) => patch({ awsBudget: v, saved: false })}
            help="When it is spent, jobs skip AWS and go to the next source in the order."
          />
          <Meter
            label="Spent this month"
            value={spent}
            max={Math.max(1, mem.awsBudget)}
            text={`$${spent} of $${mem.awsBudget}`}
            cells={10}
          />
        </Pane>
      ) : null}
      {mem.mode === 'github' || mem.mode === 'mix' ? (
        <Pane title="GitHub-hosted runners">
          <Message tone="note">
            GitHub bills the paid minutes, not crsp. crsp stops sending jobs to
            GitHub-hosted runners when the paid limit is spent.
          </Message>
          {GH_IMAGES.map((i) => (
            <CheckRow
              key={i.id}
              label={i.id}
              help={i.help}
              checked={mem.ghImages.includes(i.id)}
              onChange={(on) =>
                patch({
                  ghImages: on
                    ? [...mem.ghImages, i.id]
                    : mem.ghImages.filter((x) => x !== i.id),
                  saved: false,
                })
              }
            />
          ))}
          <Meter
            label="Free minutes used this month"
            value={412}
            max={2000}
            text="412 of 2,000"
            cells={10}
          />
          <NumberField
            label="Paid limit"
            unit="USD per month"
            value={mem.ghBudget}
            min={0}
            max={5000}
            onChange={(v) => patch({ ghBudget: v, saved: false })}
            help="When it is spent, jobs skip GitHub-hosted runners and go to the next source."
          />
          <Meter
            label="Paid spent this month"
            value={9}
            max={Math.max(1, mem.ghBudget)}
            text={`$9 of $${mem.ghBudget}`}
            cells={10}
          />
          <FactGrid
            dense
            items={[
              { name: 'Linux minute counts as', value: '1x' },
              { name: 'Windows minute counts as', value: '2x' },
              { name: 'macOS minute counts as', value: '10x' },
            ]}
          />
        </Pane>
      ) : null}
      {mem.mode === 'mix' ? (
        <Pane title="Priority order">
          <OrderList
            label="Priority order of the sources"
            items={POOL_ITEMS}
            value={mem.order}
            onChange={(v) => patch({ order: v, saved: false })}
          />
          <NumberField
            label="Wait before a job moves to the next source"
            unit="min"
            value={mem.wait}
            min={1}
            max={60}
            onChange={(v) => patch({ wait: v, saved: false })}
          />
        </Pane>
      ) : null}
      <ActionBar
        label="Pool configuration"
        status={mem.saved ? 'Saved' : 'Not saved yet'}
        primary={
          <Button
            kind="primary"
            disabled={mem.saved}
            reason="Nothing changed"
            onPress={() => patch({ saved: true })}
          >
            Save
          </Button>
        }
      />
    </Page>
  );
}

export { runnerPage };
