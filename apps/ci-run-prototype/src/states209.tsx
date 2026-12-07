// LOOK209: the States page of the Review app. One row per state a job or a run can be in, with an example that shows
// it for real (the run or job page opened at a second of the demo clock where it holds), what to look at there, and
// the list that shows the state when a list filters by it. Shared parts only (Page, PageHeader, Table, Status).
// LOOK212: the examples are records of the ONE model (model.ts): a plain page id and the second `t` where the state
// holds; the glyph and word come from states.ts, the paths from links.tsx.
import { Link } from 'react-router-dom';
import { Page, PageHeader, Pane, Status, Table, type Column, type StatusKind } from '@crsp/ui';
import { useSim } from './sim';
import type { JobState, RunState } from './model';
import { jobStatus, runStatus } from './states';
import { WIZARD_PHASES, type OpPhase } from './wizards213';
import { JOBS_HISTORY, JOBS_LIVE, RUNS_HISTORY, RUNS_LIVE, jobPath, listPath, repoAddPath, repoRemovePath, runPath, withQuery } from './links';

export const STATES_PATH = '/states';

interface StateRow {
  id: string;
  kind: 'Run' | 'Job';
  state: RunState | JobState;
  /** The example's title, as its list names it. */
  title: string;
  /** Page address, with the demo second where the state holds. */
  to: string;
  /** The second of the demo clock the example opens at. */
  at: number;
  look: string;
  /** The filtered list that shows this state, when one filters by it. */
  list?: { to: string; label: string };
}

const job = (id: number, at: number) => withQuery(jobPath(id), { t: at });
const run = (id: number, at: number) => withQuery(runPath(id), { t: at });
const RUNS = { label: 'Runs, live', to: RUNS_LIVE };
const filtered = (list: string, q: Record<string, string>) => listPath(list, q);

export const STATE_ROWS: readonly StateRow[] = [
  {
    id: 'run-queued',
    kind: 'Run',
    state: 'waiting',
    title: 'Heating schedule for the guest room · Validate #213 · home-automation',
    to: run(46930300002, 700),
    at: 700,
    look: 'Its one job waits for a runner: nothing has started, no log yet.',
    list: RUNS,
  },
  {
    id: 'run-running',
    kind: 'Run',
    state: 'running',
    title: 'RELEASE-43: Android wrapper and offline cache · Release #778 · moobable',
    to: run(46930200001, 600),
    at: 600,
    look: 'Some jobs passed, some run, the last one has not been queued yet.',
    list: RUNS,
  },
  {
    id: 'run-partly',
    kind: 'Run',
    state: 'failing',
    title: 'Runner pool: retry a lost job once · CI #1207 · ci-runners-shared-pool',
    to: run(46930400001, 850),
    at: 850,
    look: 'One job failed and the run is still going: the red job, its error and the job that runs on.',
    list: RUNS,
  },
  {
    id: 'run-passed',
    kind: 'Run',
    state: 'passed',
    title: 'Bump playwright from 1.57.2 to 1.58.0 · CI #96 · padevia',
    to: run(46930200002, 700),
    at: 700,
    look: 'Every job passed; the run took the time of its slowest chain of jobs.',
    list: { to: filtered(RUNS_HISTORY, { result: 'passed' }), label: 'Runs history, passed' },
  },
  {
    id: 'run-failed',
    kind: 'Run',
    state: 'failed',
    title: 'CSV import for credit unions · CI #58 · personal-finances-management',
    to: run(46930200005, 700),
    at: 700,
    look: 'The failure note names the failed job and its error line; the job after it never started.',
    list: { to: filtered(RUNS_HISTORY, { result: 'failed' }), label: 'Runs history, failed' },
  },
  {
    id: 'run-cancelled',
    kind: 'Run',
    state: 'cancelled',
    title: 'Tokens: spacing scale v3 · CI #203 · shared-product-framework',
    to: run(46930200007, 620),
    at: 620,
    look: 'A newer push cancelled it: the note says why, the running jobs stopped mid-step.',
    list: { to: filtered(RUNS_HISTORY, { result: 'cancelled' }), label: 'Runs history, cancelled' },
  },
  {
    id: 'job-upcoming',
    kind: 'Job',
    state: 'upcoming',
    title: 'publish release · Release #778 · moobable',
    to: job(4205, 520),
    at: 520,
    look: 'Not queued yet: it starts after the build jobs. No runner, no steps run, no log.',
  },
  {
    id: 'job-waiting',
    kind: 'Job',
    state: 'waiting',
    title: 'build (macos, arm64) · Release #778 · moobable',
    to: job(4204, 560),
    at: 560,
    look: 'Queued for a runner: how long it waited, its place in line, and why.',
    list: { to: filtered(JOBS_LIVE, { state: 'waiting' }), label: 'Jobs, waiting' },
  },
  {
    id: 'job-running',
    kind: 'Job',
    state: 'running',
    title: 'build (windows, x64) · Release #778 · moobable',
    to: job(4203, 600),
    at: 600,
    look: 'The step that runs is open and its log grows; later steps are not started.',
    list: { to: filtered(JOBS_LIVE, { state: 'running' }), label: 'Jobs, running' },
  },
  {
    id: 'job-passed',
    kind: 'Job',
    state: 'passed',
    title: 'validate config · Validate #212 · home-automation',
    to: job(4101, 400),
    at: 400,
    look: 'Every step is green and closed; the time it waited and the time it took.',
    list: { to: filtered(JOBS_HISTORY, { result: 'passed' }), label: 'Jobs history, passed' },
  },
  {
    id: 'job-failed',
    kind: 'Job',
    state: 'failed',
    title: 'test · CI #58 · personal-finances-management',
    to: job(4241, 700),
    at: 700,
    look: 'The failed step is red and open with its error lines; the step after it was skipped.',
    list: { to: filtered(JOBS_HISTORY, { result: 'failed' }), label: 'Jobs history, failed' },
  },
  {
    id: 'job-cancelled',
    kind: 'Job',
    state: 'cancelled',
    title: 'build storybook · CI #203 · shared-product-framework',
    to: job(4261, 620),
    at: 620,
    look: 'Stopped mid-step by the cancel: that step is marked cancelled, the rest never started.',
    list: { to: filtered(JOBS_HISTORY, { result: 'cancelled' }), label: 'Jobs history, cancelled' },
  },
  {
    id: 'job-skipped',
    kind: 'Job',
    state: 'skipped',
    title: 'coverage gate · CI #58 · personal-finances-management',
    to: job(4242, 700),
    at: 700,
    look: 'It never ran because the job it needs failed: no runner, no steps, no log.',
  },
  {
    id: 'job-timed-out',
    kind: 'Job',
    state: 'timed out',
    title: 'integration tests · CI #132 · comics-organizer',
    to: job(4411, 900),
    at: 900,
    look: 'The step used its whole time limit: the log ends with the time-out error, the next step was skipped.',
    list: { to: filtered(JOBS_HISTORY, { result: 'timed out' }), label: 'Jobs history, timed out' },
  },
];

// LOOK213: the setup wizards, each in every state it can be in (the shared Wizard's phases the setup wizards use).
interface WizardRow {
  id: string;
  wizard: 'Add a repository' | 'Remove a repository';
  state: OpPhase;
  to: string;
  look: string;
}
const WIZARD_STATE: Record<OpPhase, { kind: StatusKind; word: string }> = {
  'first-run': { kind: 'off', word: 'first run' },
  running: { kind: 'running', word: 'running' },
  paused: { kind: 'waiting', word: 'paused' },
  stopped: { kind: 'off', word: 'stopped' },
  failed: { kind: 'failed', word: 'failed' },
  done: { kind: 'ok', word: 'done' },
  'done-after-reload': { kind: 'ok', word: 'done after reload' },
};
const WIZARD_LOOK: Record<'add' | 'remove', Record<OpPhase, string>> = {
  add: {
    'first-run': 'One field; later steps cannot be pressed; Add is the one primary.',
    running: 'Add is busy and says so; Stop shows; the log fills step by step.',
    paused: 'The pull request waits for you; the log says so and I merged it goes on.',
    stopped: 'The step that stopped is marked; Continue picks up there.',
    failed: 'The failed step is red and open at its error; Try again repeats it.',
    done: 'Every log step is green; Open the repository is the next action.',
    'done-after-reload': 'The same result and log, with a note that it finished earlier.',
  },
  remove: {
    'first-run': 'One sentence of facts; Remove is the one primary; Cancel leaves.',
    running: 'Remove is busy and says so; Stop shows during the steps that can stop.',
    paused: 'Waits for a running job to end; Check again goes on.',
    stopped: 'The step that stopped is marked; Continue picks up there.',
    failed: 'The failed step is red and open at its error; Try again repeats it.',
    done: 'Every log step is green; Back to repositories is the next action.',
    'done-after-reload': 'The same result and log, with a note that it finished earlier.',
  },
};
const WIZARD_ROWS: readonly WizardRow[] = (['add', 'remove'] as const).flatMap((k) =>
  WIZARD_PHASES.map((p) => ({
    id: `${k}-${p}`,
    wizard: k === 'add' ? ('Add a repository' as const) : ('Remove a repository' as const),
    state: p,
    to: withQuery(k === 'add' ? repoAddPath(p) : repoRemovePath('luis-mc/padevia', p), { pause: 1 }),
    look: WIZARD_LOOK[k][p],
  })),
);

const statusOf = (r: StateRow) =>
  r.kind === 'Run' ? runStatus(r.state as RunState) : jobStatus(r.state as JobState);

export function StatesScreen() {
  const { jump } = useSim();
  const columns: Column<StateRow>[] = [
    { id: 'kind', header: 'Kind', cell: (r) => r.kind, sort: (r) => r.kind },
    {
      id: 'state',
      header: 'State',
      cell: (r) => <Status {...statusOf(r)} />,
    },
    {
      id: 'example',
      header: 'Example',
      grow: 3,
      cell: (r) => (
        <Link className="ds-link" to={r.to} onClick={() => jump(r.at)}>
          {r.title}
        </Link>
      ),
      title: (r) => r.title,
    },
    { id: 'look', header: 'What to look at', grow: 3, cell: (r) => r.look },
    {
      id: 'list',
      header: 'In a list',
      grow: 1,
      cell: (r) =>
        r.list ? (
          <Link className="ds-link" to={r.list.to}>
            {r.list.label}
          </Link>
        ) : (
          'Page only'
        ),
    },
  ];
  const wizardColumns: Column<WizardRow>[] = [
    { id: 'wizard', header: 'Wizard', cell: (r) => r.wizard, sort: (r) => r.wizard },
    { id: 'state', header: 'State', cell: (r) => <Status {...WIZARD_STATE[r.state]} /> },
    {
      id: 'example',
      header: 'Example',
      grow: 2,
      cell: (r) => (
        <Link className="ds-link" to={r.to}>
          {r.wizard}, {WIZARD_STATE[r.state].word}
        </Link>
      ),
    },
    { id: 'look', header: 'What to look at', grow: 3, cell: (r) => r.look },
  ];
  return (
    <Page>
      <PageHeader
        title="Examples"
        lead="Every state a run and a job can be in, with a real example. An example opens its page at the moment of the demo clock where the state holds."
      />
      <Table
        caption="States of runs and jobs"
        columns={columns}
        rows={STATE_ROWS}
        rowKey={(r) => r.id}
      />
      <Pane title="Setup wizards" count={WIZARD_ROWS.length}>
        <Table
          caption="States of the setup wizards"
          columns={wizardColumns}
          rows={WIZARD_ROWS}
          rowKey={(r) => r.id}
        />
      </Pane>
    </Page>
  );
}
