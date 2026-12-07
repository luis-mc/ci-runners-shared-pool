// LOOK209: the States page of the Review app. One row per state a job or a run can be in, with an example that shows
// it for real (the run or job page opened at a second of the demo clock where it holds), what to look at there, and
// the list that shows the state when a list filters by it. Shared parts only (Page, PageHeader, Table, Status).
// The examples are in the page model of data.ts / scenario.ts (the jobs and runs of the demo timeline), so the same
// job has the same state, steps and log on its page, in the timelines and in the overview counts.
import { Link } from 'react-router-dom';
import { Page, PageHeader, Status, Table, type Column, type StatusKind } from '@crsp/ui';
import { useSim } from './sim';

export const STATES_PATH = '/states';

interface StateRow {
  id: string;
  kind: 'Run' | 'Job';
  state: string;
  glyph: StatusKind;
  /** The example's title, as its list names it. */
  title: string;
  /** Page address, with the demo second where the state holds and `run=none` so the run strip follows the page's data. */
  to: string;
  /** The second of the demo clock the example opens at. */
  at: number;
  look: string;
  /** The filtered list that shows this state, when one filters by it. */
  list?: { to: string; label: string };
}

const job = (id: number, at: number) => `/jobs/${id}?t=${at}`;
const run = (id: number, at: number) => `/runs/${id}?run=none&t=${at}`;

export const STATE_ROWS: readonly StateRow[] = [
  {
    id: 'run-queued',
    kind: 'Run',
    state: 'queued',
    glyph: 'waiting',
    title: 'Heating schedule for the guest room · Validate #213 · home-automation',
    to: run(46930300002, 700),
    at: 700,
    look: 'Its one job waits for a runner: nothing has started, no log yet.',
    list: { to: '/runs', label: 'Runs, live' },
  },
  {
    id: 'run-running',
    kind: 'Run',
    state: 'running',
    glyph: 'running',
    title: 'RELEASE-43: Android wrapper and offline cache · Release #778 · moobable',
    to: run(46930200001, 600),
    at: 600,
    look: 'Some jobs passed, some run, the last one has not been queued yet.',
    list: { to: '/runs', label: 'Runs, live' },
  },
  {
    id: 'run-partly',
    kind: 'Run',
    state: 'partly failed',
    glyph: 'failed',
    title: 'Runner pool: retry a lost job once · CI #1207 · ci-runners-shared-pool',
    to: run(46930400001, 850),
    at: 850,
    look: 'One job failed and the run is still going: the red job, its error and the job that runs on.',
    list: { to: '/runs', label: 'Runs, live' },
  },
  {
    id: 'run-passed',
    kind: 'Run',
    state: 'passed',
    glyph: 'ok',
    title: 'Bump playwright from 1.57.2 to 1.58.0 · CI #96 · padevia',
    to: run(46930200002, 700),
    at: 700,
    look: 'Every job passed; the run took the time of its slowest chain of jobs.',
    list: { to: '/runs/history?result=passed', label: 'Runs history, passed' },
  },
  {
    id: 'run-failed',
    kind: 'Run',
    state: 'failed',
    glyph: 'failed',
    title: 'CSV import for credit unions · CI #58 · personal-finances-management',
    to: run(46930200005, 700),
    at: 700,
    look: 'The failure note names the failed job and its error line; the job after it never started.',
    list: { to: '/runs/history?result=failed', label: 'Runs history, failed' },
  },
  {
    id: 'run-cancelled',
    kind: 'Run',
    state: 'cancelled',
    glyph: 'off',
    title: 'Tokens: spacing scale v3 · CI #203 · shared-product-framework',
    to: run(46930200007, 620),
    at: 620,
    look: 'A newer push cancelled it: the note says why, the running jobs stopped mid-step.',
    list: { to: '/runs/history?result=cancelled', label: 'Runs history, cancelled' },
  },
  {
    id: 'job-upcoming',
    kind: 'Job',
    state: 'upcoming',
    glyph: 'waiting',
    title: 'publish release · Release #778 · moobable',
    to: job(4205, 520),
    at: 520,
    look: 'Not queued yet: it starts after the build jobs. No runner, no steps run, no log.',
  },
  {
    id: 'job-waiting',
    kind: 'Job',
    state: 'waiting',
    glyph: 'waiting',
    title: 'build (macos, arm64) · Release #778 · moobable',
    to: job(4204, 560),
    at: 560,
    look: 'Queued for a runner: how long it waited, its place in line, and why.',
    list: { to: '/jobs?state=waiting', label: 'Jobs, waiting' },
  },
  {
    id: 'job-running',
    kind: 'Job',
    state: 'running',
    glyph: 'running',
    title: 'build (windows, x64) · Release #778 · moobable',
    to: job(4203, 600),
    at: 600,
    look: 'The step that runs is open and its log grows; later steps are not started.',
    list: { to: '/jobs?state=running', label: 'Jobs, running' },
  },
  {
    id: 'job-passed',
    kind: 'Job',
    state: 'passed',
    glyph: 'ok',
    title: 'validate config · Validate #212 · home-automation',
    to: job(4101, 400),
    at: 400,
    look: 'Every step is green and closed; the time it waited and the time it took.',
    list: { to: '/jobs/history?result=passed', label: 'Jobs history, passed' },
  },
  {
    id: 'job-failed',
    kind: 'Job',
    state: 'failed',
    glyph: 'failed',
    title: 'test · CI #58 · personal-finances-management',
    to: job(4241, 700),
    at: 700,
    look: 'The failed step is red and open with its error lines; the step after it was skipped.',
    list: { to: '/jobs/history?result=failed', label: 'Jobs history, failed' },
  },
  {
    id: 'job-cancelled',
    kind: 'Job',
    state: 'cancelled',
    glyph: 'off',
    title: 'build storybook · CI #203 · shared-product-framework',
    to: job(4261, 620),
    at: 620,
    look: 'Stopped mid-step by the cancel: that step is marked cancelled, the rest never started.',
    list: { to: '/jobs/history?result=cancelled', label: 'Jobs history, cancelled' },
  },
  {
    id: 'job-skipped',
    kind: 'Job',
    state: 'skipped',
    glyph: 'off',
    title: 'coverage gate · CI #58 · personal-finances-management',
    to: job(4242, 700),
    at: 700,
    look: 'It never ran because the job it needs failed: no runner, no steps, no log.',
  },
  {
    id: 'job-timed-out',
    kind: 'Job',
    state: 'timed out',
    glyph: 'failed',
    title: 'integration tests · CI #132 · comics-organizer',
    to: job(4411, 900),
    at: 900,
    look: 'The step used its whole time limit: the log ends with the time-out error, the next step was skipped.',
    list: { to: '/jobs/history?result=failed', label: 'Jobs history, failed' },
  },
];

export function StatesScreen() {
  const { jump } = useSim();
  const columns: Column<StateRow>[] = [
    { id: 'kind', header: 'Kind', cell: (r) => r.kind, sort: (r) => r.kind },
    {
      id: 'state',
      header: 'State',
      cell: (r) => <Status kind={r.glyph} word={r.state} />,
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
    </Page>
  );
}
