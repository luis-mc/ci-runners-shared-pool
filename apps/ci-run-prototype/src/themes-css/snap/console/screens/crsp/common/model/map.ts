// CRSP724 WP0: the adapter's pure half. The controller's `Job`, `JobDetail`, `RunSummary` and `RunItem` become the
// prototype's `JobView`, `RunView` and `JobItem` (types.ts). Pure functions of the data and `now` (seconds since 1970):
// no hook here, so a list, a page and a test build the same view from the same record.
import type { Schemas } from '../../../../api/api';
import { jobStateFromApi, runStateFromApi, stepStateFromApi } from '../states';
import { runnerShort } from '../format';
import {
  GITHUB_HOSTED,
  type JobDef,
  type JobItem,
  type JobState,
  type JobView,
  type RunDef,
  type RunView,
  type StepView,
} from './types';

type Job = Schemas['Job'];
type JobDetail = Schemas['JobDetail'];
type RunItem = Schemas['RunItem'];
type RunSummary = Schemas['RunSummary'];

/** An ISO time as seconds since 1970; undefined for a missing or unreadable time. */
export function secs(iso: string | undefined | null): number | undefined {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? undefined : t / 1000;
}

/** The workflow's file name from its path (".github/workflows/ci.yml" stays as it is; a bare name gets the folder). */
const workflowFile = (w: string): string =>
  w.includes('/') ? w : `.github/workflows/${w}`;

/** The run of a record: a `RunItem` (page) or a `RunSummary` (list row). `jobs` are the page ids of its jobs. */
export function runDefOf(r: RunItem | RunSummary, jobs: readonly number[] = []): RunDef {
  const attempts = r.attempts?.length ? r.attempts.length : r.attempt;
  const title = r.title || r.workflow_name || r.workflow;
  const pr =
    r.pull_request !== undefined && r.pull_request !== null
      ? {
          number: r.pull_request,
          title:
            'pull_request_title' in r && r.pull_request_title
              ? r.pull_request_title
              : title,
        }
      : undefined;
  const previous = r.attempts?.filter((a) => a < r.attempt).sort((a, b) => b - a)[0];
  return {
    id: r.id,
    number: r.run_number || undefined,
    title,
    repo: r.repository,
    pr,
    branch: r.branch,
    event: r.trigger,
    actor: r.actor ?? '',
    attempt: r.attempt,
    attempts,
    workflow: r.workflow_name || r.workflow,
    workflowFile: workflowFile(r.workflow),
    sha: r.head_sha.slice(0, 7),
    runsOn: r.runs_on ?? [],
    jobs,
    artifacts: [],
    previousAttempt: previous,
    htmlUrl: r.html_url,
  };
}

/** The job of a record. */
export function jobDefOf(j: Job): JobDef {
  const machine =
    j.runner?.machine_id ??
    j.machine_id ??
    (j.runner_origin === 'hosted' ? GITHUB_HOSTED : '');
  const hosted = j.runner_origin === 'hosted' || machine === GITHUB_HOSTED;
  const queued = secs(j.queued_at) ?? secs(j.created_at) ?? 0;
  const started = secs(j.started_at) ?? secs(j.slot_at) ?? queued;
  const runnerName = j.runner?.name ?? j.runner_name ?? '';
  const machineName = hosted ? 'GitHub-hosted' : (j.runner?.machine_name ?? machine);
  return {
    id: j.id,
    runsOn: j.runs_on ? [j.runs_on] : [],
    carriedFrom: j.carried_from_attempt,
    name: j.job_name,
    runId: j.run_id,
    queuedAt: queued,
    startAt: started,
    machine: hosted ? GITHUB_HOSTED : machine,
    machineName,
    runnerId: hosted ? '' : (j.runner?.id ?? j.runner_id ?? ''),
    runner: runnerName,
    labels: j.labels,
    slot: 0,
    waitWhy: j.wait_text,
    waitReason: j.wait_reason,
    matrix: j.matrix?.length ? j.matrix.join(', ') : undefined,
    needsText: j.needs?.length ? j.needs.join(', ') : undefined,
    needs: j.needs?.length ? [...j.needs] : undefined,
    skipped: j.result === 'skipped',
    timedOut: j.result === 'timed_out',
    htmlUrl: j.html_url,
  };
}

/** The steps of a job: a job from a list has none (only a count). */
export function stepsOf(j: JobDetail | undefined, now: number): StepView[] {
  return (j?.steps ?? []).map((s) => {
    const startedAt = secs(s.started_at);
    const endedAt = secs(s.completed_at);
    const state = stepStateFromApi(s);
    const took =
      s.run_seconds ??
      (startedAt !== undefined ? Math.max(0, (endedAt ?? now) - startedAt) : 0);
    return { n: s.number, name: s.name, state, secs: took, startedAt, endedAt };
  });
}

/** A job of a run record has no steps, only the one that failed (`failed_step`): enough for the failure line. */
function failedStepOf(j: Job | JobDetail): StepView | undefined {
  const f = 'failed_step' in j ? j.failed_step : undefined;
  return f
    ? { n: f.number, name: f.name, state: 'failed', secs: f.seconds ?? 0 }
    : undefined;
}

/** The job at `now`. `run` is the run it belongs to (a list row passes the summary's def). */
export function jobViewOf(j: Job | JobDetail, run: RunDef, now: number): JobView {
  const def = jobDefOf(j);
  const state = jobStateFromApi(j);
  const detail: JobDetail | undefined = 'steps' in j ? j : undefined;
  const steps = stepsOf(detail, now);
  const endedAt =
    secs(j.completed_at) ??
    (state === 'passed' ||
    state === 'failed' ||
    state === 'timed out' ||
    state === 'cancelled'
      ? def.startAt + (j.run_seconds ?? 0)
      : undefined);
  const waited =
    state === 'waiting' || state === 'upcoming'
      ? Math.max(0, now - def.queuedAt)
      : (j.slot_wait_seconds ??
        j.github_wait_seconds ??
        Math.max(0, def.startAt - def.queuedAt));
  const elapsed =
    state === 'running'
      ? Math.max(0, now - def.startAt)
      : state === 'waiting' ||
          state === 'upcoming' ||
          state === 'skipped' ||
          (state === 'cancelled' && j.runs_on?.kind === 'none')
        ? 0
        : (j.run_seconds ?? Math.max(0, (endedAt ?? def.startAt) - def.startAt));
  return {
    def,
    run,
    state,
    waited,
    waitText: j.wait_text,
    elapsed,
    steps,
    current: steps.find((s) => s.state === 'running'),
    failedStep: steps.find((s) => s.state === 'failed') ?? failedStepOf(j),
    seen: j.steps_source === 'rest' ? 'github' : 'runner',
    endedAt,
  };
}

const COUNT_KEYS = [
  'passed',
  'failed',
  'running',
  'waiting',
  'skipped',
  'cancelled',
] as const;

/** A run from the page API: every job is known. */
export function runViewOfItem(r: RunItem, now: number): RunView {
  const def0 = runDefOf(
    r,
    r.jobs.map((j) => j.id),
  );
  const def: RunDef = { ...def0, jobs: r.jobs.map((j) => j.id) };
  const read = r.jobs.map((j) => jobViewOf(j, def, now));
  const base = (j: JobView) => j.def.name.replace(/\s*\(.*\)$/, '');
  const first = new Map<string, number>();
  read.forEach((j, i) => {
    if (!first.has(base(j))) first.set(base(j), i);
  });
  const jobs = [...read].sort(
    (a, b) => (first.get(base(a)) ?? 0) - (first.get(base(b)) ?? 0),
  );
  return runViewOf(def, jobs, r, now);
}

/** A run from a list row: the counts, no jobs. */
export function runViewOfSummary(r: RunSummary, now: number): RunView {
  const def = runDefOf(r);
  const counts = {
    passed: r.jobs_passed ?? 0,
    failed: r.jobs_failed,
    running: 0,
    waiting: 0,
    skipped: r.jobs_skipped ?? 0,
    cancelled: r.jobs_cancelled ?? 0,
  };
  const open = Math.max(0, r.jobs_total - r.jobs_done);
  if (r.state === 'running') counts.running = open;
  if (r.state === 'queued') counts.waiting = open;
  const startAt = secs(r.started_at) ?? secs(r.created_at) ?? now;
  const endedAt = secs(r.completed_at);
  const keys: JobState[] = [
    ...Array<JobState>(counts.failed).fill('failed'),
    ...Array<JobState>(counts.running).fill('running'),
    ...Array<JobState>(counts.waiting).fill('waiting'),
  ];
  return {
    def,
    jobs: [],
    state: runStateFromApi(r, keys),
    elapsed: Math.max(0, (endedAt ?? now) - startAt),
    startAt,
    endedAt,
    jobTotal: r.jobs_total,
    counts,
  };
}

function runViewOf(
  def: RunDef,
  jobs: readonly JobView[],
  r: Pick<RunItem, 'state' | 'result' | 'created_at' | 'started_at' | 'completed_at'>,
  now: number,
): RunView {
  const startAt = secs(r.started_at) ?? secs(r.created_at) ?? now;
  const endedAt = secs(r.completed_at);
  const counts = Object.fromEntries(COUNT_KEYS.map((k) => [k, 0])) as NonNullable<
    RunView['counts']
  >;
  for (const j of jobs) {
    if (j.state === 'unknown') continue; // result not known yet: counted nowhere until GitHub says
    const k =
      j.state === 'timed out' ? 'failed' : j.state === 'upcoming' ? 'waiting' : j.state;
    if (k in counts) counts[k] += 1;
  }
  return {
    def,
    jobs,
    state: runStateFromApi(
      r,
      jobs.map((j) => j.state),
    ),
    elapsed: Math.max(0, (endedAt ?? now) - startAt),
    startAt,
    endedAt,
    jobTotal: jobs.length,
    counts,
  };
}

/** A job as a list row: its run is the minimal record the row carries (title, repository, branch). */
export function jobItemOf(j: Job, now: number): JobItem {
  const run: RunDef = {
    id: j.run_id,
    number: undefined,
    title: j.run_title ?? j.workflow ?? '',
    repo: j.repository,
    pr:
      j.pull_request !== undefined
        ? { number: j.pull_request, title: j.pull_request_title ?? '' }
        : undefined,
    branch: j.branch ?? '',
    event: j.trigger ?? '',
    actor: j.actor ?? '',
    attempt: j.run_attempt,
    attempts: j.run_attempt,
    workflow: j.workflow ?? '',
    workflowFile: workflowFile(j.workflow ?? ''),
    sha: (j.head_sha ?? '').slice(0, 7),
    runsOn: j.runs_on ? [j.runs_on] : [],
    jobs: [],
    artifacts: [],
  };
  const view = jobViewOf(j, run, now);
  const d = view.def;
  const short = d.runner
    ? d.machine === GITHUB_HOSTED
      ? d.runner
      : runnerShort(d.runner, d.machineName)
    : '';
  return {
    id: d.id,
    job: {
      id: String(d.id),
      link: d.id,
      name: d.name,
      machine: d.machine,
      runner: short,
    },
    run,
    view,
    state: view.state,
    waited: view.waited,
    ran: view.elapsed,
    at: view.endedAt ?? now,
  };
}

export const isOpenRun = (s: RunView['state']): boolean =>
  s === 'waiting' || s === 'running' || s === 'failing';
export const isDoneRun = (s: RunView['state']): boolean =>
  s === 'passed' || s === 'failed' || s === 'cancelled';
export const isLiveState = (s: JobState): boolean => s === 'waiting' || s === 'running';
export const isLiveJob = (j: { state: JobState }): boolean => isLiveState(j.state);

/** The machines a run used, in the order of their first job: each with its job count and the runners it used. */
export function machinesOfRun(
  run: RunView,
): { machine: string; name: string; jobs: number; runners: string[] }[] {
  const out = new Map<
    string,
    { machine: string; name: string; jobs: number; runners: string[] }
  >();
  for (const j of run.jobs) {
    if (!j.def.runner) continue;
    const m = j.def.machine;
    const e = out.get(m) ?? { machine: m, name: j.def.machineName, jobs: 0, runners: [] };
    e.jobs += 1;
    const short =
      m === GITHUB_HOSTED ? j.def.runner : runnerShort(j.def.runner, j.def.machineName);
    if (!e.runners.includes(short)) e.runners.push(short);
    out.set(m, e);
  }
  return [...out.values()];
}

export const runnerKey = (j: { machine: string; runner: string }): string =>
  `${j.machine}/${j.runner}`;
