// LOOK153: Setup = Repositories + Machines (runners live in a machine), every problem shown on its element. The hub,
// the two lists, the runner page, the GitHub App page and Not found. Problems come from Doctor (`problemsAt`) and are
// drawn by the one `ProblemRow`; a list row says "Needs you" and shows the same title. Demo data only.
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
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
  Status,
  Table,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import {
  JOBS,
  MACHINES,
  REPOS,
  clock,
  jobAt,
  machineLoadAt,
  repoShort,
  runnerShort,
  type MachineDef,
} from './data';
import { LeftoverPane, ProblemRow, problemsAt, type Problem } from './doctor6';
import { Live, repoJobs } from './pages5';
import { ReadyWizard } from './ready6';
import {
  GITHUB_PATH,
  MACHINES_SETUP_PATH,
  REPOSITORIES_PATH,
  machineSetup,
  placePath,
  repositoryPath,
  runnerOfMachine,
  runnerPath,
  samePlace,
  type Place,
} from './places';
import { effState, repoState6, runnersOf } from './setup6';
import { PoolSummary, hasProblem } from './setup8';
import { useSim } from './sim';
import { setRunnerPhase, useStore, type Store } from './store';
import { Crumbs, RowList } from './ui6';
import { demoValue } from './demo';

// ---------------------------------------------------------------------------------------------------------------
// Problems of an element

/** Every problem of the pool now, the one list Doctor shows. */
export function usePoolProblems(): Problem[] {
  const { t } = useSim();
  const s = useStore();
  return problemsAt(t, s);
}

/** The problems that belong to one element (a problem may belong to several: a machine and the repositories it hurts). */
export const problemsOn = (problems: readonly Problem[], at: Place): Problem[] =>
  problems.filter((p) => p.at?.some((x) => samePlace(x, at)));

/** The machine behind a problem that shows on a repository, to link it. */
const causeOf = (p: Problem, repo: string): Place | undefined => {
  const hit = p.at?.find((x) => x.kind === 'repo' && x.repo === repo);
  return hit?.kind === 'repo' && hit.via ? { kind: 'machine', id: hit.via } : undefined;
};

/** The "Needs you" pane of an element page: its problems with the same rows as Doctor; nothing when there are none.
 * A link ending in `#problem-<id>` scrolls to the problem. */
export function ProblemsPane({
  problems,
  repo,
}: {
  problems: readonly Problem[];
  repo?: string | undefined;
}) {
  const s = useStore();
  const { hash } = useLocation();
  const [ready, setReady] = useState(() => demoValue('ready') !== '');
  const ids = problems.map((p) => p.id).join();
  useEffect(() => {
    if (hash.startsWith('#problem-'))
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' });
  }, [hash, ids]);
  if (problems.length === 0) return null;
  return (
    <>
      <Pane title="Needs you" count={problems.length} tone="problem">
        <ul className="p-plain">
          {problems.map((p) => (
            <ProblemRow
              key={p.id}
              p={p}
              s={s}
              onReady={() => setReady(true)}
              cause={repo ? causeOf(p, repo) : undefined}
            />
          ))}
        </ul>
      </Pane>
      {ready && !s.fixed.docker && problems.some((p) => p.id === 'docker') ? (
        <ReadyWizard onClose={() => setReady(false)} />
      ) : null}
      {s.leftover.phase !== 'idle' && problems.some((p) => p.id === 'leftovers') ? (
        <LeftoverPane s={s} />
      ) : null}
    </>
  );
}

/** The mark of a row with a problem: the element's state word and the title of its first problem under the name. */
function NeedsMark({ problems }: { problems: readonly Problem[] }) {
  const first = problems[0];
  if (!first) return null;
  return (
    <span className="p-sub">
      {first.title}
      {problems.length > 1 ? ` and ${problems.length - 1} more` : ''}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Not found

export function NotFoundScreen() {
  return (
    <Page>
      <PageHeader
        title="Not found"
        lead="There is no page at this address in the prototype."
      />
      <Message tone="note">
        Start from <Link to="/setup">Setup</Link>, <Link to="/doctor">Doctor</Link> or{' '}
        <Link to="/pool/now">Now</Link>.
      </Message>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The repositories of the pool

/** The repositories the pool serves: the demo's and the ones the person added. */
export const DEMO_REPOS = [
  'luis-mc/padevia',
  'luis-mc/lan-link',
  'luis-mc/personal-finances-management',
] as const;

export function allRepos(s: Store): string[] {
  return [
    ...new Set([
      ...REPOS,
      ...DEMO_REPOS,
      ...Object.values(s.repos)
        .filter((r) => r.added)
        .map((r) => r.repo),
    ]),
  ];
}

export function repoIsOff(repo: string, s: Store): boolean {
  return Boolean(
    s.flags[`off-${repo}`] ?? (hasProblem('repooff') && repoShort(repo) === 'lan-link'),
  );
}

interface RepoRow {
  repo: string;
  name: string;
  problems: Problem[];
  kind: StatusKind;
  word: string;
  filter: 'needs' | 'using' | 'off';
  runsOn: string;
  jobs: number;
}

function repoRows(t: number, s: Store, problems: readonly Problem[]): RepoRow[] {
  const rows = allRepos(s).map((repo): RepoRow => {
    const st = repoState6(repo, t, s);
    const mine = problemsOn(problems, { kind: 'repo', repo });
    const off = repoIsOff(repo, s);
    return {
      repo,
      name: repoShort(repo),
      problems: mine,
      kind: mine.length ? 'failed' : off ? 'off' : 'ok',
      word: mine.length ? 'Needs you' : off ? 'Not using the pool' : 'Using the pool',
      filter: mine.length ? 'needs' : off ? 'off' : 'using',
      runsOn: st.machines || (off ? 'GitHub-hosted' : '-'),
      jobs: st.jobs,
    };
  });
  return rows.sort(
    (a, b) => Number(b.problems.length > 0) - Number(a.problems.length > 0),
  );
}

const REPO_FILTERS = [
  { value: 'needs', label: 'Needs you' },
  { value: 'using', label: 'Using the pool' },
  { value: 'off', label: 'Not using the pool' },
] as const;

export function RepositoriesScreen() {
  const { t } = useSim();
  const s = useStore();
  const problems = usePoolProblems();
  const [q, setQ] = useState('');
  const [f, setF] = useState<'' | 'needs' | 'using' | 'off'>('');
  const rows = repoRows(t, s, problems);
  const need = rows.filter((r) => r.problems.length).length;
  const shown = rows.filter(
    (r) =>
      (!f || r.filter === f) && r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const columns: Column<RepoRow>[] = [
    {
      id: 'name',
      header: 'Repository',
      cell: (r) => (
        <>
          <Link className="ds-link" to={repositoryPath(r.repo)}>
            {r.name}
          </Link>
          <NeedsMark problems={r.problems} />
        </>
      ),
      sort: (r) => r.name,
      grow: 2,
    },
    {
      id: 'state',
      header: 'State',
      cell: (r) => <Status kind={r.kind} word={r.word} />,
      sort: (r) => r.word,
    },
    { id: 'runs', header: 'Runs on', cell: (r) => r.runsOn, sort: (r) => r.runsOn },
    {
      id: 'jobs',
      header: 'Jobs today',
      cell: (r) => String(r.jobs),
      sort: (r) => r.jobs,
    },
    {
      id: 'action',
      header: 'Action',
      cell: (r) =>
        r.problems[0] ? (
          <LinkButton to={placePath({ kind: 'repo', repo: r.repo }, r.problems[0].id)}>
            Fix
          </LinkButton>
        ) : r.filter === 'off' ? (
          <LinkButton to={repositoryPath(r.repo)}>Turn on</LinkButton>
        ) : null,
    },
  ];
  return (
    <Page>
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here="Repositories" />
      <PageHeader
        title="Repositories"
        lead={`${rows.length} repositories ${rows.length === 1 ? 'uses' : 'use'} the pool.${need ? ` ${need} ${need === 1 ? 'needs' : 'need'} you.` : ''}`}
      />
      <Pane title="Repositories" count={rows.length}>
        <ListToolbar
          label="Repositories"
          search={<SearchBar value={q} onChange={setQ} label="Search repositories" />}
          filters={
            <Chips
              label="State"
              options={REPO_FILTERS}
              value={f}
              onChange={setF}
              allLabel="All"
            />
          }
          count={`${shown.length} ${shown.length === 1 ? 'repository' : 'repositories'}`}
        />
        <Table
          caption="Repositories"
          columns={columns}
          rows={shown}
          rowKey={(r) => r.repo}
        />
      </Pane>
      <ActionBar
        label="Repositories"
        primary={
          <LinkButton kind="primary" to={`${REPOSITORIES_PATH}/add`}>
            Add a repository
          </LinkButton>
        }
      />
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The machines of the pool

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
  problems: Problem[];
}

/** The problems of a machine and of the runners on it. */
export function machineProblems(problems: readonly Problem[], id: string): Problem[] {
  return problems.filter((p) =>
    p.at?.some(
      (x) =>
        (x.kind === 'machine' && x.id === id) ||
        (x.kind === 'runner' && x.machine === id),
    ),
  );
}

function machineRows(t: number, s: Store, problems: readonly Problem[]): MachineRow[] {
  const own = MACHINES.map((m): MachineRow => {
    const st = effState(m, t, s);
    const mine = machineProblems(problems, m.id);
    return {
      id: m.id,
      name: m.name,
      system: `${m.os} ${m.arch === 'arm64' ? 'arm64' : 'x64'}`,
      pool: `${Math.max(1, Math.round((m.cores * m.cpuBudget) / 100))} CPU / ${Math.max(1, Math.round((m.memoryGb * m.memoryBudget) / 100))} GiB`,
      budget: `${m.memoryBudget}% memory, ${m.cpuBudget}% CPU`,
      filter: st === 'online' ? 'active' : st === 'draining' ? 'draining' : 'drained',
      kind: mine.length
        ? 'failed'
        : st === 'online'
          ? 'ok'
          : st === 'draining'
            ? 'waiting'
            : 'failed',
      word: mine.length
        ? 'Needs you'
        : st === 'online'
          ? 'Taking jobs'
          : st === 'draining'
            ? 'Finishing jobs'
            : 'Offline',
      open: true,
      problems: mine,
    };
  });
  const added = s.machinesAdded.map((m): MachineRow => ({
    id: m.id,
    name: m.name,
    system: 'linux x64',
    pool: '2 CPU / 4 GiB',
    budget: '85% memory, 60% CPU',
    filter: m.phase === 'ready' ? 'active' : 'drained',
    kind: m.phase === 'ready' ? 'ok' : 'waiting',
    word: m.phase === 'ready' ? 'Taking jobs' : 'Joining',
    open: false,
    problems: [],
  }));
  return [...own, ...added].sort(
    (a, b) => Number(b.problems.length > 0) - Number(a.problems.length > 0),
  );
}

export function MachinesScreen9() {
  const { t } = useSim();
  const s = useStore();
  const problems = usePoolProblems();
  const [q, setQ] = useState('');
  const [state, setState] = useState<MachineFilter>('');
  const rows = machineRows(t, s, problems);
  const need = rows.filter((r) => r.problems.length).length;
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
          <>
            <Link className="ds-link" to={machineSetup(r.id)}>
              {r.name}
            </Link>
            <NeedsMark problems={r.problems} />
          </>
        ) : (
          r.name
        ),
      sort: (r) => r.name,
      grow: 2,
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
        !r.open ? null : r.problems[0] ? (
          <LinkButton to={placePath({ kind: 'machine', id: r.id }, r.problems[0].id)}>
            Fix
          </LinkButton>
        ) : (
          <LinkButton to={machineSetup(r.id)}>Change the pool size</LinkButton>
        ),
    },
  ];
  return (
    <Page>
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here="Machines" />
      <PageHeader
        title="Machines"
        lead={`${rows.length} machines.${need ? ` ${need} ${need === 1 ? 'needs' : 'need'} you.` : ''}`}
      />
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
        <Table caption="Machines" columns={columns} rows={shown} rowKey={(r) => r.id} />
      </Pane>
      <ActionBar
        label="Machines"
        primary={
          <LinkButton kind="primary" to={`${MACHINES_SETUP_PATH}/add`}>
            Add a machine
          </LinkButton>
        }
      />
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The hub

export function SetupHub() {
  const { t } = useSim();
  const s = useStore();
  const problems = usePoolProblems();
  const repos = repoRows(t, s, problems);
  const machines = machineRows(t, s, problems);
  const needRepos = repos.filter((r) => r.problems.length);
  const needMachines = machines.filter((r) => r.problems.length);
  const runners = MACHINES.reduce((n, m) => n + runnersOf(m, s).length, 0);
  const slots = MACHINES.reduce((n, m) => n + m.slots, 0);
  const online = machines.filter((r) => r.filter === 'active').length;
  const pool = problems.filter((p) => p.at?.some((x) => x.kind === 'pool'));
  const noMachine = machines.length === 0;
  const cloud = s.settings.cloud ?? 'off';
  const need = [
    needRepos.length
      ? `${needRepos.length} ${needRepos.length === 1 ? 'repository' : 'repositories'}`
      : '',
    needMachines.length
      ? `${needMachines.length} ${needMachines.length === 1 ? 'machine' : 'machines'}`
      : '',
  ].filter(Boolean);
  return (
    <Page>
      <PageHeader
        title="Setup"
        lead={`${need.length ? `${need.join(' and ')} need you. ` : 'Nothing needs you. '}${online} of ${machines.length} machines take jobs.`}
      />
      <Live
        text={`Live. A problem shows here and on its repository or machine the moment it starts (${clock(t)}).`}
      />
      <div className="p-two">
        <Pane title="Repositories" count={repos.length} to={REPOSITORIES_PATH}>
          <p className="p-fold-line">{repos.length - needRepos.length} use the pool</p>
          {needRepos.length ? (
            <ul className="p-plain">
              <li>
                <Status kind="failed" word="Needs you" /> {needRepos.length}{' '}
                {needRepos.length === 1 ? 'needs' : 'need'} you
              </li>
              {needRepos.slice(0, 3).map((r) => (
                <li key={r.repo}>
                  <Link className="ds-link" to={repositoryPath(r.repo)}>
                    {r.name}
                  </Link>
                  : {r.problems[0]?.title}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="p-fold-line">
            <Link className="ds-link" to={REPOSITORIES_PATH}>
              Open repositories
            </Link>
          </p>
        </Pane>
        <Pane title="Machines" count={machines.length} to={MACHINES_SETUP_PATH}>
          <p className="p-fold-line">
            {machines.length} machines, {runners} runners, {slots} slots
          </p>
          {needMachines.length ? (
            <ul className="p-plain">
              <li>
                <Status kind="failed" word="Needs you" /> {needMachines.length}{' '}
                {needMachines.length === 1 ? 'needs' : 'need'} you
              </li>
              {needMachines.slice(0, 3).map((r) => (
                <li key={r.id}>
                  <Link className="ds-link" to={machineSetup(r.id)}>
                    {r.name}
                  </Link>
                  : {r.problems[0]?.title}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="p-fold-line">
            <Link className="ds-link" to={MACHINES_SETUP_PATH}>
              Open machines
            </Link>
          </p>
        </Pane>
      </div>
      <Pane title="Pool settings" count={5}>
        <RowList
          items={[
            {
              key: 'g',
              title: 'GitHub App',
              line: pool.length
                ? `Needs you: ${pool[0]?.title}${pool.length > 1 ? ` and ${pool.length - 1} more` : ''}`
                : 'Installed on luis-mc, the webhook answers',
              to: GITHUB_PATH,
            },
            {
              key: 'z',
              title: 'Sizes and backends',
              line: 'small to xl; Docker, Tart, host, native Windows',
              to: '/setup/sizes',
            },
            {
              key: 'i',
              title: 'Images and caches',
              line: 'Linux and macOS images up to date, 14 GB of caches',
              to: '/setup/images',
            },
            {
              key: 'c',
              title: 'Cloud overflow',
              line:
                cloud === 'off'
                  ? 'Off: every job stays on your machines'
                  : `After ${cloud} minutes of waiting; AWS is coming`,
              to: '/setup/cloud',
            },
            {
              key: 'n',
              title: 'Pool name',
              line: s.poolName,
              aside: 'Rename',
              to: `${GITHUB_PATH}#pool-name`,
            },
          ]}
        />
      </Pane>
      <ActionBar
        label="Setup"
        {...(noMachine
          ? {
              primary: (
                <LinkButton kind="primary" to={`${MACHINES_SETUP_PATH}/add`}>
                  Add a machine
                </LinkButton>
              ),
            }
          : {
              primary: (
                <LinkButton kind="primary" to={`${REPOSITORIES_PATH}/add`}>
                  Add a repository
                </LinkButton>
              ),
              secondary: (
                <LinkButton to={`${MACHINES_SETUP_PATH}/add`}>Add a machine</LinkButton>
              ),
            })}
      />
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The GitHub App page (pool-wide problems and the pool name)

export function GithubScreen() {
  const s = useStore();
  const problems = usePoolProblems().filter((p) => p.at?.some((x) => x.kind === 'pool'));
  const repos = allRepos(s).length;
  return (
    <Page>
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here="GitHub App" />
      <PageHeader
        title="GitHub App"
        lead={`The crsp App is installed on luis-mc and sees ${repos} repositories. ${problems.length ? `${problems.length} ${problems.length === 1 ? 'problem needs' : 'problems need'} you.` : 'Its webhook answers.'}`}
      />
      <ProblemsPane problems={problems} />
      <Pane title="The App">
        <FactGrid
          items={[
            { name: 'Installed on', value: 'luis-mc' },
            { name: 'Repositories it sees', value: String(repos) },
            {
              name: 'Webhook',
              value: problems.some((p) => p.id === 'webhook')
                ? 'Not answered'
                : 'Answers 200 in 41 ms',
            },
            { name: 'Permissions', value: 'Read Actions, write workflow files' },
          ]}
        />
      </Pane>
      <div id="pool-name">
        <PoolSummary
          s={s}
          runnerCount={MACHINES.reduce((n, m) => n + runnersOf(m, s).length, 0)}
        />
      </div>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// One runner

const LOG_LINES = [
  'npm ci',
  'added 812 packages in 14s',
  'vitest run',
  '✓ src/import/dates.test.ts (12)',
  '✓ src/import/parse.test.ts (31)',
  '✓ src/ui/Table.test.tsx (44)',
];

export function RunnerScreen() {
  const { t } = useSim();
  const s = useStore();
  const problems = usePoolProblems();
  const { id = '', runner = '' } = useParams();
  const m: MachineDef | undefined = MACHINES.find((x) => x.id === id);
  if (!m) return <NotFoundScreen />;
  const def = runnerOfMachine(m, runner);
  const mine = problemsOn(problems, { kind: 'runner', machine: m.id, runner });
  // A runner that exists only as a problem (it never registered, or only a record is left) has a page too.
  if (!def && mine.length === 0) return <NotFoundScreen />;
  const phase = def ? (s.runners[def.name] ?? 'online') : 'online';
  const job = def
    ? JOBS.find((j) => j.runner === def.name && jobAt(j, t).state === 'running')
    : undefined;
  const state = effState(m, t, s);
  const type =
    def && (def.backend === 'host' || def.backend === 'native')
      ? 'persistent'
      : 'ephemeral';
  const line = mine.length
    ? 'Not taking jobs: it needs you.'
    : state !== 'online'
      ? `Not taking jobs: ${m.name} is ${state}.`
      : job
        ? `Running ${job.name}.`
        : phase === 'paused'
          ? 'Paused.'
          : 'Idle, takes jobs.';
  return (
    <Page>
      <Crumbs
        trail={[
          { to: '/setup', label: 'Setup' },
          { to: MACHINES_SETUP_PATH, label: 'Machines' },
          { to: machineSetup(m.id), label: m.name },
        ]}
        here={runner}
      />
      <PageHeader
        title={runner}
        lead={`${def ? `${type === 'persistent' ? 'Persistent' : 'Ephemeral'}, ${def.backend}, ` : ''}${m.osLabel} ${m.arch === 'arm64' ? 'arm64' : 'x64'}. ${line}`}
      />
      <ProblemsPane problems={mine} />
      <Pane title="Now">
        {job ? (
          <>
            <p className="p-fold-line">
              Running{' '}
              <Link className="ds-link" to={`/pool/now/jobs/${job.id}`}>
                {job.name}
              </Link>
              . Live log, last lines:
            </p>
            <CodeBlock
              label={`Live log of ${job.name}`}
              text={LOG_LINES.map(
                (l, i) => `${clock(t - (LOG_LINES.length - i) * 3)} ${l}`,
              ).join('\n')}
            />
          </>
        ) : (
          <p className="p-fold-line">No job runs on it now.</p>
        )}
      </Pane>
      <Pane title="Runner">
        <FactGrid
          items={[
            {
              name: 'Machine',
              value: (
                <Link className="ds-link" to={machineSetup(m.id)}>
                  {m.name}
                </Link>
              ),
            },
            { name: 'Type', value: type },
            {
              name: 'Labels',
              value: def ? ['self-hosted', ...def.labels].join(', ') : 'none registered',
            },
            { name: 'Version', value: '2.325.0' },
            {
              name: 'Load of its machine',
              value: `${machineLoadAt(m, t).busy} of ${m.slots} slots busy`,
            },
          ]}
        />
      </Pane>
      {def ? (
        <ActionBar
          label="Runner"
          primary={
            <Button
              kind="primary"
              onPress={() =>
                setRunnerPhase(def.name, phase === 'paused' ? 'online' : 'paused')
              }
            >
              {phase === 'paused' ? 'Resume' : 'Pause'}
            </Button>
          }
        />
      ) : null}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Parts of the repository page

/** Which machines serve a repository's jobs and with which of their runners. */
export function RunnersItUses({ repo, t, s }: { repo: string; t: number; s: Store }) {
  const names = new Map<string, Set<string>>();
  for (const j of repoJobs(repo, t)) {
    const m = MACHINES.find((x) => x.id === j.def.machine);
    const r = j.def.runner;
    if (!m) continue;
    const set = names.get(m.id) ?? new Set<string>();
    if (r) set.add(runnerShort(r, m.id));
    names.set(m.id, set);
  }
  const rows = [...names.entries()].map(([id, set]) => ({
    id,
    m: MACHINES.find((x) => x.id === id) as MachineDef,
    runners: [...set],
    state: effState(MACHINES.find((x) => x.id === id) as MachineDef, t, s),
  }));
  const columns: Column<(typeof rows)[number]>[] = [
    {
      id: 'm',
      header: 'Machine',
      cell: (r) => (
        <Link className="ds-link" to={machineSetup(r.id)}>
          {r.m.name}
        </Link>
      ),
    },
    {
      id: 'r',
      header: 'Runners',
      cell: (r) =>
        r.runners.length
          ? r.runners.map((x, i) => (
              <span key={x}>
                {i ? ', ' : ''}
                <Link className="ds-link" to={runnerPath(r.id, x)}>
                  {x}
                </Link>
              </span>
            ))
          : 'none yet',
    },
    {
      id: 's',
      header: 'Slots for it',
      cell: (r) => String(Math.max(1, r.runners.length)),
    },
  ];
  return (
    <Pane title="Runners it uses" count={rows.length}>
      {rows.length === 0 ? (
        <p className="p-fold-line">No job has run yet, so no machine is chosen.</p>
      ) : (
        <Table
          caption="Runners it uses"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
        />
      )}
    </Pane>
  );
}

/** Advice on the workflow files: never Needs you (D75); folded. */
export function WorkflowAdvice({ repo }: { repo: string }) {
  const lines = [
    [
      'workflow.timeout',
      'The job build has no timeout-minutes; a stuck job holds a slot for 6 hours.',
    ],
    [
      'workflow.cache',
      'A cache step for node_modules is missing in ci.yml; installs take 14 s each run.',
    ],
    [
      'workflow.step_order',
      'Slow end-to-end steps run before the fast lint step in ci.yml.',
    ],
  ] as const;
  return (
    <Pane
      title="Workflow advice"
      count={lines.length}
      fold={{
        summary: `${lines.length} suggestions for the workflow files of ${repoShort(repo)}`,
      }}
    >
      <ul className="p-plain">
        {lines.map(([id, text]) => (
          <li key={id}>
            <Status kind="info" word="advice" /> {text}
          </li>
        ))}
      </ul>
      <p className="p-fold-line">
        Advice only. Nothing here stops a job.{' '}
        <Link className="ds-link" to="/analytics/suggestions">
          All suggestions
        </Link>
      </p>
    </Pane>
  );
}
