// LOOK153: Setup = Repositories + Machines (runners live in a machine), every problem shown on its element. The hub,
// the two lists, the runner page, the GitHub App page and Not found. Problems come from Doctor (`problemsAt`) and are
// drawn by the one `ProblemRow`; a list row says "Needs you" and shows the same title. Demo data only.
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
  Chips,
  Dialog,
  RowPressAction,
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
import { repoJobs } from './pages5';
import { ReadyWizard } from './ready6';
import {
  CLOUD_PATH,
  GITHUB_PATH,
  IMAGES_PATH,
  POOL_PATH,
  REGISTRY_PATH,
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
import { removeRepo, setRunnerPhase, useStore, type Store } from './store';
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
  title = 'Needs you',
  emptyText,
}: {
  problems: readonly Problem[];
  repo?: string | undefined;
  /** LOOK198: the pane's title; the Pool lists call it "Repository issues" and "Machine and runner setup issues". */
  title?: string | undefined;
  /** With it, an empty list still shows the pane and says this. */
  emptyText?: string | undefined;
}) {
  const s = useStore();
  const { hash } = useLocation();
  const [ready, setReady] = useState(() => demoValue('ready') !== '');
  const ids = problems.map((p) => p.id).join();
  useEffect(() => {
    if (hash.startsWith('#problem-'))
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' });
  }, [hash, ids]);
  if (problems.length === 0)
    return emptyText ? (
      <Pane title={title} count={0}>
        <Message tone="note">{emptyText}</Message>
      </Pane>
    ) : null;
  return (
    <>
      <Pane title={title} count={problems.length} tone="problem">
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
  ].filter((r) => !s.flags[`removed-${r}`]);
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
  const [removing, setRemoving] = useState<RepoRow | null>(null);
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
    {
      id: 'remove',
      header: 'Remove',
      cell: (r) => (
        <RowPressAction
          label="Remove"
          name={r.name}
          press={{ onPress: () => setRemoving(r), kind: 'danger' }}
        />
      ),
    },
  ];
  return (
    <Page>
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
      <ProblemsPane
        problems={problems.filter((p) => p.at?.some((x) => x.kind === 'repo'))}
        title="Repository issues"
        emptyText="No repository has an issue."
      />
      {removing ? (
        <Dialog
          title={`Remove ${removing.name} from the pool`}
          onClose={() => setRemoving(null)}
          primary={{
            label: 'Remove',
            kind: 'danger',
            onPress: () => {
              removeRepo(removing.repo);
              setRemoving(null);
            },
          }}
        >
          <p>
            Its jobs stop using your machines. Its workflow files stay as they are; you can add
            the repository again later.
          </p>
        </Dialog>
      ) : null}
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
// The problems of a machine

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

// ---------------------------------------------------------------------------------------------------------------
// Setup index and the Shared services tab

export function SharedScreen() {
  const s = useStore();
  const problems = usePoolProblems();
  const pool = problems.filter((p) => p.at?.some((x) => x.kind === 'pool'));
  const cloud = s.settings.cloud ?? 'off';
  return (
    <Page>
      <PageHeader
        title="Shared services"
        lead={`What every machine and repository uses. ${pool.length ? `${pool.length} ${pool.length === 1 ? 'problem needs' : 'problems need'} you.` : 'Nothing needs you.'}`}
      />
      <Pane title="Shared services" count={4}>
        <RowList
          items={[
            {
              key: 'c',
              title: 'Cloud connectors',
              line:
                cloud === 'off'
                  ? 'Off: every job stays on your machines'
                  : `After ${cloud} minutes of waiting; AWS is coming`,
              to: CLOUD_PATH,
            },
            {
              key: 'r',
              title: 'Image registry',
              line: 'Mirror on, 8.4 GB of 20 GB, 118 pulls today',
              to: REGISTRY_PATH,
            },
            {
              key: 'i',
              title: 'Images',
              line: 'Base images up to date, cached images and layers, 14 GB of caches',
              to: IMAGES_PATH,
            },
            {
              key: 'g',
              title: 'GitHub App',
              line: pool.length
                ? `Needs you: ${pool[0]?.title}${pool.length > 1 ? ` and ${pool.length - 1} more` : ''}`
                : 'Installed on luis-mc, the webhook answers',
              to: GITHUB_PATH,
            },
          ]}
        />
      </Pane>
      <ActionBar
        label="Shared services"
        primary={
          <LinkButton
            kind="primary"
            to={
              pool[0]
                ? placePath({ kind: 'pool', page: 'github' }, pool[0].id)
                : GITHUB_PATH
            }
          >
            {pool.length ? 'Fix the GitHub App' : 'Open the GitHub App'}
          </LinkButton>
        }
      />
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The GitHub App page (pool-wide problems and the pool name)

export function GithubPanel() {
  const s = useStore();
  const problems = usePoolProblems().filter((p) => p.at?.some((x) => x.kind === 'pool'));
  const repos = allRepos(s).length;
  return (
    <>
      <ProblemsPane problems={problems} />
      <Pane title="GitHub App">
        <FactGrid
          items={[
            {
              name: 'App installed',
              value: `The crsp App is installed on luis-mc and sees ${repos} repositories`,
            },
            {
              name: 'Webhooks',
              value: problems.some((p) => p.id === 'webhook')
                ? 'Not answered'
                : 'Answers 200 in 41 ms',
            },
            { name: 'Owners', value: 'luis-mc' },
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
    </>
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
          { to: POOL_PATH, label: 'Pool' },
          { to: machineSetup(m.id), label: m.name },
        ]}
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
              <Link className="ds-link" to={`/jobs/${job.id}`}>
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
      ) : (
        <ActionBar
          label="Runner"
          primary={
            <LinkButton kind="primary" to={machineSetup(m.id)}>
              Open {m.name}
            </LinkButton>
          }
        />
      )}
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
