// Pool > Jobs and Analytics > Run elsewhere (LOOK56): the one list of both, today's Live tab renamed with the filters of
// the old Done tab (range, Group by, export): a search box, the state filter All, Queue, Running and Done, one table and a
// details panel (owner decision 20 Nov 2026, option 11 of CRSP211). Wait reasons say what is happening (UX-29); a
// status is a word, a glyph and a colour (UX-58). Pool > Jobs lists runs, not jobs (owner decision 2 Dec 2026, CRSP521):
// one row per workflow run, its jobs in one line, and Details opens the run's own page with its jobs. There is no
// side card and no Jobs/Runs switch. Run elsewhere stays a list of jobs. The filters sit in a pane beside the list.
import {
  ActionBar,
  Button,
  Cut,
  Empty,
  ExportButton,
  LinkButton,
  ListToolbar,
  Message,
  Progress,
  SearchTable,
  FieldGrid,
  Section,
  Segmented,
  SelectField,
  Stack,
  StateStrip,
  Status,
  Text,
  TextLink,
  fileNameOf,
  formatShortDateTime,
  formatDuration,
  useLayout,
  stateTally,
  useStateStrip,
  type Choice,
  type Column,
} from '@crsp/ui';
import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { unwrap, useClient } from '../../api/api';
import { useMachines } from '../../api/machines';
import { useLoad, type Loaded } from '../../api/hooks';
import { allRepositories } from '../repositories/plans';
import { Load } from '../common';
import { HelpTerm } from '../help/HelpTerm';
import {
  FILTER_KEYS,
  useJobList,
  useResolvedFilter,
  useRunList,
  type Filter,
  type JobsQuery,
  type RunsQuery,
} from './api';
import { csvFile } from './csv';
import {
  fromQueuedJobs,
  fromSummary,
  byRun,
  elapsedSeconds,
  type RunRow,
} from './runList';
import { GroupTab, type GroupBy } from './Groups';
import { classicJobColumns } from './JobColumnsClassic';
import { JobsTemplated } from './JobsTemplated';
import { BranchWords, runColumns, runPath, runStatus } from './RunRows';
import {
  RETENTION_WORDS,
  RUN_AND_JOB_WORDS,
  forecastOf,
  forecastOne,
  jobStatus,
  ranSeconds,
  secondsOrNone,
  startRange,
  waitShort,
  waitWords,
  waitedSeconds,
  workflowFile,
  type Job,
} from './words';

/** Done: shows 25, "Show more" adds 25 up to 100 a page; older ones by filter and range (owner decision 1). */
export const DONE_KEPT = 100;
export const DONE_STEP = 25;
/** Days kept: 90 (owner decision 1 and 2). */
export const KEPT_DAYS = 90;
const RANGES = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
] as const;

const FILTER_NAMES: Record<(typeof FILTER_KEYS)[number], string> = {
  repository: 'repository',
  machine: 'machine',
  runner: 'runner',
  runner_kind: 'runner type',
  backend: 'backend',
  job_type: 'job type',
  branch: 'branch',
};

/** The filters a group row hands to a list, in the address, and what the API makes of them. */
function useFilters(): {
  filter: Filter;
  query: JobsQuery;
  ready: boolean;
  unknown: boolean;
  note: string | undefined;
  clearTo: string;
} {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const filter: Filter = {};
  for (const k of FILTER_KEYS) {
    const v = params.get(k);
    if (v) filter[k] = v;
  }
  const resolved = useResolvedFilter(filter);
  const parts = FILTER_KEYS.flatMap((k) =>
    filter[k]
      ? [
          `${FILTER_NAMES[k]} ${k === 'machine' ? (resolved.machineName ?? filter[k]) : filter[k]}`,
        ]
      : [],
  );
  return {
    filter,
    query: resolved.query,
    ready: resolved.ready,
    unknown: resolved.unknown,
    note: parts.length
      ? `Showing only what belongs to ${parts.join(' and ')}.`
      : undefined,
    clearTo: pathname,
  };
}

function FilterNote({ note, to }: { note: string | undefined; to: string }) {
  if (!note) return null;
  return (
    <Message
      tone="note"
      dismissible={false}
      action={<LinkButton to={to}>Show every job</LinkButton>}
    >
      {note}
    </Message>
  );
}

/** Runner and machine in one cell: "crsp-linuxbox-docker-2 on linux-box". */
function whereWords(j: Job): string {
  return j.runner
    ? `${j.runner.name} on ${j.runner.machine_name ?? 'its machine'}`
    : j.runner_name
      ? `${j.runner_name}`
      : 'not placed yet';
}

function BranchCell({ j }: { j: Job }) {
  return <BranchWords branch={j.branch ?? ''} task={j.task_id} />;
}

function JobCell({ j }: { j: Job }) {
  return (
    <Cut tail={j.run_attempt > 1 ? `, attempt ${j.run_attempt}` : ''}>
      {`${workflowFile(j.workflow ?? 'workflow')} / `}
      <TextLink to={`/pool/jobs/${j.id}`}>{j.job_name}</TextLink>
    </Cut>
  );
}

function StatusCell({ j }: { j: Job }) {
  const s = jobStatus(j);
  // a running job without a start time is still starting (the Pool's "Starting" count)
  const starting = j.state === 'running' && !j.started_at;
  return <Status kind={s.kind} word={starting ? 'starting' : s.word} />;
}

type Kind = 'queue' | 'running' | 'done';
type ColumnsKind = Kind | 'all';

/** The board arrangement of the job list (LOOK100, `jobsBoard`): the job with its repository, run and branch under it,
 * its status, where it runs, when it starts or finished, and why it waits. Everything the plain list shows stays. */
function boardColumns(base: Column<Job>[]): Column<Job>[] {
  const pick = (id: string) => base.find((c) => c.id === id);
  const job = pick('job');
  const status = pick('status');
  const when = pick('when');
  const why = pick('why');
  if (!job || !status || !when || !why) return base;
  return [
    {
      ...job,
      header: 'Job',
      cell: (j) => (
        <Stack gap="tight">
          <JobCell j={j} />
          <Text tone="muted">
            {[j.repository.split('/')[1] ?? j.repository, j.branch, `#${j.run_id}`]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Stack>
      ),
    },
    status,
    {
      id: 'where',
      header: 'Machine',
      cell: (j) => whereWords(j),
      sort: (j) => j.runner?.name ?? '',
      kind: 'grow',
      secondary: true,
    },
    { ...when, header: 'Starts' },
    why,
  ];
}

export function jobColumns(kind: ColumnsKind, now: number, board = false): Column<Job>[] {
  const cols = jobColumnsOf(kind, now);
  return board && kind === 'all' ? boardColumns(cols) : cols;
}

function jobColumnsOf(kind: ColumnsKind, now: number): Column<Job>[] {
  const repo: Column<Job> = {
    id: 'repo',
    header: 'Repository',
    cell: (j) => j.repository.split('/')[1] ?? j.repository,
    sort: (j) => j.repository,
    kind: 'grow',
    grow: 2,
  };
  const job: Column<Job> = {
    id: 'job',
    header: 'Workflow and job',
    cell: (j) => <JobCell j={j} />,
    title: (j) =>
      `${j.workflow ?? 'workflow'} / ${j.job_name}${j.run_attempt > 1 ? `, attempt ${j.run_attempt}` : ''}`,
    sort: (j) => j.job_name,
    kind: 'grow',
    grow: 2,
  };
  const branch: Column<Job> = {
    id: 'branch',
    header: 'Branch',
    cell: (j) => <BranchCell j={j} />,
    middle: (j) => j.branch ?? '',
    title: (j) => j.branch ?? '',
    sort: (j) => j.branch ?? '',
    kind: 'grow',
    grow: 1,
    secondary: true,
  };
  const where: Column<Job> = {
    id: 'where',
    header: 'Runner and machine',
    cell: (j) => whereWords(j),
    sort: (j) => j.runner?.name ?? '',
    kind: 'grow',
    secondary: true,
  };
  const waited: Column<Job> = {
    id: 'waited',
    header: 'Waited',
    cell: (j) => secondsOrNone(waitedSeconds(j, now)),
    sort: (j) => waitedSeconds(j, now) ?? 0,
    secondary: true,
  };
  const ran: Column<Job> = {
    id: 'ran',
    header: 'Ran',
    cell: (j) => secondsOrNone(ranSeconds(j, now)),
    sort: (j) => ranSeconds(j, now) ?? 0,
    secondary: true,
  };
  const status: Column<Job> = {
    id: 'status',
    header: 'Status',
    cell: (j) => <StatusCell j={j} />,
    sort: (j) => jobStatus(j).word,
  };
  if (kind === 'all')
    return [
      repo,
      job,
      branch,
      {
        id: 'when',
        header: 'When',
        cell: (j) =>
          j.state === 'queued'
            ? j.queue_eta
              ? startRange(j.queue_eta)
              : 'not known'
            : j.completed_at
              ? formatShortDateTime(j.completed_at)
              : secondsOrNone(ranSeconds(j, now)),
        sort: (j) => j.completed_at ?? j.queue_eta?.p50 ?? 0,
        secondary: true,
      },
      {
        id: 'why',
        header: 'Why it waits',
        cell: () => null,
        kind: 'grow',
        long: (j) =>
          j.state === 'queued' ? { full: waitWords(j), short: waitShort(j) } : null,
        secondary: true,
      },
      status,
    ];
  if (kind === 'queue')
    return [
      {
        id: 'order',
        header: 'Order',
        cell: (j) => String(j.queue_position ?? ''),
        sort: (j) => j.queue_position ?? 0,
      },
      repo,
      job,
      branch,
      {
        id: 'starts',
        header: 'Starts',
        // The place in line is the Order column; the cell says only when, as the run list does (UX-72, CRSP210).
        cell: (j) => (j.queue_eta ? startRange(j.queue_eta) : 'not known'),
        sort: (j) => j.queue_eta?.p50 ?? 0,
        secondary: true,
      },
      {
        id: 'why',
        header: 'Why it waits',
        cell: () => null,
        kind: 'grow',
        long: (j) => ({ full: waitWords(j), short: waitShort(j) }),
        secondary: true,
      },
      status,
    ];
  if (kind === 'running')
    return [
      repo,
      job,
      branch,
      where,
      {
        id: 'progress',
        header: 'Progress',
        kind: 'grow',
        cell: (j) => {
          const t = ranSeconds(j, now) ?? 0;
          const f = forecastOf(j);
          const known = f.basis !== 'not_enough_history';
          return (
            <Progress
              label={`${j.job_name}, ${formatDuration(t)} of ${known ? forecastOne(f) : 'an unknown time'}`}
              {...(known ? { value: Math.min(t, f.p50), max: f.p50 } : {})}
            />
          );
        },
        secondary: true,
      },
      ran,
      status,
    ];
  return [
    {
      id: 'finished',
      header: 'Finished',
      cell: (j) => (j.completed_at ? formatShortDateTime(j.completed_at) : 'not known'),
      sort: (j) => j.completed_at ?? '',
    },
    repo,
    job,
    branch,
    where,
    waited,
    ran,
    status,
  ];
}

/**
 * The columns of the jobs board of a layout that opens on jobs (LOOK96, Gate Board): job with its repository and run,
 * status, where it runs, when it starts or finished, and why it waits. The branch and the attempt are in the cell's
 * title and on the job's own page.
 */
function boardJobColumns(): Column<Job>[] {
  return [
    {
      id: 'job',
      header: 'Job',
      cell: (j) => (
        <Cut tail={`${j.run_attempt > 1 ? `, attempt ${j.run_attempt}` : ''}`}>
          <TextLink to={`/pool/jobs/${j.id}`}>{j.job_name}</TextLink>
          {` ${j.repository} #${j.run_id}`}
        </Cut>
      ),
      title: (j) =>
        `${j.workflow ?? 'workflow'} / ${j.job_name}${j.branch ? `, ${j.branch}` : ''}`,
      sort: (j) => j.job_name,
      kind: 'grow',
      grow: 3,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (j) => <StatusCell j={j} />,
      sort: (j) => jobStatus(j).word,
    },
    {
      id: 'where',
      header: 'Machine',
      cell: (j) => j.runner?.machine_name ?? j.runner_name ?? 'not placed yet',
      title: whereWords,
      sort: (j) => j.runner?.name ?? '',
      kind: 'grow',
      grow: 2,
    },
    {
      id: 'when',
      header: 'Start',
      cell: (j) =>
        j.state === 'queued'
          ? j.queue_eta
            ? startRange(j.queue_eta)
            : 'not known'
          : j.completed_at
            ? `finished ${formatShortDateTime(j.completed_at)}`
            : j.started_at
              ? `since ${formatShortDateTime(j.started_at)}`
              : 'not known',
      sort: (j) => j.completed_at ?? j.queue_eta?.p50 ?? 0,
      kind: 'grow',
      grow: 2,
    },
    {
      id: 'why',
      header: 'Why it waits',
      cell: () => null,
      kind: 'grow',
      long: (j) =>
        j.state === 'queued' ? { full: waitWords(j), short: waitShort(j) } : null,
    },
  ];
}

/** Jobs another runner runs (the old pool, for one) are not crsp's to run: they have their own filter (owner decision D7). */
export const runsElsewhere = (j: Job): boolean => j.runner_origin === 'other';

/** The runner of a job run elsewhere, with its group and labels, in words. */
export function elsewhereWords(j: Job): string {
  const labels = j.runner_labels?.length
    ? `labels ${j.runner_labels.join(', ')}`
    : undefined;
  const group = j.runner_group ? `group ${j.runner_group}` : undefined;
  const detail = [group, labels].filter(Boolean).join('; ');
  return `${j.runner_name ?? 'another runner'}${detail ? ` (${detail})` : ''}`;
}

const elsewhereColumn: Column<Job> = {
  id: 'elsewhere',
  header: 'Runner and labels',
  cell: (j) => elsewhereWords(j),
  sort: (j) => j.runner_name ?? '',
  kind: 'grow',
  grow: 2,
};

type View = 'runs' | 'jobs';
const VIEWS: readonly { value: View; label: string }[] = [
  { value: 'jobs', label: 'Jobs' },
  { value: 'runs', label: 'Runs' },
];

/** The Result filter (owner decision 2 Dec 2026): what a run is doing, or how it ended. `done` is an old address. */
type StateFilter =
  'all' | 'queued' | 'running' | 'success' | 'failure' | 'cancelled' | 'done';
const STATES: readonly { value: StateFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'queued', label: 'Waiting' },
  { value: 'running', label: 'Running' },
  { value: 'success', label: 'Passed' },
  { value: 'failure', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
];
/** The `crsp` command that lists the same jobs, per state (shown where the layout shows command lines, CRSP511). */
const STATE_CLI: Record<StateFilter, string> = {
  all: 'crsp job list',
  queued: 'crsp job list --state queued',
  running: 'crsp job list --state running',
  success: 'crsp job list --result success',
  failure: 'crsp job list --result failure',
  cancelled: 'crsp job list --result cancelled',
  done: 'crsp history',
};
const KIND_OF: Record<Exclude<StateFilter, 'all'>, Kind> = {
  queued: 'queue',
  running: 'running',
  success: 'done',
  failure: 'done',
  cancelled: 'done',
  done: 'done',
};
const TITLES: Record<StateFilter, string> = {
  all: 'All',
  queued: 'Waiting',
  running: 'Running',
  success: 'Passed',
  failure: 'Failed',
  cancelled: 'Cancelled',
  done: 'Done',
};
const DONE_HINT: Record<View, string> = {
  runs: 'Finished runs, newest first. Details opens the run with its jobs.',
  jobs: 'The last finished jobs, newest first.',
};
const HINTS: Record<StateFilter, Record<View, string>> = {
  all: {
    runs: 'Waiting runs first, then running, then the latest finished. Details opens the run with its jobs.',
    jobs: 'Waiting jobs first, then running, then the latest finished.',
  },
  queued: {
    runs: 'Runs with jobs waiting: since when, and what each waits for.',
    jobs: 'Every waiting job in the order it will be placed. A job that waits says why and when it should start.',
  },
  running: {
    runs: 'Runs in progress: how long, and how their jobs stand.',
    jobs: 'What each job does now, on which runner, and how far it is against its forecast.',
  },
  success: DONE_HINT,
  failure: DONE_HINT,
  cancelled: DONE_HINT,
  done: DONE_HINT,
};
const EMPTY: Record<StateFilter, string> = {
  all: 'No run yet. Runs show here when a workflow has run on the pool.',
  queued: 'Nothing is waiting. Every job has a slot.',
  running: 'No run is in progress.',
  success: 'No run has passed in this range.',
  failure: 'No run has failed in this range.',
  cancelled: 'No run was cancelled in this range.',
  done: 'No finished runs yet. Runs show here when a workflow has run on the pool.',
};
const WHAT: Record<StateFilter, string> = {
  all: 'the list',
  queued: 'the waiting runs',
  running: 'the running list',
  success: 'the passed runs',
  failure: 'the failed runs',
  cancelled: 'the cancelled runs',
  done: 'the done list',
};
const GROUPS: readonly { value: GroupBy; label: string }[] = [
  { value: 'repository', label: 'Repository' },
  { value: 'machine', label: 'Machine' },
  { value: 'runner', label: 'Runner' },
  { value: 'runner-type', label: 'Runner type' },
  { value: 'job-type', label: 'Job type' },
];

/** Every row of a filter, page after page: the files of the screen hold all of it, not one page. */
async function allPages<T>(
  read: (
    cursor: string | undefined,
  ) => Promise<{ items: T[]; next_cursor?: string | undefined }>,
): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 100; page += 1) {
    const res = await read(cursor);
    out.push(...res.items);
    cursor = res.next_cursor;
    if (!cursor) break;
  }
  return out;
}

const DAY_MS = 86_400_000;

interface Part {
  on: boolean;
  result: Loaded<unknown>;
  reload: () => void;
}

/** The lists of one screen as one: loading until every list that is asked for is there, failed when one failed. */
function together(parts: readonly Part[]): { result: Loaded<true>; reload: () => void } {
  const on = parts.filter((p) => p.on);
  const reload = () => on.forEach((p) => p.reload());
  const loading = on.some((p) => p.result.state === 'loading');
  if (loading) return { result: { state: 'loading' }, reload };
  const bad = on.find((p) => p.result.state === 'failed');
  const loadedAt = Date.now();
  if (bad && bad.result.state === 'failed') {
    const had = on.every(
      (p) => p.result.state !== 'failed' || p.result.data !== undefined,
    );
    return {
      result: {
        state: 'failed',
        error: bad.result.error,
        ...(had ? { data: true as const, loadedAt } : {}),
      },
      reload,
    };
  }
  return { result: { state: 'ready', data: true, loadedAt }, reload };
}

const dataOf = <T,>(r: Loaded<T>, off: boolean): T | undefined =>
  off ? undefined : r.state === 'loading' ? undefined : (r as { data?: T }).data;

const ANY = '';

/** The options of the Repository, Machine and Branch filters: what the pool knows, and the value in the address. */
function useFilterChoices(
  filter: Filter,
  branches: readonly string[],
): { repository: Choice[]; machine: Choice[]; branch: Choice[] } {
  const client = useClient();
  const repos = useLoad(() => allRepositories(client, { pool: 'on' }), []);
  const machines = useMachines();
  const withValue = (list: Choice[], value: string | undefined, label?: string) =>
    value && !list.some((c) => c.value === value)
      ? [...list, { value, label: label ?? value }]
      : list;
  const repoList: Choice[] =
    repos.result.state === 'ready'
      ? repos.result.data.items.map((r) => ({ value: r.full_name, label: r.full_name }))
      : [];
  const machineList: Choice[] =
    machines.result.state === 'ready'
      ? machines.result.data.items.map((m) => ({ value: m.id, label: m.name }))
      : [];
  const branchList: Choice[] = [...new Set(branches)]
    .sort()
    .map((b) => ({ value: b, label: b }));
  return {
    repository: [
      { value: ANY, label: 'All repositories' },
      ...withValue(repoList, filter.repository),
    ],
    machine: [
      { value: ANY, label: 'All machines' },
      ...withValue(machineList, filter.machine),
    ],
    branch: [
      { value: ANY, label: 'Any branch' },
      ...withValue(branchList, filter.branch),
    ],
  };
}

const RUNNER_TYPES: Choice[] = [
  { value: ANY, label: 'Any' },
  { value: 'persistent', label: 'Persistent' },
  { value: 'ephemeral', label: 'Ephemeral' },
];

type Tab = 'jobs' | 'elsewhere';

function JobsListTab({ tab }: { tab: Tab }) {
  const look = useLayout();
  const own = look.screens?.jobs;
  const Template = tab === 'jobs' ? own : undefined;
  const f = useFilters();
  const client = useClient();
  const [params, setParams] = useSearchParams();
  const change = (edit: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(params);
    edit(next);
    setParams(next, { replace: true });
  };
  // Run elsewhere lists jobs: the API has no runner_origin filter, so this one filters in the browser.
  const elsewhere = tab === 'elsewhere';
  // LOOK90 / LOOK94 / LOOK96 / LOOK100: a layout that lists jobs (`listsJobs`), has `jobsView` (Terminal), `jobsFirst`
  // (Gate Board) or `jobsBoard` (Pixel) opens on one row per job and offers the runs by a choice (?view=runs). Others:
  // runs, as before.
  const jobsView = look.jobsView === true && !elsewhere;
  const jobsFirst = look.jobsFirst === true && !elsewhere && tab === 'jobs';
  const jobsBoard = look.jobsBoard === true && !elsewhere;
  const byJob =
    (Template?.listsJobs === true || jobsView) && params.get('view') !== 'runs';
  const view: View =
    elsewhere || byJob || ((jobsFirst || jobsBoard) && params.get('view') !== 'runs')
      ? 'jobs'
      : 'runs';
  const rawState = params.get('state');
  const state: StateFilter =
    rawState === 'done'
      ? 'done'
      : (STATES.find((s) => s.value === rawState)?.value ?? 'all');
  // Passed, Failed and Cancelled are finished runs of one result.
  const finished = state === 'success' || state === 'failure' || state === 'cancelled';
  const result = finished ? { result: state } : {};
  const rawGroup = params.get('group');
  const group =
    tab === 'jobs' ? GROUPS.find((g) => g.value === rawGroup)?.value : undefined;
  // The words are kept in the page, not in the address: an address that changes at every key draws the page again.
  const [q, setQuery] = useState(params.get('q') ?? '');
  const mine = (items: Job[], s: 'queued' | 'running' | 'done'): Job[] =>
    elsewhere
      ? items.filter(runsElsewhere)
      : s === 'done'
        ? items
        : items.filter((j) => !runsElsewhere(j));
  const days = RANGES.some((r) => r.value === params.get('days'))
    ? (params.get('days') as string)
    : String(KEPT_DAYS);
  const [shown, setShown] = useState(DONE_STEP);
  const want = (s: 'queued' | 'running' | 'done') =>
    state === 'all' || (s === 'done' ? finished || state === 'done' : state === s);
  // The range starts at a whole minute, so the question stays the same between two renders and the list does not
  // ask again on every render.
  const minute = Math.floor(Date.now() / 60_000) * 60_000;
  const from = new Date(minute - Number(days) * DAY_MS).toISOString();
  const wait = !f.ready || f.unknown || group !== undefined;
  const queuedQuery: JobsQuery = { ...f.query, state: 'queued', limit: 100 };
  const runningQuery: JobsQuery = { ...f.query, state: 'running', limit: 100 };
  const doneQuery: JobsQuery = {
    ...f.query,
    state: 'done',
    limit: shown,
    from,
    ...result,
  };
  // Runs take the repository and the branch only; a filter on a runner or a machine shows jobs.
  const runsOf = (s: 'running' | 'done'): RunsQuery => ({
    state: s,
    limit: s === 'done' ? shown : 100,
    ...(f.query.repository_id !== undefined
      ? { repository_id: f.query.repository_id }
      : {}),
    ...(f.query.branch ? { branch: f.query.branch } : {}),
    ...(s === 'done' ? { from, ...result } : {}),
  });
  const queued = useJobList(queuedQuery, true, wait || !want('queued'));
  const runningJobs = useJobList(runningQuery, true, wait || !want('running'));
  const doneJobs = useJobList(doneQuery, false, wait || !want('done') || view !== 'jobs');
  const runningRuns = useRunList(
    runsOf('running'),
    true,
    wait || !want('running') || view !== 'runs',
  );
  const doneRuns = useRunList(
    runsOf('done'),
    false,
    wait || !want('done') || view !== 'runs',
  );
  const navigate = useNavigate();
  const withStrip = useStateStrip();
  const { search } = useLocation();
  const live = Date.now();
  const unit = view === 'runs' ? 'runs' : 'jobs';
  const all = together([
    { on: !wait && want('queued'), result: queued.result, reload: queued.reload },
    {
      on: !wait && want('running'),
      result: runningJobs.result,
      reload: runningJobs.reload,
    },
    {
      on: !wait && want('running') && view === 'runs',
      result: runningRuns.result,
      reload: runningRuns.reload,
    },
    {
      on: !wait && want('done') && view === 'jobs',
      result: doneJobs.result,
      reload: doneJobs.reload,
    },
    {
      on: !wait && want('done') && view === 'runs',
      result: doneRuns.result,
      reload: doneRuns.reload,
    },
  ]);

  const exportRows = async () => {
    const runsQuery = runsOf('done');
    if (view === 'runs') {
      const rows = await allPages((cursor) =>
        unwrap(
          client.GET('/api/v1/runs', {
            params: {
              query: { ...runsQuery, limit: 100, ...(cursor ? { cursor } : {}) },
            },
          }),
        ),
      );
      return csvFile(
        'crsp-done-runs.csv',
        [
          'repository',
          'workflow',
          'run',
          'attempt',
          'branch',
          'commit',
          'event',
          'jobs_done',
          'jobs_total',
          'total_seconds',
          'result',
        ],
        rows.map((r) => {
          const row = fromSummary(r);
          return [
            r.repository,
            r.workflow,
            r.id,
            r.attempt,
            r.branch,
            r.head_sha.slice(0, 7),
            r.pull_request ? `PR ${r.pull_request}` : r.trigger,
            r.jobs_done,
            r.jobs_total,
            Math.round(elapsedSeconds(row, live)),
            jobStatus(r).word,
          ];
        }),
      );
    }
    const { limit: _limit, ...filterOnly } = doneQuery;
    const res = await client.GET('/api/v1/exports/jobs', {
      params: { query: { ...filterOnly, format: 'csv' } },
      parseAs: 'blob',
    });
    if (!res.response.ok) {
      const env = res.error as { error?: { message?: string } } | undefined;
      throw new Error(
        env?.error?.message ?? `The controller answered ${res.response.status}.`,
      );
    }
    return {
      blob: res.data as Blob,
      filename: fileNameOf(res.response.headers.get('Content-Disposition')),
    };
  };

  // The rows of every state in scope: waiting first, then running, then the latest finished.
  const runRows: RunRow[] = [
    ...(want('queued')
      ? fromQueuedJobs(mine(dataOf(queued.result, false)?.items ?? [], 'queued'))
      : []),
    ...(want('running')
      ? (dataOf(runningRuns.result, false)?.items ?? []).map((r) =>
          fromSummary(
            r,
            new Map(),
            byRun(mine(dataOf(runningJobs.result, false)?.items ?? [], 'running')),
          ),
        )
      : []),
    ...(want('done')
      ? (dataOf(doneRuns.result, false)?.items ?? []).map((r) => fromSummary(r))
      : []),
  ];
  const jobRows: Job[] = [
    ...(want('queued') ? mine(dataOf(queued.result, false)?.items ?? [], 'queued') : []),
    ...(want('running')
      ? mine(dataOf(runningJobs.result, false)?.items ?? [], 'running')
      : []),
    ...(want('done') ? mine(dataOf(doneJobs.result, false)?.items ?? [], 'done') : []),
  ];
  const donePage =
    view === 'runs' ? dataOf(doneRuns.result, false) : dataOf(doneJobs.result, false);
  const canMore =
    want('done') && donePage?.next_cursor !== undefined && shown < DONE_KEPT;
  const rowCount = view === 'runs' ? runRows.length : jobRows.length;
  const doneCount = (view === 'runs' ? runRows : jobRows).filter(
    (r) => r.state === 'done',
  ).length;

  const countOf = (r: typeof queued.result, s: 'queued' | 'running') => {
    const d = dataOf(r, false);
    return d ? mine(d.items, s).length : undefined;
  };
  // How many each state holds, where the list has them (the jobs view; a state not loaded has no count).
  const counts: Record<Exclude<StateFilter, 'all'>, number | undefined> = {
    queued: want('queued') ? countOf(queued.result, 'queued') : undefined,
    running: want('running') ? countOf(runningJobs.result, 'running') : undefined,
    done:
      want('done') && view === 'jobs'
        ? (dataOf(doneJobs.result, false)?.total ?? undefined)
        : undefined,
    // A result has its count only while it is the one chosen: the finished list is then that result.
    success: undefined,
    failure: undefined,
    cancelled: undefined,
  };
  if (state === 'success' || state === 'failure' || state === 'cancelled')
    counts[state] = counts.done;
  if (view !== 'jobs') counts.queued = counts.running = undefined;
  const allCount =
    counts.queued !== undefined &&
    counts.running !== undefined &&
    counts.done !== undefined
      ? counts.queued + counts.running + counts.done
      : undefined;
  const filters = (
    <>
      <Segmented<StateFilter>
        label="Result"
        options={STATES.map((o) => ({
          ...o,
          count: o.value === 'all' ? allCount : counts[o.value],
          cli: STATE_CLI[o.value],
        }))}
        value={state}
        onChange={(v) => {
          change((n) => n.set('state', v || 'all'));
          setShown(DONE_STEP);
        }}
        allLabel={null}
      />
      {jobsView || jobsFirst ? (
        <Segmented<View>
          label={jobsFirst ? 'View' : 'Show'}
          options={VIEWS}
          value={view}
          onChange={(v) => {
            change((n) => (v === 'runs' ? n.set('view', 'runs') : n.delete('view')));
            setShown(DONE_STEP);
          }}
          allLabel={null}
        />
      ) : null}
      {elsewhere ? <HelpTerm term="elsewhere" /> : null}
    </>
  );

  // Grouped, the list is gone and so is its filter pane: the same two choices stay in a bar of their own, so the
  // reader can go back (LOOK62). Otherwise they are fields of the pane.
  // Done adds its own choices, in a bar of their own so the bar of the list stays one row: the range of the finished
  // work, and one Group by choice in place of the five By tabs (UX-74).
  const doneBar =
    tab === 'jobs' && group ? (
      <ListToolbar
        label="Range and grouping"
        filters={
          <>
            <Segmented
              label="Range"
              options={RANGES}
              value={days}
              onChange={(v) => {
                change((n) => n.set('days', v || String(KEPT_DAYS)));
                setShown(DONE_STEP);
              }}
              allLabel={null}
            />
            <Segmented<GroupBy>
              label="Group by"
              options={GROUPS}
              value={group ?? ''}
              onChange={(v) => change((n) => (v ? n.set('group', v) : n.delete('group')))}
              allLabel="None"
            />
          </>
        }
      />
    ) : null;

  const choices = useFilterChoices(
    f.filter,
    jobRows.flatMap((j) => (j.branch ? [j.branch] : [])),
  );
  const set1 = (key: string) => (v: string) =>
    change((n) => (v ? n.set(key, v) : n.delete(key)));
  const paneSpec =
    tab === 'jobs' && !group
      ? {
          summary: [
            `State: ${TITLES[state]}`,
            RANGES.find((r) => r.value === days)?.label ?? `Last ${days} days`,
            `Group: none`,
            ...FILTER_KEYS.flatMap((k) =>
              f.filter[k] ? [`${FILTER_NAMES[k]}: ${f.filter[k]}`] : [],
            ),
          ],
          children: (
            <>
              <SelectField
                label="Range"
                width="full"
                value={days}
                choices={RANGES}
                onChange={(v) => {
                  set1('days')(v === String(KEPT_DAYS) ? '' : v);
                  setShown(DONE_STEP);
                }}
              />
              <SelectField
                label="Group by"
                width="full"
                value=""
                choices={[{ value: '', label: 'No grouping' }, ...GROUPS]}
                onChange={set1('group')}
              />
              <SelectField
                label="Repository"
                width="full"
                value={f.filter.repository ?? ANY}
                choices={choices.repository}
                onChange={set1('repository')}
              />
              <SelectField
                label="Machine"
                width="full"
                value={f.filter.machine ?? ANY}
                choices={choices.machine}
                onChange={set1('machine')}
              />
              <SelectField
                label="Runner type"
                width="full"
                value={f.filter.runner_kind ?? ANY}
                choices={RUNNER_TYPES}
                onChange={set1('runner_kind')}
              />
              <SelectField
                label="Branch"
                width="full"
                value={f.filter.branch ?? ANY}
                choices={choices.branch}
                onChange={set1('branch')}
              />
            </>
          ),
        }
      : undefined;
  // Terminal (jobsView): the filters are a section of their own under the toolbar, as the prototype draws them.
  const pane = jobsView ? undefined : paneSpec;
  const toolbarBelow =
    jobsView && paneSpec ? (
      <Section title="Filters" hint={paneSpec.summary.join(' · ')}>
        <FieldGrid>{paneSpec.children}</FieldGrid>
      </Section>
    ) : undefined;
  const caption = `${TITLES[state]} ${unit}`;
  const below = (
    <>
      {canMore ? (
        <Button onPress={() => setShown((n) => Math.min(DONE_KEPT, n + DONE_STEP))}>
          Show 25 more
        </Button>
      ) : null}
      {want('done') && rowCount > 0 ? (
        <Text tone="muted">
          {`Showing ${doneCount} of ${donePage?.total ?? doneCount} finished ${unit} in the last ${days} days. ${
            donePage?.next_cursor !== undefined && shown >= DONE_KEPT
              ? `A page holds at most ${DONE_KEPT}: choose a shorter range or a filter to see others. `
              : ''
          }Jobs are kept ${KEPT_DAYS} days. ${RETENTION_WORDS}`}
        </Text>
      ) : null}
    </>
  );
  const emptyWords = elsewhere
    ? 'No job runs on another runner.'
    : f.note
      ? `No ${unit.slice(0, -1)} matches this filter.`
      : EMPTY[state];
  const common = {
    label: elsewhere ? 'Run elsewhere' : TITLES[state],
    title: elsewhere
      ? 'Run elsewhere'
      : state === 'all'
        ? view === 'runs'
          ? 'Runs'
          : 'Jobs'
        : TITLES[state],
    hint: HINTS[state][view],
    query: q,
    onQuery: setQuery,
    filters,
    count: view === 'runs' ? 'One row per run' : 'One row per job',
    caption,
    below,
    empty: q ? undefined : emptyWords,
    expandLabel: 'Details',
    filterPane: pane,
    toolbarBelow,
    cli: elsewhere ? undefined : STATE_CLI[state],
  };
  const state1 = state === 'all' ? undefined : KIND_OF[state];

  const body = () => {
    if (group) return <GroupTab by={group} />;
    if (f.unknown)
      return (
        <Empty title="This repository is not on the list of repositories, so no run belongs to it." />
      );
    if (!f.ready) return null;
    return (
      <Load result={all.result} what={WHAT[state]} reload={all.reload}>
        {() =>
          view === 'runs' ? (
            <SearchTable<RunRow>
              {...common}
              rows={runRows}
              text={(r) =>
                [
                  r.repository,
                  r.workflow,
                  r.branch,
                  r.task_id ?? '',
                  `#${r.id}`,
                  r.state,
                  runStatus(r).word,
                  ...r.running.map((j) => j.job_name),
                  ...r.queued.map((j) => j.job_name),
                ].join(' ')
              }
              fields={{
                repo: (r) => r.repository,
                state: (r) => `${r.state} ${runStatus(r).word}`,
                runner: (r) =>
                  r.running.map((j) => j.runner?.name ?? j.runner_name ?? '').join(' '),
                branch: (r) => r.branch,
                job: (r) =>
                  [
                    r.workflow,
                    ...r.running.map((j) => j.job_name),
                    ...r.queued.map((j) => j.job_name),
                  ].join(' '),
              }}
              columns={runColumns('all', live)}
              rowKey={(r) => `${r.id}-${r.attempt}`}
              rowLabel={(r) => `${r.workflow} run ${r.id}`}
              onOpen={(r) => void navigate(runPath(r, search))}
              action={{
                label: 'Details',
                to: (r: RunRow) => runPath(r, search),
                name: (r) => `${r.workflow} run ${r.id}`,
              }}
            />
          ) : (
            <SearchTable<Job>
              {...common}
              rows={jobRows}
              summary={
                withStrip ? (
                  <StateStrip
                    label={`${jobRows.length} jobs`}
                    items={stateTally(jobRows, (j) => {
                      const s = jobStatus(j);
                      return { key: s.word, ...s };
                    })}
                  />
                ) : undefined
              }
              text={(j) =>
                [
                  j.repository,
                  j.workflow ?? '',
                  j.job_name,
                  j.branch ?? '',
                  `#${j.run_id}`,
                  j.state,
                  jobStatus(j).word,
                  whereWords(j),
                  elsewhereWords(j),
                ].join(' ')
              }
              fields={{
                repo: (j) => j.repository,
                state: (j) => `${j.state} ${jobStatus(j).word}`,
                runner: (j) => `${whereWords(j)} ${j.runner_name ?? ''}`,
                branch: (j) => j.branch ?? '',
                job: (j) => `${j.workflow ?? ''} ${j.job_name}`,
              }}
              columns={
                byJob
                  ? classicJobColumns()
                  : withElsewhere(
                      jobsFirst
                        ? boardJobColumns()
                        : jobColumns(state1 ?? 'all', live, jobsBoard),
                      elsewhere,
                    )
              }
              rowKey={(j) => String(j.id)}
              rowLabel={(j) => j.job_name}
              onOpen={(j: Job) => void navigate(`/pool/jobs/${j.id}`)}
              {...(byJob
                ? {}
                : {
                    action: {
                      label: 'Open job',
                      to: (j: Job) => `/pool/jobs/${j.id}`,
                      name: (j: Job) => j.job_name,
                    },
                  })}
            />
          )
        }
      </Load>
    );
  };

  const list = (
    <Stack>
      {jobsBoard && (
        <Segmented<View>
          label="List"
          options={[
            { value: 'jobs', label: 'Jobs' },
            { value: 'runs', label: 'Runs' },
          ]}
          value={view}
          onChange={(v) =>
            change((n) => (v === 'runs' ? n.set('view', 'runs') : n.delete('view')))
          }
          allLabel={null}
        />
      )}
      {tab === 'jobs' && <Text tone="muted">{RUN_AND_JOB_WORDS}</Text>}
      <FilterNote note={f.note} to={f.clearTo} />
      {doneBar}
      {body()}
    </Stack>
  );
  const actions = (
    <ActionBar
      primary={
        tab === 'jobs' ? (
          <ExportButton
            what={`done ${unit}`}
            run={exportRows}
            label="Export CSV"
            primary
          />
        ) : (
          <LinkButton to="/setup/runners/add" kind="primary">
            Add runners
          </LinkButton>
        )
      }
    />
  );
  const page = (
    <>
      {list}
      {actions}
    </>
  );
  // CRSP508: a layout may arrange the list its own way, over the same list and export.
  if (!Template) return page;
  return <JobsTemplated Template={Template} list={list} actions={actions} page={page} />;
}

/** Run elsewhere names the runner and its labels where a crsp list names the runner and machine. */
function withElsewhere(cols: Column<Job>[], on: boolean): Column<Job>[] {
  if (!on) return cols;
  if (cols.some((c) => c.id === 'where'))
    return cols.map((c) => (c.id === 'where' ? elsewhereColumn : c));
  return cols.flatMap((c) => (c.id === 'branch' ? [c, elsewhereColumn] : [c]));
}

export const JobsTab = () => <JobsListTab tab="jobs" />;
export const ElsewhereTab = () => <JobsListTab tab="elsewhere" />;
