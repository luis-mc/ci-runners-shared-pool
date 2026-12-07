// LOOK122: Setup, round 2. Setup > Machines > a machine shows its runners and how they are made and managed; Runners,
// Images and caches, Size and backends are real pages; adding a repository asks per repository how runs-on changes
// (D172); a repository's page checks the crsp App's read permission live (D171).
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
  Card,
  CardGrid,
  Meter,
  ChoiceField,
  CheckRow,
  ExternalButton,
  NameField,
  CodeBlock,
  FactGrid,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  Segmented,
  Status,
  Switch,
  Table,
  Tabs,
  TextField,
  checkName,
  defaultMachineName,
  defaultRunnerBase,
  uniqueNames,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import {
  JOBS,
  MACHINES,
  REPOS,
  RUNS,
  clock,
  jobAt,
  machineLoadAt,
  machineStateAt,
  machineWindowAt,
  repoShort,
  runnerShort,
  type MachineDef,
  type MachineState,
  type RunnerDef,
} from './data';
import { Live, repoJobs, repoPath, repoStateAt, runsOnLine } from './pages5';
import { JobRow } from './parts';
import { ProblemsPane, problemsAt, type Problem } from './doctor214';
import {
  NotFoundScreen,
  RunnersItUses,
  WORKFLOW_ADVICE,
  WorkflowAdvice,
  machineProblems,
  problemsOn,
} from './elements9';
import { REPOSITORIES_PATH, runnerPath, type Place } from './places';
import { MACHINES_PATH as MACHINES_LIST_PATH } from './links';
import { setupCrumbs, usePageCrumbs } from './crumbs207';
import { useSim } from './sim';
import { ObjectActions } from './objectactions';
import { ADD_RUNNER_WORDS, MACHINE_NAME_WORDS, NAME_FIELD_WORDS } from './words';
import {
  addMachine,
  addRepo,
  addRunners,
  flip,
  mergePr,
  openPrFor,
  setHow,
  runFix,
  setRunnerPhase,
  useStore,
  type RunnerPhase,
  type Store,
} from './store';
import { DisksPane, JobsOverTimePane, MachineFactsPane, StatsPane } from './machine7';
import { MachineExtras } from './pool11';
import { machineHealthAt } from './store';
import {
  DemandPane,
  LiveExtras,
  MachineLimitsPane,
  MachineProblems,
  MachineSlotLines,
  RepairRow,
  RepoOffPane,
  RepoRulesPane,
  JobSizesPane,
  RolloutPane,
  StuckPane,
  hasProblem,
} from './setup8';

const MAX_RUNNERS = 8;
export const machineSetupPath = (id: string) => `/pool/configuration/machines/${id}`;

/** The state of a machine now: the clock's, unless the person fixed it in Doctor (a fix `m-<id>` or `drain-<id>`). */
export function effState(m: MachineDef, t: number, s: Store): MachineState {
  const st = machineStateAt(m, t);
  if (st === 'offline' && s.fixed[`m-${m.id}`]) return 'online';
  if (st === 'draining' && s.fixed[`drain-${m.id}`]) return 'online';
  return st;
}

export const NEW_REPOS = [
  'luis-mc/notes-sync',
  'luis-mc/garden-planner',
  'luis-mc/recipe-box',
] as const;
const NEW_LABELS = ['crsp-pool', 'linux', 'x64'] as const;
const WORKFLOW_LINE = 14;

/** Repository state of any repository: one the person added has no job yet. */
export function repoState6(repo: string, t: number, s: Store) {
  const base = repoStateAt(repo, t);
  const r = s.repos[repo];
  if (r?.added && base.jobs === 0) {
    const waitsPr = r.how === 'pr' && r.pr && r.pr.phase !== 'merged';
    return {
      ...base,
      kind: (waitsPr ? 'waiting' : 'info') as StatusKind,
      word: waitsPr ? 'pull request open' : 'ready',
      missing: waitsPr
        ? `Merge pull request #${r.pr?.n} so its jobs ask for the pool.`
        : r.how === 'self'
          ? 'Change runs-on in the workflow, then push.'
          : 'Waits for its first job.',
    };
  }
  return base;
}

// ---------------------------------------------------------------------------------------------------------------
// Runners (shared by the machine page and the Runners page)

const PHASE: Record<RunnerPhase, { kind: StatusKind; word: string }> = {
  creating: { kind: 'waiting', word: 'creating' },
  registering: { kind: 'waiting', word: 'registering with GitHub' },
  online: { kind: 'ok', word: 'online' },
  paused: { kind: 'off', word: 'paused' },
  draining: { kind: 'waiting', word: 'draining' },
  drained: { kind: 'off', word: 'drained' },
  removing: { kind: 'waiting', word: 'removing' },
  removed: { kind: 'off', word: 'removed' },
};

interface RunnerRowData {
  name: string;
  backend: string;
  labels: readonly string[];
  note: string;
  phase: RunnerPhase;
}

export function runnersOf(m: MachineDef, s: Store): RunnerRowData[] {
  const own = m.runners.map((r: RunnerDef) => ({
    name: r.name,
    backend: r.backend,
    labels: r.labels,
    note: r.note,
    phase: s.runners[r.name] ?? ('online' as RunnerPhase),
  }));
  const added = s.added
    .filter((r) => r.machineId === m.id)
    .map((r) => ({
      name: r.name,
      backend: m.runners[0]?.backend ?? 'container',
      labels: r.labels,
      note: 'Created by crsp just now',
      phase: r.phase,
    }));
  return [...own, ...added].filter((r) => r.phase !== 'removed');
}

function RunnerRow({
  m,
  r,
  t,
  s,
  problem,
}: {
  m: MachineDef;
  r: RunnerRowData;
  t: number;
  s: Store;
  problem?: Problem | undefined;
}) {
  const [confirm, setConfirm] = useState(false);
  const machineOff = effState(m, t, s) === 'offline';
  const job = JOBS.find((j) => j.runner === r.name && jobAt(j, t).state === 'running');
  const p =
    machineOff && r.phase === 'online'
      ? { kind: 'failed' as StatusKind, word: 'offline' }
      : PHASE[r.phase];
  const word =
    r.phase === 'online' && !machineOff ? (job ? `busy: ${job.name}` : 'idle') : p.word;
  const kind: StatusKind = problem
    ? 'failed'
    : r.phase === 'online' && !machineOff
      ? job
        ? 'running'
        : 'ok'
      : p.kind;
  const transient =
    r.phase === 'creating' || r.phase === 'registering' || r.phase === 'removing';
  return (
    <li className="p-row">
      <span className="p-row__main">
        <Status kind={kind} word={problem ? 'Needs you' : word} />{' '}
        <Link className="ds-link" to={runnerPath(m.id, runnerShort(r.name, m.id))}>
          {runnerShort(r.name, m.id)}
        </Link>
        <span className="p-sub">
          {r.backend}, labels {r.labels.join(', ')}.{' '}
          {problem ? problem.title : `${r.note}.`}
        </span>
      </span>
      <span className="p-row__act">
        {confirm ? (
          <>
            <span>Remove {runnerShort(r.name, m.id)}?</span>
            <Button
              kind="danger"
              onPress={() => {
                setConfirm(false);
                setRunnerPhase(r.name, 'removing');
              }}
            >
              Remove
            </Button>
            <Button onPress={() => setConfirm(false)}>Cancel</Button>
          </>
        ) : (
          <>
            {r.phase === 'paused' || r.phase === 'drained' ? (
              <Button onPress={() => setRunnerPhase(r.name, 'online')}>Resume</Button>
            ) : (
              <Button
                disabled={transient}
                onPress={() => setRunnerPhase(r.name, 'paused')}
              >
                Pause
              </Button>
            )}
            <Button
              disabled={transient || r.phase === 'draining' || r.phase === 'drained'}
              onPress={() => setRunnerPhase(r.name, 'draining')}
            >
              Drain
            </Button>
            <Button disabled={transient} onPress={() => setConfirm(true)}>
              Remove
            </Button>
          </>
        )}
      </span>
    </li>
  );
}

type Count = '1' | '2' | '3' | '4';
type Size = 'small' | 'medium' | 'large';

const TYPE_WORD: Record<string, string> = {
  container: 'docker',
  'tart-vm': 'tart',
  host: 'host',
  native: 'native',
};

/** The runner names that exist in the pool, without the GitHub number at the end: a new name must differ. */
function runnerNamesTaken(s: Store): string[] {
  return [
    ...MACHINES.flatMap((m) => m.runners.map((r) => r.name)),
    ...s.added.map((r) => r.name),
  ].map((n) => n.replace(/-r\d+$/, ''));
}

/** Room for more runners on a machine: it takes at most MAX_RUNNERS. */
const roomOn = (m: MachineDef, s: Store) =>
  Math.max(0, MAX_RUNNERS - runnersOf(m, s).length);

/**
 * The one Add runners part (LOOK219, 4b): on a machine's page it is fixed to that machine (`m`); on the Runners page
 * it starts with the machine picker, machines that can take more runners first. Then the count, the size, the name
 * (shared NameField, D356) and the labels.
 */
export function AddRunners({
  m: fixed,
  embedded = false,
  first,
}: {
  /** The machine of the page; without it the person picks one. */
  m?: MachineDef;
  /** Inside a page that has its own bar: the Add button sits in the pane. */
  embedded?: boolean;
  /** The machine to start on (an address names it). */
  first?: string | undefined;
}) {
  const s = useStore();
  const order = [...MACHINES].sort(
    (a, b) =>
      Number(roomOn(b, s) > 0) - Number(roomOn(a, s) > 0) || roomOn(b, s) - roomOn(a, s),
  );
  const [pick, setPick] = useState<string>(
    (MACHINES.find((x) => x.id === first) ?? order[0])?.id ?? '',
  );
  const m = fixed ?? MACHINES.find((x) => x.id === pick) ?? (order[0] as MachineDef);
  return (
    <>
      {fixed ? null : (
        <Pane title={`1. ${ADD_RUNNER_WORDS.machine}`}>
          <ChoiceField
            label={ADD_RUNNER_WORDS.machine}
            value={m.id}
            onChange={setPick}
            choices={order.map((x) => ({
              value: x.id,
              label: x.name,
              description: `${x.osLabel}, ${ADD_RUNNER_WORDS.roomOn(roomOn(x, s))}, ${ADD_RUNNER_WORDS.slotsOn(x.slots)}.`,
              ...(roomOn(x, s) === 0
                ? { disabledReason: ADD_RUNNER_WORDS.machineFull }
                : {}),
            }))}
          />
        </Pane>
      )}
      <AddRunnersForm key={m.id} m={m} embedded={embedded} step={fixed ? '' : '2. '} />
    </>
  );
}

function AddRunnersForm({
  m,
  embedded,
  step,
}: {
  m: MachineDef;
  embedded: boolean;
  step: string;
}) {
  const s = useStore();
  const all = [
    ...new Set([
      ...m.runners.flatMap((r) => r.labels),
      ...(m.os === 'linux' && m.arch === 'amd64' ? ['gpu'] : []),
    ]),
  ];
  const base = m.runners[0]?.labels ?? [];
  const types = [...new Set(m.runners.map((r) => TYPE_WORD[r.backend] ?? 'docker'))];
  const [n, setN] = useState<Count>('1');
  const [size, setSize] = useState<Size>('medium');
  const [type, setType] = useState<string>(types[0] ?? 'docker');
  const [labels, setLabels] = useState<readonly string[]>(base);
  const [name, setName] = useState('');
  const [made, setMade] = useState<readonly string[]>([]);
  const room = roomOn(m, s);
  const over = Number(n) > room;
  const taken = runnerNamesTaken(s);
  const stem = defaultRunnerBase(m.name, m.os, type, size);
  const defaults = uniqueNames(stem, Number(n), taken, true);
  const typed = checkName(name, taken, true);
  const names =
    name === defaults[0] || typed.empty
      ? defaults
      : uniqueNames(typed.name, Number(n), taken, false);
  const sizeLabel = size === 'medium' ? [] : [`size-${size}`];
  const mine = s.added.filter((r) => made.includes(r.name.replace(/-r\d+$/, '')));
  return (
    <>
      <Pane title={`${step}${ADD_RUNNER_WORDS.title}`}>
        <p className="p-fold-line">
          Room for {room} more on {m.name}. A machine takes at most {MAX_RUNNERS} runners;
          its {m.slots} slots decide how many jobs run at once.
        </p>
        <Segmented<Count>
          label={ADD_RUNNER_WORDS.count}
          allLabel={null}
          value={n}
          onChange={(v) => v && setN(v)}
          options={[
            { value: '1', label: '1 runner' },
            { value: '2', label: '2 runners' },
            { value: '3', label: '3 runners' },
            { value: '4', label: '4 runners' },
          ]}
        />
        <Segmented<Size>
          label={ADD_RUNNER_WORDS.size}
          allLabel={null}
          value={size}
          onChange={(v) => v && setSize(v)}
          options={[
            { value: 'small', label: 'Small' },
            { value: 'medium', label: 'Medium' },
            { value: 'large', label: 'Large' },
          ]}
        />
        {types.length > 1 ? (
          <Segmented<string>
            label={ADD_RUNNER_WORDS.type}
            allLabel={null}
            value={type}
            onChange={(v) => v && setType(v)}
            options={types.map((x) => ({ value: x, label: x }))}
          />
        ) : null}
        <NameField
          label={Number(n) === 1 ? ADD_RUNNER_WORDS.nameOne : ADD_RUNNER_WORDS.nameFirst}
          help={ADD_RUNNER_WORDS.nameHelp}
          value={name}
          onChange={setName}
          defaultName={defaults[0] ?? stem}
          taken={taken}
          strict
          preview={names}
          labels={NAME_FIELD_WORDS}
        />
        {all.map((l) => (
          <CheckRow
            key={l}
            label={l}
            checked={labels.includes(l)}
            onChange={(on) =>
              setLabels(on ? [...labels, l] : labels.filter((x) => x !== l))
            }
            help={l === 'gpu' ? 'Only jobs that ask for gpu use it.' : undefined}
          />
        ))}
        {mine.length ? (
          <ul className="p-plain" aria-live="polite">
            {mine.map((r) => (
              <li key={r.name}>
                <Status
                  kind={r.phase === 'online' ? 'ok' : 'waiting'}
                  word={PHASE[r.phase].word}
                />{' '}
                {runnerShort(r.name, m.id)}
              </li>
            ))}
          </ul>
        ) : null}
        {mine.length ? (
          <p className="p-fold-line">
            <Link className="ds-link" to={machineSetupPath(m.id)}>
              {ADD_RUNNER_WORDS.seeIt}
            </Link>
          </p>
        ) : null}
      </Pane>
      <ActionBar
        label={ADD_RUNNER_WORDS.title}
        sticky={!embedded}
        status={`${names.length} ${names.length === 1 ? 'runner' : 'runners'} on ${m.name}`}
        primary={
          <Button
            kind="primary"
            disabled={over || labels.length === 0 || typed.empty}
            reason={
              over
                ? `Only ${room} more fit on this machine.`
                : labels.length === 0
                  ? 'Pick at least one label.'
                  : typed.empty
                    ? 'Give the runner a name.'
                    : undefined
            }
            onPress={() => {
              addRunners(m.id, Number(n), [...labels, ...sizeLabel], names);
              setMade(names.map((x) => x));
            }}
          >
            {`Create ${n} runner${n === '1' ? '' : 's'}`}
          </Button>
        }
      />
    </>
  );
}

/** Setup > Runners > Add runners: the shared part with the machine picker first. */
export function AddRunnersScreen() {
  const [q] = useSearchParams();
  return (
    <Page>
      <PageHeader title={ADD_RUNNER_WORDS.title} lead={ADD_RUNNER_WORDS.lead} />
      <AddRunners first={q.get('machine') ?? undefined} />
    </Page>
  );
}

/** LOOK199: one page for a machine: what runs on it and its load beside the settings that change them. */
export function MachineSetupScreen() {
  const { t } = useSim();
  const s = useStore();
  const { id = '' } = useParams();
  const [q, setQ] = useSearchParams();
  const problems = problemsAt(t, s);
  const m = MACHINES.find((x) => x.id === id);
  usePageCrumbs(m ? setupCrumbs('Machines', MACHINES_LIST_PATH, m.name) : null);
  if (!m) return <NotFoundScreen />;
  const rows = runnersOf(m, s);
  const state = effState(m, t, s);
  const load = machineLoadAt(m, t);
  const win = machineWindowAt(m, t);
  const health = machineHealthAt(m.id, t, s);
  const mine = machineProblems(problems, m.id);
  const own = mine.filter((p) => p.at?.some((x) => x.kind === 'machine'));
  const runnerProblem = (name: string) =>
    mine.find((p) =>
      p.at?.some((x) => x.kind === 'runner' && x.runner === runnerShort(name, m.id)),
    );
  const aside = mine
    .flatMap((p) => p.at ?? [])
    .filter(
      (x): x is Extract<Place, { kind: 'runner' }> =>
        x.kind === 'runner' &&
        x.machine === m.id &&
        !rows.some((r) => runnerShort(r.name, m.id) === x.runner),
    );
  const jobs = JOBS.filter((d) => d.machine === m.id).map((d) => jobAt(d, t));
  const here = jobs.filter((j) => j.state === 'running');
  const waits = jobs.filter((j) => j.state === 'waiting');
  const stopped = Boolean(s.flags[`stop-${m.id}`]);
  const nRunner = mine.length - own.length;
  const tab = (MACHINE_TABS.find((x) => x.id === q.get('tab'))?.id ??
    'overview') as string;
  return (
    <Page>
      <PageHeader
        title={m.name}
        lead={`${m.host}. ${state === 'online' ? (stopped ? 'Stopped for new jobs.' : 'Takes jobs.') : `${state}${win ? `: ${win.why}` : ''}`}. ${rows.length} runners, ${m.slots} slots (${load.busy} busy), memory ${load.memory}%, CPU ${load.cpu}%.${own.length ? ` ${own.length} ${own.length === 1 ? 'problem' : 'problems'} on the machine.` : ''}${nRunner ? ` ${nRunner} on a runner.` : ''} Live at ${clock(t)}.`}
      />
      <ProblemsPane problems={mine} />
      <Tabs
        label={`${m.name} sections`}
        tabs={MACHINE_TABS}
        current={tab}
        onChange={(id) => setQ(id === 'overview' ? {} : { tab: id }, { replace: true })}
      />
      {tab === 'overview' ? (
        <>
          <Pane title="Load now">
            <div className="p-meters">
              <Meter
                label="Memory"
                value={load.memory}
                text={`${load.memory}% of ${m.memoryBudget}% budget`}
                budget={m.memoryBudget}
              />
              <Meter
                label="CPU"
                value={load.cpu}
                text={`${load.cpu}% of ${m.cpuBudget}% budget`}
                budget={m.cpuBudget}
              />
              <Meter
                label="Runners"
                value={load.busy}
                max={m.runners.length}
                text={`Runners ${load.busy} of ${m.runners.length} busy`}
              />
            </div>
            <MachineFactsPane
              m={m}
              h={health}
              statusWord={
                state === 'online' ? 'online' : `${state}${win ? `: ${win.why}` : ''}`
              }
            />
          </Pane>
          <StatsPane m={m} t={t} />
        </>
      ) : null}
      {tab === 'runners' ? (
        <CardGrid columns={2}>
          <Card title="Runners" count={rows.length + aside.length}>
            <ul className="p-plain">
              {rows.map((r) => (
                <RunnerRow
                  key={r.name}
                  m={m}
                  r={r}
                  t={t}
                  s={s}
                  problem={runnerProblem(r.name)}
                />
              ))}
              {aside.map((x) => {
                const p = mine.find((y) =>
                  y.at?.some((z) => z.kind === 'runner' && z.runner === x.runner),
                );
                return (
                  <li key={x.runner} className="p-row">
                    <span className="p-row__main">
                      <Status kind="failed" word="Needs you" />{' '}
                      <Link className="ds-link" to={runnerPath(m.id, x.runner)}>
                        {x.runner}
                      </Link>
                      <span className="p-sub">{p?.title}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
          <AddRunners m={m} embedded />
        </CardGrid>
      ) : null}
      {tab === 'jobs' ? (
        <>
          <Card title="Running and waiting here" count={here.length + waits.length}>
            {here.length + waits.length ? (
              <ul className="p-jobs">
                {[...here, ...waits].map((j) => (
                  <JobRow key={j.def.id} job={j} showRun onMachine />
                ))}
              </ul>
            ) : (
              <p className="p-empty">
                {state === 'offline'
                  ? 'The machine is offline.'
                  : 'Nothing runs here now.'}
              </p>
            )}
          </Card>
          <JobsOverTimePane m={m} t={t} />
          <MachineExtras id={m.id} part="history" />
        </>
      ) : null}
      {tab === 'settings' ? <MachineLimitsPane m={m} /> : null}
      {tab === 'health' ? (
        <>
          <MachineProblems m={m} state={state} s={s} t={t} />
          <CardGrid columns={2}>
            <DisksPane h={health} />
            <MachineExtras id={m.id} part="advice" />
          </CardGrid>
        </>
      ) : null}
      <ObjectActions
        label="Machine"
        name={m.name}
        paused={stopped}
        pauseBusy={Boolean(s.busy[`stop-${m.id}`])}
        onPause={() =>
          flip(`stop-${m.id}`, true, 900, {
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc paused new jobs on ${m.name}.`,
            code: `machine.stop machine=${m.id} actor=luis-mc`,
          })
        }
        onResume={() =>
          flip(`stop-${m.id}`, false, 900, {
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc resumed new jobs on ${m.name}.`,
            code: `machine.resume machine=${m.id} actor=luis-mc`,
          })
        }
        restartBusy={Boolean(s.busy[`restart-${m.id}`])}
        restarted={Boolean(s.fixed[`restart-${m.id}`])}
        onRestart={() =>
          runFix(`restart-${m.id}`, 1600, {
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc restarted the crsp service on ${m.name}.`,
            code: `machine.restart_service machine=${m.id} actor=luis-mc`,
          })
        }
        removeBusy={Boolean(s.busy[`gone-${m.id}`])}
        removed={Boolean(s.flags[`gone-${m.id}`])}
        onRemove={() =>
          flip(`gone-${m.id}`, true, 1600, {
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc removed ${m.name} from the pool.`,
            code: `machine.remove machine=${m.id} actor=luis-mc`,
          })
        }
        lockedReason={state === 'offline' ? `${m.name} is offline.` : undefined}
      />
    </Page>
  );
}

const MACHINE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'runners', label: 'Runners' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'settings', label: 'Settings' },
  { id: 'health', label: 'Health' },
] as const;

/** Setup > Size and backends. */
export function SizesScreen() {
  const [on, setOn] = useState({ docker: true, tart: true, host: true, native: true });
  const sizes = [
    { size: 'small', cpu: '1 CPU', mem: '2 GB', use: 'Lint, small tests' },
    { size: 'medium', cpu: '2 CPU', mem: '4 GB', use: 'Most builds (the default)' },
    { size: 'large', cpu: '4 CPU', mem: '8 GB', use: 'End-to-end tests, bundling' },
    { size: 'xl', cpu: '8 CPU', mem: '16 GB', use: 'Xcode and Windows builds' },
  ];
  type Size = (typeof sizes)[number];
  const cols: Column<Size>[] = [
    { id: 'size', header: 'Size', cell: (r) => <code>{`size-${r.size}`}</code> },
    { id: 'cpu', header: 'CPU', cell: (r) => r.cpu },
    { id: 'mem', header: 'Memory', cell: (r) => r.mem },
    { id: 'use', header: 'Good for', cell: (r) => r.use },
  ];
  const backends = [
    ['docker', 'Docker containers', 'Linux jobs, cleaned before each job'],
    ['tart', 'Tart VMs', 'macOS jobs, 2 at a time (an Apple limit)'],
    [
      'host',
      'Host runners',
      'Runs straight on the machine; use for trusted repositories',
    ],
    ['native', 'Native Windows', 'Windows services, no containers'],
  ] as const;
  return (
    <Page>
      <PageHeader
        title="Size and backends"
        lead="A job asks for a size with a label. A backend is how a runner is isolated. Each switch saves at once."
      />
      <div className="p-two">
        <Pane title="Sizes" count={sizes.length}>
          <Table<Size>
            caption="Job sizes"
            columns={cols}
            rows={sizes}
            rowKey={(r) => r.size}
          />
          <p className="p-fold-line">
            Add the label to runs-on, for example{' '}
            <code>runs-on: [self-hosted, crsp-pool, linux, x64, size-large]</code>.
          </p>
        </Pane>
        <Pane title="Backends allowed" count={4}>
          <ul className="p-plain">
            {backends.map(([k, name, why]) => (
              <li key={k} className="p-row">
                <span className="p-row__main">
                  <b>{name}</b>
                  <span className="p-sub">{why}</span>
                </span>
                <span className="p-row__act">
                  <Switch
                    label={name}
                    on={on[k]}
                    onChange={(v) => setOn((x) => ({ ...x, [k]: v }))}
                  />
                </span>
              </li>
            ))}
          </ul>
        </Pane>
      </div>
      <DemandPane />
      <MachineSlotLines />
    </Page>
  );
}

const CODE = 'CRSP-7Q4F-92KD';
type Os = 'linux' | 'macos' | 'windows';

/** Setup > Add a machine: the exact command per system, then the machine reports in. */
type Way = 'command' | 'thispc' | 'ssh' | 'installer';

export function AddMachineScreen() {
  const s = useStore();
  const { t } = useSim();
  const [q] = useSearchParams();
  const [way, setWay] = useState<Way>(
    q.get('way') === 'installer' ? 'installer' : 'command',
  );
  const [host, setHost] = useState('studio-mac.local');
  const [user, setUser] = useState('luis');
  const [trust, setTrust] = useState(false);
  const [os, setOs] = useState<Os>('linux');
  const [typedName, setName] = useState('');
  // The computer reports its own name when the way to it is known: over SSH its host, This PC its own name.
  const computer =
    way === 'ssh' ? host.split('.')[0] : way === 'thispc' ? 'Studio Mac' : undefined;
  // The machine just added is not a clash with itself.
  const pending = s.machinesAdded.find((x) => x.name === typedName.trim());
  const takenNames = [
    ...MACHINES.map((x) => x.name),
    ...s.machinesAdded.filter((x) => x !== pending).map((x) => x.name),
  ];
  const defaultName = defaultMachineName(os, computer, takenNames);
  const name = checkName(typedName, takenNames, false).name || defaultName;
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'newmachine';
  const mine = s.machinesAdded.find((m) => m.id === id);
  const cmd = {
    linux:
      'curl -fsSL https://crsp.local:8443/install.sh | sudo sh -s -- --join crsp-home --token CRSP-7Q4F-92KD',
    macos:
      'curl -fsSL https://crsp.local:8443/install.sh | sh -s -- --join crsp-home --token CRSP-7Q4F-92KD',
    windows:
      'iwr https://crsp.local:8443/install.ps1 -UseB | iex; Install-Crsp -Join crsp-home -Token CRSP-7Q4F-92KD',
  }[os];
  const order = ['waiting', 'connected', 'runners', 'ready'];
  const reached = (ph: string) =>
    mine ? order.indexOf(mine.phase) >= order.indexOf(ph) : false;
  return (
    <Page>
      <PageHeader
        title="Add a machine"
        lead="Run one command on the computer. It joins the pool, crsp makes its runners and the machine shows up in Setup."
      />
      <Pane title="1. System and name">
        <Segmented<Os>
          label="System of the new machine"
          allLabel={null}
          value={os}
          onChange={(v) => v && setOs(v)}
          options={[
            { value: 'linux', label: 'Linux' },
            { value: 'macos', label: 'macOS' },
            { value: 'windows', label: 'Windows' },
          ]}
        />
        <NameField
          label={MACHINE_NAME_WORDS.name}
          help={MACHINE_NAME_WORDS.help}
          value={typedName}
          onChange={setName}
          defaultName={defaultName}
          taken={takenNames}
          labels={NAME_FIELD_WORDS}
        />
      </Pane>
      <Pane title="2. How to add it">
        <Segmented<Way>
          label="How the machine joins"
          allLabel={null}
          value={way}
          onChange={(v) => v && setWay(v)}
          options={[
            { value: 'command', label: 'Run a command' },
            { value: 'thispc', label: 'This PC' },
            { value: 'ssh', label: 'Over SSH' },
            { value: 'installer', label: 'Installer file' },
          ]}
        />
        <p className="p-fold-line">
          The join code {CODE} works until {clock(t + 14 * 60)} ({14} minutes from now).
          After that crsp makes a new one for you.
        </p>
        {way === 'command' ? (
          <>
            <CodeBlock label="Install command" text={cmd} />
            <p className="p-fold-line">
              {os === 'linux'
                ? 'Needs Docker and a user that may use sudo.'
                : os === 'macos'
                  ? 'Needs Apple silicon; crsp installs Tart for macOS jobs.'
                  : 'Run in an Administrator PowerShell. Jobs run as native Windows services.'}
            </p>
          </>
        ) : null}
        {way === 'thispc' ? (
          <p className="p-fold-line">
            crsp adds the computer that runs this console. It needs no command: crsp
            installs its agent here and makes the runners.
          </p>
        ) : null}
        {way === 'ssh' ? (
          <>
            <TextField label="Host" value={host} onChange={setHost} width="short" />
            <TextField label="User" value={user} onChange={setUser} width="short" />
            <p className="p-fold-line">
              Host key of {host}:{' '}
              <code>SHA256:Qe4mZ0b1xV3nR7uYk2pLhT8cDw5sAaF9jGgN6oIiH1E</code>
            </p>
            <CheckRow
              label="This is the key my machine shows"
              checked={trust}
              onChange={setTrust}
              help="crsp connects only to a host whose key you checked."
            />
          </>
        ) : null}
        {way === 'installer' ? (
          <p className="p-fold-line">
            <a
              className="ds-link"
              href="https://crsp.local:8443/download/installer"
              target="_blank"
              rel="noreferrer"
            >
              Download the{' '}
              {os === 'linux' ? 'Linux' : os === 'macos' ? 'macOS' : 'Windows'} installer
            </a>
            , copy it to the machine and open it. It carries the join code.
          </p>
        ) : null}
      </Pane>
      <ActionBar
        label="Add a machine"
        primary={
          <Button
            kind="primary"
            disabled={Boolean(mine) || (way === 'ssh' && !trust)}
            reason={mine ? 'It is joining.' : 'Check the host key first.'}
            busy={mine?.phase === 'waiting'}
            busyLabel="Waiting for the machine"
            onPress={() => addMachine(id, name || 'New machine', os)}
          >
            {way === 'command' || way === 'installer'
              ? 'I ran it'
              : way === 'thispc'
                ? 'Add this PC'
                : 'Connect and install'}
          </Button>
        }
      />
      {mine ? (
        <Pane title="3. The machine joins">
          <ul className="p-plain">
            <li>
              <Status
                kind={reached('connected') ? 'ok' : 'waiting'}
                word={reached('connected') ? 'connected' : 'waiting'}
              />{' '}
              {mine.name} reports in with its hardware.
            </li>
            <li>
              <Status
                kind={reached('runners') ? 'ok' : 'off'}
                word={reached('runners') ? 'created' : 'next'}
              />{' '}
              crsp creates its runners and registers them with GitHub.
            </li>
            <li>
              <Status
                kind={reached('ready') ? 'ok' : 'off'}
                word={reached('ready') ? 'ready' : 'next'}
              />{' '}
              It takes jobs.
            </li>
          </ul>
          {mine.phase === 'ready' ? (
            <p className="p-fold-line">{mine.name} is in the pool with 2 runners.</p>
          ) : null}
        </Pane>
      ) : null}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Setup

// ---------------------------------------------------------------------------------------------------------------
// Repositories

const PR_STEPS: Record<string, string> = {
  reading: 'Reading its workflow files',
  branch: 'Creating the branch crsp/use-the-pool',
  commit: `Changing runs-on on line ${WORKFLOW_LINE} of .github/workflows/ci.yml`,
  opening: 'Opening the pull request',
};
const PR_ORDER = ['reading', 'branch', 'commit', 'opening', 'open'];

function PrProgress({ repo }: { repo: string }) {
  const s = useStore();
  const pr = s.repos[repo]?.pr;
  if (!pr) return null;
  const idx =
    pr.phase === 'merging' || pr.phase === 'merged' ? 5 : PR_ORDER.indexOf(pr.phase);
  const opened = idx >= 4;
  return (
    <div>
      <ul className="p-plain" aria-live="polite">
        {PR_ORDER.slice(0, 4).map((p, i) => (
          <li key={p}>
            <Status
              kind={i < idx ? 'ok' : i === idx ? 'waiting' : 'off'}
              word={i < idx ? 'done' : i === idx ? 'now' : 'next'}
            />{' '}
            {PR_STEPS[p]}
          </li>
        ))}
      </ul>
      {opened ? (
        <Message tone={pr.phase === 'merged' ? 'done' : 'note'}>
          {pr.phase === 'merged'
            ? `Pull request #${pr.n} is merged. ${repoShort(repo)} now asks for the pool.`
            : `Pull request #${pr.n} "Run CI on the crsp pool" is open. Its change: runs-on: ubuntu-latest becomes ${runsOnLine(NEW_LABELS)}.`}
        </Message>
      ) : null}
    </div>
  );
}

/** The one primary of a screen whose pull request is open: merge it from here (UX-71). Nothing while it is merged. */
function PrMergeBar({ repo }: { repo: string }) {
  const s = useStore();
  const pr = s.repos[repo]?.pr;
  if (!pr || !['open', 'merging'].includes(pr.phase)) return null;
  return (
    <ActionBar
      label="Pull request"
      status={`Pull request #${pr.n} is open`}
      secondary={
        <ExternalButton href={`https://github.com/${repo}/pull/${pr.n}`}>
          Or review it on GitHub
        </ExternalButton>
      }
      primary={
        <Button
          kind="primary"
          busy={pr.phase === 'merging'}
          busyLabel="Merging"
          onPress={() => mergePr(repo)}
        >
          Merge it from here
        </Button>
      }
    />
  );
}

function SelfEdit({ repo }: { repo: string }) {
  return (
    <div>
      <p className="p-fold-line">In your workflow, change the job's runs-on to:</p>
      <CodeBlock label="The runs-on line" text={runsOnLine(NEW_LABELS)} />
      <p className="p-fold-line">
        It is line {WORKFLOW_LINE} of <code>.github/workflows/ci.yml</code>.{' '}
        <a
          className="ds-link"
          href={`https://github.com/${repo}/blob/main/.github/workflows/ci.yml#L${WORKFLOW_LINE}`}
          target="_blank"
          rel="noreferrer"
        >
          Open that line on GitHub
        </a>{' '}
        if you want to edit it there. crsp sees the change on the next push.
      </p>
    </div>
  );
}

const HOW_CHOICES = [
  {
    value: 'pr',
    label: 'Change runs-on for me with a pull request',
    description:
      'crsp opens one pull request that changes the runs-on lines. You merge it.',
  },
  {
    value: 'self',
    label: "I'll change it myself",
    description: 'crsp shows the exact line to copy and the line to change.',
  },
];

export function AddRepoScreen() {
  const s = useStore();
  const free = NEW_REPOS.filter((r) => !s.repos[r]?.added);
  const [repo, setRepo] = useState<string>(free[0] ?? NEW_REPOS[0]);
  const onPool = [...REPOS, ...NEW_REPOS.filter((r) => s.repos[r]?.added)];
  const [how, setHow2] = useState<'pr' | 'self'>('pr');
  const done = s.repos[repo]?.added ? s.repos[repo] : undefined;
  return (
    <Page>
      <PageHeader
        title="Add a repository"
        lead="Pick the repository, then choose who changes its runs-on line. crsp checks the rest for you."
      />
      {done ? (
        <Pane title={`${repoShort(done.repo)} is on the pool`}>
          {done.how === 'pr' ? (
            <>
              <PrProgress repo={done.repo} />
              <PrMergeBar repo={done.repo} />
            </>
          ) : (
            <SelfEdit repo={done.repo} />
          )}
          <p className="p-fold-line">
            You can change this later on the repository's page.{' '}
            <Link className="ds-link" to={repoPath(done.repo)}>
              Open {repoShort(done.repo)}
            </Link>
            .
          </p>
        </Pane>
      ) : (
        <>
          <Pane title="1. Repository">
            <ChoiceField
              label="Repository"
              value={repo}
              onChange={setRepo}
              choices={[
                ...free.map((r) => ({ value: r, label: r })),
                ...onPool.map((r) => ({
                  value: r,
                  label: r,
                  disabledReason: 'Already on the pool.',
                })),
                {
                  value: 'luis-mc/old-notes',
                  label: 'luis-mc/old-notes',
                  disabledReason: 'Archived on GitHub: it cannot run jobs.',
                },
              ]}
            />
            <p className="p-fold-line">
              The crsp App sees {NEW_REPOS.length + REPOS.length + 1} repositories.
              Missing one?{' '}
              <a
                className="ds-link"
                href="https://github.com/apps/crsp/installations/new"
                target="_blank"
                rel="noreferrer"
              >
                Install the crsp App on more repositories
              </a>
              .
            </p>
          </Pane>
          <Pane title="2. runs-on">
            <ChoiceField
              label="Who changes runs-on in its workflows"
              value={how}
              onChange={(v) => setHow2(v as 'pr' | 'self')}
              choices={HOW_CHOICES}
            />
          </Pane>
          <ActionBar
            label="Add repository"
            status={`${repoShort(repo)}: ${how === 'pr' ? 'crsp opens a pull request' : 'you change the line'}`}
            secondary={<LinkButton to={REPOSITORIES_PATH}>Cancel</LinkButton>}
            primary={
              <Button kind="primary" onPress={() => addRepo(repo, how)}>
                Add repository
              </Button>
            }
          />
        </>
      )}
    </Page>
  );
}

export function RepoSetupScreen() {
  const { t } = useSim();
  const s = useStore();
  const [q, setQ] = useSearchParams();
  const { owner = '', name = '' } = useParams();
  const repo = `${owner}/${name}`;
  usePageCrumbs(setupCrumbs('Repositories', REPOSITORIES_PATH, repoShort(repo)));
  const st = repoState6(repo, t, s);
  const runs = RUNS.filter((r) => r.repo === repo);
  const jobs = repoJobs(repo, t);
  const lines = new Map<
    string,
    { file: string; labels: readonly string[]; jobs: string[] }
  >();
  for (const r of runs)
    for (const id of r.jobs) {
      const d = JOBS.find((j) => j.id === id);
      if (!d || !d.labels.length) continue;
      const key = `${r.workflowFile} ${d.labels.join(',')}`;
      const e = lines.get(key) ?? { file: r.workflowFile, labels: d.labels, jobs: [] };
      if (!e.jobs.includes(d.name)) e.jobs.push(d.name);
      lines.set(key, e);
    }
  const servedBy = (labels: readonly string[]) =>
    MACHINES.filter(
      (m) =>
        effState(m, t, s) !== 'offline' &&
        m.runners.some((rn) => labels.every((l) => rn.labels.includes(l))),
    ).map((m) => m.name);
  const saved = s.repos[repo];
  const [how, setHowLocal] = useState<'pr' | 'self'>(saved?.how ?? 'self');
  const mode = saved?.how ?? 'self';
  // The App's permission: padevia lacks "Actions: read" until crsp asks for it (D171).
  const lacksPerm =
    repoShort(repo) === 'padevia' && s.perm[repo] !== 'ok' && !s.fixed['perm-padevia'];
  const mineProblems = problemsOn(problemsAt(t, s), { kind: 'repo', repo });
  const stamp = clock(Math.floor(t / 10) * 10);
  const off =
    s.flags[`off-${repo}`] ?? (hasProblem('repooff') && repoShort(repo) === 'lan-link');
  const stuck = [...lines.values()].filter((l) => servedBy(l.labels).length === 0).length;
  const allLabels = [...lines.values()].flatMap((l) => l.labels);
  const tab = (REPO_TAB_IDS.find((x) => x === q.get('tab')) ?? 'overview') as RepoTab;
  const checks = [lacksPerm, st.kind === 'failed', lacksPerm].filter(Boolean).length;
  const served = [...lines.values()].map((l) => ({
    ...l,
    served: servedBy(l.labels).length > 0,
  }));
  const tabs = [
    {
      id: 'overview',
      label: 'Overview',
      tone: mineProblems.length || off || checks ? ('problem' as const) : undefined,
    },
    { id: 'runs-on', label: 'runs-on', tone: stuck ? ('problem' as const) : undefined },
    { id: 'rules', label: 'Rules' },
    { id: 'runners', label: 'Runners' },
    { id: 'advice', label: `Advice ${WORKFLOW_ADVICE.length}` },
  ];
  return (
    <Page>
      <PageHeader
        title={repoShort(repo)}
        lead={`${off ? 'Not using the pool.' : 'Uses the pool.'} ${mineProblems.length ? `${mineProblems.length} ${mineProblems.length === 1 ? 'problem needs' : 'problems need'} you.` : st.missing}`}
      />
      <ProblemsPane problems={mineProblems} repo={repo} />
      {off ? (
        <RepoOffPane
          repo={repo}
          off
          why="You turned it off yesterday 22:10 because its workflows moved back to GitHub-hosted runners."
        />
      ) : null}
      <StuckPane repo={repo} stuck={stuck} s={s} />
      <Live
        text={`Live. Checked against the machines that are online now (${clock(t)}).`}
      />
      <Tabs
        label={`${repoShort(repo)} sections`}
        tabs={tabs}
        current={tab}
        onChange={(id) => setQ(id === 'overview' ? {} : { tab: id }, { replace: true })}
      />
      {tab === 'overview' ? (
        <CardGrid columns={2}>
          <CardGrid columns={1}>
            <Pane title="Where its jobs go" count={lines.size}>
              {lines.size === 0 ? (
                <p className="p-fold-line">No job has asked for the pool yet.</p>
              ) : null}
              <ul className="p-plain">
                {[...lines.values()].map((l) => {
                  const who = servedBy(l.labels);
                  return (
                    <li key={`${l.file}${l.labels.join()}`}>
                      <Status
                        kind={who.length ? 'ok' : 'failed'}
                        word={who.length ? 'served' : 'no runner'}
                      />{' '}
                      <code>{runsOnLine(l.labels)}</code> in{' '}
                      {l.file.replace('.github/workflows/', '')} (
                      {l.jobs.slice(0, 3).join(', ')}
                      {l.jobs.length > 3 ? `, ${l.jobs.length - 3} more` : ''}).{' '}
                      <span className="p-job__where">
                        {who.length
                          ? `Runs on ${who.join(' or ')}.`
                          : 'No online machine has these labels: bring one back or change the line.'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Pane>
            <RolloutPane jobsSeen={jobs.length} lines={served} />
          </CardGrid>
          <CardGrid columns={1}>
            <Pane
              title="Checked live by crsp"
              count={6}
              fold={{
                summary: checks
                  ? `${checks} of 6 checks need a look`
                  : 'All 6 checks pass',
                open: checks > 0,
              }}
            >
              <ul className="p-plain">
                <li>
                  <Status
                    kind={lacksPerm ? 'failed' : 'ok'}
                    word={lacksPerm ? 'problem' : 'ok'}
                  />{' '}
                  <b>
                    Actions settings:{' '}
                    {lacksPerm
                      ? 'crsp cannot read them'
                      : s.perm[repo] === 'asking'
                        ? 'checking'
                        : 'ok'}
                    .
                  </b>{' '}
                  {lacksPerm ? (
                    <>
                      The crsp App has no "Actions: read" permission on this repository.
                      The problem and its Fix are under Needs you above.
                    </>
                  ) : (
                    'Self-hosted runners are allowed; the crsp App can read them.'
                  )}
                </li>
                <li>
                  <Status kind="ok" word="ok" /> The crsp GitHub App is installed on this
                  repository.
                </li>
                <li>
                  <Status
                    kind={st.kind === 'failed' ? 'failed' : 'ok'}
                    word={st.kind === 'failed' ? 'problem' : 'ok'}
                  />{' '}
                  Its workflows ask for labels the pool knows.
                </li>
                <li>
                  <Status kind="ok" word="ok" /> Fork pull requests do not run on the
                  pool.
                </li>
                <LiveExtras repo={repo} polling={lacksPerm} t={t} />
              </ul>
              <p className="p-fold-line">
                Last checked {stamp}; crsp checks again every 10 seconds.
              </p>
            </Pane>
            <RepairRow repo={repo} s={s} />
            <Pane title="Its last jobs" count={jobs.length}>
              <ul className="p-jobs">
                {jobs.slice(-3).map((j) => (
                  <JobRow key={j.def.id} job={j} showRun />
                ))}
              </ul>
            </Pane>
          </CardGrid>
        </CardGrid>
      ) : null}
      {tab === 'runs-on' ? (
        <CardGrid columns={2}>
          <Pane title="runs-on: who changes it">
            <ChoiceField
              label="Who changes runs-on in this repository"
              value={how}
              onChange={(v) => setHowLocal(v as 'pr' | 'self')}
              choices={HOW_CHOICES}
            />
            {mode === 'pr' ? <PrProgress repo={repo} /> : <SelfEdit repo={repo} />}
          </Pane>
          <JobSizesPane lines={served} />
        </CardGrid>
      ) : null}
      {tab === 'runs-on' && how !== mode ? (
        <ActionBar
          label="runs-on"
          primary={
            <Button kind="primary" onPress={() => setHow(repo, how)}>
              Save
            </Button>
          }
        />
      ) : null}
      {tab === 'runs-on' && how === mode && mode === 'pr' && !saved?.pr ? (
        <ActionBar
          label="runs-on"
          primary={
            <Button kind="primary" onPress={() => openPrFor(repo)}>
              Open the pull request now
            </Button>
          }
        />
      ) : null}
      {tab === 'runs-on' && how === mode ? <PrMergeBar repo={repo} /> : null}
      {tab === 'rules' ? (
        <>
          <RepoRulesPane repo={repo} labels={allLabels.length ? allLabels : ['linux']} />
          {off ? null : <RepoOffPane repo={repo} off={false} why="" />}
        </>
      ) : null}
      {tab === 'runners' ? <RunnersItUses repo={repo} t={t} s={s} /> : null}
      {tab === 'advice' ? <WorkflowAdvice repo={repo} /> : null}
      <FactGrid
        dense
        items={[
          { name: 'Repository', value: repo },
          { name: 'Machines used', value: st.machines || 'none yet' },
        ]}
      />
    </Page>
  );
}

const REPO_TAB_IDS = ['overview', 'runs-on', 'rules', 'runners', 'advice'] as const;
type RepoTab = (typeof REPO_TAB_IDS)[number];
