// LOOK122: Setup, round 2. Setup > Machines > a machine shows its runners and how they are made and managed; Runners,
// Images and caches, Size and backends are real pages; adding a repository asks per repository how runs-on changes
// (D172); a repository's page checks the crsp App's read permission live (D171).
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
  ChoiceField,
  CheckRow,
  Chips,
  CodeBlock,
  FactGrid,
  LinkButton,
  ListToolbar,
  Message,
  Page,
  PageHeader,
  Pane,
  SearchBar,
  Segmented,
  Status,
  Switch,
  Table,
  TextField,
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
import {
  Live,
  MACHINE_KIND,
  repoJobs,
  repoPath,
  repoStateAt,
  runsOnLine,
} from './pages5';
import { JobRow } from './parts';
import { machinePath } from './pool';
import { useSim } from './sim';
import {
  addMachine,
  addRepo,
  addRunners,
  askPermission,
  mergePr,
  openPrFor,
  setHow,
  setRunnerPhase,
  useStore,
  type RunnerPhase,
  type Store,
} from './store';
import { Crumbs, RowList } from './ui6';
import {
  DemandPane,
  DetectedImageRow,
  ImageFolds,
  ImageProblems,
  LiveExtras,
  MachineActionsPane,
  MachineLimitsPane,
  MachineProblems,
  MachineSlotLines,
  PoolSummary,
  RepairRow,
  RepoCloudRow,
  RepoOffPane,
  RepoRulesPane,
  RolloutAndSizes,
  StuckPane,
  TroubleRows,
  hasProblem,
  troubleOf,
} from './setup8';

const MAX_RUNNERS = 8;
export const machineSetupPath = (id: string) => `/setup/machines/${id}`;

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
function repoState6(repo: string, t: number, s: Store) {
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

function runnersOf(m: MachineDef, s: Store): RunnerRowData[] {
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
}: {
  m: MachineDef;
  r: RunnerRowData;
  t: number;
  s: Store;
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
  const kind: StatusKind =
    r.phase === 'online' && !machineOff ? (job ? 'running' : 'ok') : p.kind;
  const transient =
    r.phase === 'creating' || r.phase === 'registering' || r.phase === 'removing';
  return (
    <li className="p-row">
      <span className="p-row__main">
        <Status kind={kind} word={word} /> <b>{runnerShort(r.name, m.id)}</b>
        <span className="p-sub">
          {r.backend}, labels {r.labels.join(', ')}. {r.note}.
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

function AddRunners({ m, count }: { m: MachineDef; count: number }) {
  const all = [
    ...new Set([
      ...m.runners.flatMap((r) => r.labels),
      ...(m.os === 'linux' && m.arch === 'amd64' ? ['gpu'] : []),
    ]),
  ];
  const base = m.runners[0]?.labels ?? [];
  const [n, setN] = useState<Count>('1');
  const [labels, setLabels] = useState<readonly string[]>(base);
  const room = MAX_RUNNERS - count;
  const over = Number(n) > room;
  return (
    <Pane title="Add runners">
      <p className="p-fold-line">
        Room for {Math.max(room, 0)} more on {m.name}.
      </p>
      <Segmented<Count>
        label="How many runners"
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
      <p className="p-fold-line">
        crsp makes the runner, registers it with GitHub and keeps it clean after each job.
        A machine takes at most {MAX_RUNNERS} runners; its {m.slots} slots decide how many
        jobs run at once.
      </p>
      <Button
        kind="primary"
        disabled={over || labels.length === 0}
        reason={
          over
            ? `Only ${Math.max(room, 0)} more fit on this machine.`
            : labels.length === 0
              ? 'Pick at least one label.'
              : undefined
        }
        onPress={() => addRunners(m.id, Number(n), labels)}
      >
        {`Create ${n} runner${n === '1' ? '' : 's'}`}
      </Button>
    </Pane>
  );
}

export function MachineSetupScreen() {
  const { t } = useSim();
  const s = useStore();
  const { id = '' } = useParams();
  const m = MACHINES.find((x) => x.id === id);
  if (!m) return <Message tone="note">This machine is not in the prototype.</Message>;
  const rows = runnersOf(m, s);
  const state = effState(m, t, s);
  const load = machineLoadAt(m, t);
  const win = machineWindowAt(m, t);
  const trouble = troubleOf(s).filter((x) => x.machineId === m.id);
  const idle = rows.filter(
    (r) => !JOBS.some((j) => j.runner === r.name && jobAt(j, t).state === 'running'),
  );
  const busyNow = idle.length < rows.length && rows.length <= 3;
  return (
    <Page>
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here={m.name} />
      <PageHeader
        title={m.name}
        lead={`${m.host}. ${rows.length} runners, ${m.slots} slots (${load.busy} busy). crsp creates and removes runners for you, within the pool limits (memory ${m.memoryBudget}%, CPU ${m.cpuBudget}%); you only choose how many.`}
      />
      <Live
        text={`Live. ${state === 'online' ? `${m.name} is online.` : `${m.name} is ${state}${win ? `: ${win.why}` : ''}.`} Runner states change here as they happen (${clock(t)}).`}
      />
      <MachineProblems m={m} state={state} s={s} t={t} />
      {trouble.length ? (
        <Pane title="Runners to fix" count={trouble.length} tone="problem">
          <TroubleRows items={trouble} s={s} />
        </Pane>
      ) : null}
      <Pane
        title="Runners"
        count={rows.length}
        fold={
          rows.length > 3 && !busyNow
            ? { summary: `${rows.length} runners, ${rows.length - idle.length} busy` }
            : undefined
        }
      >
        <ul className="p-plain">
          {rows.map((r) => (
            <RunnerRow key={r.name} m={m} r={r} t={t} s={s} />
          ))}
        </ul>
        <p className="p-fold-line">
          Pause stops new jobs and keeps the runner. Drain lets its job finish, then
          stops. Remove deletes it from the machine and GitHub; crsp can make it again.{' '}
          <Link className="ds-link" to={machinePath(m.id)}>
            See this machine's jobs
          </Link>
          .
        </p>
      </Pane>
      <AddRunners m={m} count={rows.length} />
      <MachineActionsPane m={m} s={s} />
      <MachineLimitsPane m={m} />
    </Page>
  );
}

/** Setup > Runners: every runner of the pool by machine, each machine opens its runners. */
export function RunnersScreen() {
  const { t } = useSim();
  const s = useStore();
  const total = MACHINES.reduce((n, m) => n + runnersOf(m, s).length, 0);
  const trouble = troubleOf(s);
  return (
    <Page>
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here="Runners" />
      <PageHeader
        title="Runners"
        lead={`${total} runners on ${MACHINES.length} machines. crsp creates them when you add a machine or press Add runners, keeps them registered, and removes them when you ask.`}
      />
      {trouble.length ? (
        <Pane title="Needs a fix" count={trouble.length} tone="problem">
          <TroubleRows items={trouble} s={s} />
        </Pane>
      ) : null}
      <Pane title="By machine" count={MACHINES.length}>
        <ul className="p-plain">
          {MACHINES.map((m) => {
            const rows = runnersOf(m, s);
            const st = effState(m, t, s);
            const busy = rows.filter((r) =>
              JOBS.some((j) => j.runner === r.name && jobAt(j, t).state === 'running'),
            ).length;
            const by = rows.filter(
              (r) => r.phase === 'paused' || r.phase === 'drained',
            ).length;
            return (
              <li key={m.id} className="p-row">
                <span className="p-row__main">
                  <Status kind={MACHINE_KIND[st] ?? 'off'} word={st} /> <b>{m.name}</b>
                  <span className="p-sub">
                    {rows.length} runners, {busy} busy
                    {by ? `, ${by} paused or drained` : ''}. {m.backendText}.
                  </span>
                </span>
                <span className="p-row__act">
                  <LinkButton to={machineSetupPath(m.id)}>Manage runners</LinkButton>
                </span>
              </li>
            );
          })}
        </ul>
      </Pane>
    </Page>
  );
}

type Work = Record<string, 'busy' | 'done'>;

/** Setup > Images and caches. */
export function ImagesScreen() {
  const s = useStore();
  const [built, setBuilt] = useState<Work>({});
  const [cleared, setCleared] = useState<Work>({});
  const run = (set: (f: (x: Work) => Work) => void, key: string) => {
    set((x) => ({ ...x, [key]: 'busy' }));
    window.setTimeout(() => set((x) => ({ ...x, [key]: 'done' })), 1800);
  };
  const images = [
    {
      key: 'linux',
      name: 'crsp-linux:24.04',
      note: 'Ubuntu 24.04 with Node 22, pnpm, Go 1.24, Docker CLI. Used by GameRoomPC and Linux server.',
      size: '3.1 GB',
      age: '2 days ago',
    },
    {
      key: 'mac',
      name: 'macos15-xcode16 (Tart VM)',
      note: 'macOS 15 with Xcode 16. Every macOS job gets a fresh clone. Used by Mac mini.',
      size: '41 GB',
      age: '5 days ago',
    },
  ];
  const caches = [
    {
      key: 'pnpm',
      name: 'pnpm store',
      size: '6.2 GB',
      note: 'Shared by every Node job on a machine.',
    },
    {
      key: 'go',
      name: 'Go build cache',
      size: '3.4 GB',
      note: 'Makes Go test jobs start warm.',
    },
    {
      key: 'docker',
      name: 'Docker layers',
      size: '4.4 GB',
      note: 'Layers of crsp-linux and job images.',
    },
  ];
  return (
    <Page>
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here="Images and caches" />
      <PageHeader
        title="Images and caches"
        lead="One image per system, built and kept up to date by crsp. Caches make jobs start warm. Nothing here needs a click to work; the buttons are for when you want it now."
      />
      <ImageProblems s={s} />
      <div className="p-two">
        <Pane title="Images" count={images.length}>
          <ul className="p-plain">
            {images.map((i) => (
              <li key={i.key} className="p-row">
                <span className="p-row__main">
                  <Status kind="ok" word="up to date" /> <b>{i.name}</b>
                  <span className="p-sub">
                    {i.note} {i.size}, built{' '}
                    {built[i.key] === 'done' ? 'just now' : i.age}.
                  </span>
                </span>
                <span className="p-row__act">
                  <Button
                    busy={built[i.key] === 'busy'}
                    busyLabel="Rebuilding"
                    onPress={() => run(setBuilt, i.key)}
                  >
                    Rebuild now
                  </Button>
                </span>
              </li>
            ))}
          </ul>
          <p className="p-fold-line">
            crsp found these layers in your workflows: Node 22, pnpm, Go 1.24, Xcode 16,
            MSBuild. It rebuilds when one changes.
          </p>
        </Pane>
        <Pane title="Caches" count={caches.length}>
          <ul className="p-plain">
            {caches.map((c) => (
              <li key={c.key} className="p-row">
                <span className="p-row__main">
                  <b>{c.name}</b>: {cleared[c.key] === 'done' ? '0 GB' : c.size}
                  <span className="p-sub">{c.note}</span>
                </span>
                <span className="p-row__act">
                  <Button
                    busy={cleared[c.key] === 'busy'}
                    busyLabel="Clearing"
                    onPress={() => run(setCleared, c.key)}
                  >
                    Clear
                  </Button>
                </span>
              </li>
            ))}
          </ul>
          <p className="p-fold-line">
            14 GB of 60 GB. crsp clears the oldest entries by itself when a machine runs
            low on disk.
          </p>
        </Pane>
      </div>
      <ImageFolds />
    </Page>
  );
}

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
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here="Size and backends" />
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
  const [way, setWay] = useState<Way>('command');
  const [host, setHost] = useState('studio-mac.local');
  const [user, setUser] = useState('luis');
  const [trust, setTrust] = useState(false);
  const [os, setOs] = useState<Os>('linux');
  const [name, setName] = useState('Studio Mac');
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
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here="Add a machine" />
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
        <TextField
          label="Name"
          value={name}
          onChange={setName}
          help="How the machine is called in crsp."
          width="short"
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
      </Pane>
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
            <p className="p-fold-line">
              {mine.name} is in the pool with 2 runners.{' '}
              <Link className="ds-link" to="/setup">
                Back to Setup
              </Link>
              .
            </p>
          ) : null}
        </Pane>
      ) : null}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Setup

type MachineFilter = '' | 'active' | 'draining' | 'drained';
const MACHINE_FILTERS = [
  { value: 'active', label: 'Online' },
  { value: 'draining', label: 'Finishing jobs' },
  { value: 'drained', label: 'Not taking jobs' },
] as const;

interface MachineRow {
  id: string;
  name: string;
  system: string;
  pool: string;
  budget: string;
  filter: Exclude<MachineFilter, ''>;
  kind: StatusKind;
  word: string;
  open: boolean;
}

/** Setup > Machines, the console's table: search, state chips, count and the same six columns. */
function SetupMachines({ s, t }: { s: Store; t: number }) {
  const [q, setQ] = useState('');
  const [state, setState] = useState<MachineFilter>('');
  const rows: MachineRow[] = [
    ...MACHINES.map((m): MachineRow => {
      const st = effState(m, t, s);
      return {
        id: m.id,
        name: m.name,
        system: `${m.os} ${m.arch === 'arm64' ? 'arm64' : 'x64'}`,
        pool: `${Math.max(1, Math.round((m.cores * m.cpuBudget) / 100))} CPU / ${Math.max(1, Math.round((m.memoryGb * m.memoryBudget) / 100))} GiB`,
        budget: `${m.memoryBudget}% memory, ${m.cpuBudget}% CPU`,
        filter: st === 'online' ? 'active' : st === 'draining' ? 'draining' : 'drained',
        kind: st === 'online' ? 'ok' : st === 'draining' ? 'waiting' : 'failed',
        word:
          st === 'online' ? 'Taking jobs' : st === 'draining' ? 'Finishing jobs' : 'Offline',
        open: true,
      };
    }),
    ...s.machinesAdded.map(
      (m): MachineRow => ({
        id: m.id,
        name: m.name,
        system: 'linux x64',
        pool: '2 CPU / 4 GiB',
        budget: '85% memory, 60% CPU',
        filter: m.phase === 'ready' ? 'active' : 'drained',
        kind: m.phase === 'ready' ? 'ok' : 'waiting',
        word: m.phase === 'ready' ? 'Taking jobs' : 'Joining',
        open: false,
      }),
    ),
  ];
  const shown = rows.filter(
    (r) =>
      (!state || r.filter === state) &&
      r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const columns: Column<MachineRow>[] = [
    {
      id: 'name',
      header: 'Machine',
      cell: (r) =>
        r.open ? (
          <Link className="ds-link" to={machineSetupPath(r.id)}>
            {r.name}
          </Link>
        ) : (
          r.name
        ),
      sort: (r) => r.name,
    },
    { id: 'os', header: 'System', cell: (r) => r.system, sort: (r) => r.system },
    { id: 'pool', header: 'Pool', cell: (r) => r.pool },
    { id: 'budget', header: 'Load budget', cell: (r) => r.budget },
    {
      id: 'state',
      header: 'State',
      cell: (r) => <Status kind={r.kind} word={r.word} />,
      sort: (r) => r.word,
    },
    {
      id: 'action',
      header: 'Action',
      cell: (r) =>
        r.open ? (
          <LinkButton to={machineSetupPath(r.id)}>Change the pool size</LinkButton>
        ) : null,
    },
  ];
  return (
    <Pane title="Machines" count={rows.length}>
      <ListToolbar
        label="Machines"
        search={<SearchBar value={q} onChange={setQ} label="Search machines" />}
        filters={
          <Chips
            label="State"
            options={MACHINE_FILTERS}
            value={state}
            onChange={setState}
          />
        }
        count={`${shown.length} ${shown.length === 1 ? 'machine' : 'machines'}`}
      />
      <Table
        caption="Machines"
        columns={columns}
        rows={shown}
        rowKey={(r) => r.id}
      />
    </Pane>
  );
}

export function SetupScreen() {
  const { t } = useSim();
  const s = useStore();
  const repos = [
    ...REPOS,
    ...Object.values(s.repos)
      .filter((r) => r.added)
      .map((r) => r.repo),
  ];
  const states = repos.map((r) => repoState6(r, t, s));
  const trouble = troubleOf(s);
  const fix = states.filter((x) => x.kind !== 'ok');
  const fine = states.filter((x) => x.kind === 'ok');
  const online =
    MACHINES.filter((m) => effState(m, t, s) === 'online').length +
    s.machinesAdded.filter((m) => m.phase === 'ready').length;
  const runners = MACHINES.reduce((n, m) => n + runnersOf(m, s).length, 0);
  return (
    <Page>
      <PageHeader
        title="Setup"
        lead={`${repos.length} repositories use the pool${fix.length ? `, ${fix.length} ${fix.length === 1 ? 'needs' : 'need'} you` : ', all fine'}. ${online} of ${MACHINES.length + s.machinesAdded.length} machines take jobs.`}
      />
      <Live
        text={`Live. A repository's state changes here the moment its next job does (${clock(t)}).`}
      />
      {trouble.length ? (
        <Pane title="Runners to fix" count={trouble.length} tone="problem">
          <TroubleRows items={trouble} s={s} />
        </Pane>
      ) : null}
      <div className="p-two">
        <Pane title="Repositories" count={repos.length}>
          <ul className="p-plain">
            {fix.map((r) => (
              <li key={r.repo}>
                <Status kind={r.kind} word={r.word} />{' '}
                <Link className="ds-link" to={repoPath(r.repo)}>
                  {repoShort(r.repo)}
                </Link>{' '}
                <span className="p-job__where">{r.missing}</span>
              </li>
            ))}
          </ul>
          <p className="p-fold-line">
            <Status kind="ok" word={`${fine.length} on the pool`} />{' '}
            {fine.map((r, i) => (
              <span key={r.repo}>
                {i ? ', ' : ''}
                <Link className="ds-link" to={repoPath(r.repo)}>
                  {repoShort(r.repo)}
                </Link>
              </span>
            ))}
            .
          </p>
        </Pane>
      </div>
      <SetupMachines s={s} t={t} />
      <PoolSummary s={s} runnerCount={runners} />
      <Pane title="More setup" count={4}>
        <RowList
          items={[
            {
              key: 'r',
              title: 'Runners',
              line: `${runners} on ${MACHINES.length} machines: add, pause, drain or remove`,
              to: '/setup/runners',
            },
            {
              key: 'i',
              title: 'Images and caches',
              line: 'Linux image, macOS VM image, 14 GB of caches',
              to: '/setup/images',
            },
            {
              key: 'c',
              title: 'Cloud overflow',
              line:
                (s.settings.cloud ?? 'off') === 'off'
                  ? 'Off: every job stays on your machines'
                  : `After ${s.settings.cloud} minutes of waiting; AWS is coming`,
              to: '/setup/cloud',
            },
            {
              key: 'z',
              title: 'Size and backends',
              line: 'small to xl; Docker, Tart, host, native Windows',
              to: '/setup/sizes',
            },
          ]}
        />
      </Pane>
      <ActionBar
        label="Setup"
        secondary={<LinkButton to="/setup/machines/add">Add a machine</LinkButton>}
        primary={
          <LinkButton kind="primary" to="/setup/repos/add">
            Add a repository
          </LinkButton>
        }
      />
    </Page>
  );
}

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
      {opened && pr.phase !== 'merged' ? (
        <p className="p-fold-line">
          <Button
            kind="primary"
            busy={pr.phase === 'merging'}
            busyLabel="Merging"
            onPress={() => mergePr(repo)}
          >
            Merge it from here
          </Button>{' '}
          <a
            className="ds-link"
            href={`https://github.com/${repo}/pull/${pr.n}`}
            target="_blank"
            rel="noreferrer"
          >
            Or review it on GitHub
          </a>
        </p>
      ) : null}
    </div>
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
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here="Add a repository" />
      <PageHeader
        title="Add a repository"
        lead="Pick the repository, then choose who changes its runs-on line. crsp checks the rest for you."
      />
      {done ? (
        <Pane title={`${repoShort(done.repo)} is on the pool`}>
          {done.how === 'pr' ? (
            <PrProgress repo={done.repo} />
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
            secondary={<LinkButton to="/setup">Cancel</LinkButton>}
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
  const { owner = '', name = '' } = useParams();
  const repo = `${owner}/${name}`;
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
  const lacksPerm = repoShort(repo) === 'padevia' && s.perm[repo] !== 'ok';
  const stamp = clock(Math.floor(t / 10) * 10);
  const off =
    s.flags[`off-${repo}`] ?? (hasProblem('repooff') && repoShort(repo) === 'lan-link');
  const stuck = [...lines.values()].filter((l) => servedBy(l.labels).length === 0).length;
  const allLabels = [...lines.values()].flatMap((l) => l.labels);
  return (
    <Page>
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here={repoShort(repo)} />
      <PageHeader
        title={repoShort(repo)}
        lead={off ? `${repo}: off the pool.` : `${repo}: ${st.word}. ${st.missing}`}
      />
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
      <div className="p-two">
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
        <Pane title="Checked live by crsp" count={6}>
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
                  The crsp App has no "Actions: read" permission on this repository, so
                  crsp cannot see whether self-hosted runners are allowed.{' '}
                  <Button
                    kind="primary"
                    busy={s.perm[repo] === 'asking'}
                    busyLabel="Asking"
                    onPress={() => askPermission(repo)}
                  >
                    Allow crsp to read Actions settings
                  </Button>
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
              <Status kind="ok" word="ok" /> Fork pull requests do not run on the pool.
            </li>
            <LiveExtras repo={repo} polling={lacksPerm} t={t} />
          </ul>
          <p className="p-fold-line">
            Last checked {stamp}; crsp checks again every 10 seconds.
          </p>
          <RepairRow repo={repo} s={s} />
        </Pane>
      </div>
      <Pane
        title="runs-on: who changes it"
        fold={{
          summary:
            mode === 'pr'
              ? 'crsp changes it with a pull request'
              : 'You change it yourself',
        }}
      >
        <ChoiceField
          label="Who changes runs-on in this repository"
          value={how}
          onChange={(v) => setHowLocal(v as 'pr' | 'self')}
          choices={HOW_CHOICES}
        />
        <p className="p-fold-line">
          <Button
            disabled={how === mode}
            reason="Nothing changed yet."
            reasonQuiet
            onPress={() => setHow(repo, how)}
          >
            Save
          </Button>{' '}
          {mode === 'pr' && !saved?.pr ? (
            <Button kind="primary" onPress={() => openPrFor(repo)}>
              Open the pull request now
            </Button>
          ) : null}
        </p>
        {mode === 'pr' ? <PrProgress repo={repo} /> : <SelfEdit repo={repo} />}
      </Pane>
      <DetectedImageRow labels={allLabels.length ? allLabels : ['linux']} />
      <RepoCloudRow repo={repo} />
      <RepoRulesPane repo={repo} />
      <RolloutAndSizes
        jobsSeen={jobs.length}
        lines={[...lines.values()].map((l) => ({
          ...l,
          served: servedBy(l.labels).length > 0,
        }))}
      />
      {off ? null : <RepoOffPane repo={repo} off={false} why="" />}
      <Pane
        title="Its last jobs"
        count={jobs.length}
        fold={{
          summary: jobs.length
            ? `${jobs.length} jobs so far; the last is ${jobs[jobs.length - 1]?.def.name}`
            : 'No job yet',
        }}
      >
        <ul className="p-jobs">
          {jobs.slice(-5).map((j) => (
            <JobRow key={j.def.id} job={j} showRun />
          ))}
        </ul>
      </Pane>
      <FactGrid
        items={[
          { name: 'Repository', value: repo },
          { name: 'Machines used', value: st.machines || 'none yet' },
        ]}
      />
    </Page>
  );
}
