// The words of the run page (LOOK178, prototype runs7 `Run7Screen`): the state of a run and of a job in the prototype's
// seven words, the result line, the failure sentence, one sentence per job, and the lines of the annotation and
// artifact panes. Pure functions over the API's RunItem; the page passes data only (Q-R9: derived here, no API change).
import { formatDateTime, formatDuration, formatSize, type StatusKind } from '@crsp/ui';
import type { Schemas } from '../../api/api';
import { waitWords, type Job } from './words';

type RunItem = Schemas['RunItem'];
type Annotation = Schemas['RunAnnotation'];

/** The prototype's states of a job: `queued` is "not queued yet" (it waits for a job it needs, no reason to wait). */
export type JobKind =
  'failed' | 'waiting' | 'running' | 'passed' | 'skipped' | 'cancelled' | 'queued';

export type RunKind = 'failed' | 'waiting' | 'running' | 'passed' | 'cancelled';

const FAILED_RESULTS: readonly string[] = ['failure', 'timed_out', 'lost'];

export function jobKind(j: Pick<Job, 'state' | 'result' | 'wait_reason'>): JobKind {
  if (j.state === 'running') return 'running';
  if (j.state === 'queued') return j.wait_reason ? 'waiting' : 'queued';
  if (j.result === 'success') return 'passed';
  if (j.result === 'skipped') return 'skipped';
  if (j.result === 'cancelled') return 'cancelled';
  return FAILED_RESULTS.includes(j.result ?? '') || j.result === undefined
    ? 'failed'
    : 'passed';
}

export const JOB_WORD: Record<JobKind, string> = {
  failed: 'failed',
  waiting: 'waiting',
  running: 'running',
  passed: 'passed',
  skipped: 'skipped',
  cancelled: 'cancelled',
  queued: 'not queued yet',
};

export const JOB_STATUS: Record<JobKind, StatusKind> = {
  failed: 'failed',
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  skipped: 'off',
  cancelled: 'off',
  queued: 'off',
};

/** Problems first, then what runs, then the rest (the prototype's `rank`). */
export const JOB_RANK: Record<JobKind, number> = {
  failed: 0,
  waiting: 1,
  running: 2,
  queued: 3,
  cancelled: 4,
  skipped: 5,
  passed: 6,
};

export const kindsOf = (run: RunItem): JobKind[] => run.jobs.map(jobKind);

export function runKind(run: RunItem): RunKind {
  const kinds = kindsOf(run);
  if (run.state === 'queued') return 'waiting';
  if (run.state === 'running')
    return kinds.includes('running') || !kinds.includes('waiting')
      ? 'running'
      : 'waiting';
  if (run.result === 'success') return 'passed';
  if (run.result === 'cancelled') return 'cancelled';
  if (run.result) return 'failed';
  if (kinds.includes('failed')) return 'failed';
  if (kinds.includes('cancelled')) return 'cancelled';
  return 'passed';
}

export const RUN_STATUS: Record<RunKind, StatusKind> = {
  failed: 'failed',
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  cancelled: 'off',
};

/** True while the run can still change: Stop is the action, not Re-run. */
export const isLive = (run: RunItem): boolean => run.state !== 'done';

/** "1 failed, 2 waiting, 3 passed, 1 not queued yet": the kinds that exist, in the prototype's order. */
export function countsLine(run: RunItem): string {
  const kinds = kindsOf(run);
  return (
    ['failed', 'waiting', 'running', 'passed', 'skipped', 'cancelled', 'queued'] as const
  )
    .map((k) => [k, kinds.filter((x) => x === k).length] as const)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${n} ${JOB_WORD[k]}`)
    .join(', ');
}

/** "for 4m 10s" while it goes, else "09:00 to 09:05". */
export function whenLine(run: RunItem, now: number): string {
  const start = run.started_at ?? run.created_at;
  if (isLive(run))
    return `for ${formatDuration(Math.max(0, Math.round((now - Date.parse(start)) / 1000)))}`;
  return run.completed_at
    ? `${formatDateTime(start)} to ${formatDateTime(run.completed_at)}`
    : `from ${formatDateTime(start)}`;
}

export const shortSha = (sha: string): string => sha.slice(0, 7);

/** The page lead: "octo/app · ci.yml · main · push · started by luis · attempt 2 · commit a1b2c3d". */
export function leadLine(run: RunItem): string {
  return [
    run.repository,
    run.workflow.split('/').pop() ?? run.workflow,
    run.branch,
    run.trigger,
    run.actor ? `started by ${run.actor}` : undefined,
    `attempt ${run.attempt}`,
    `commit ${shortSha(run.head_sha)}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export const titleOf = (run: RunItem): string =>
  run.title ?? run.pull_request_title ?? `${run.workflow} on ${run.branch}`;

/** The address of a job's page (the run page with the job picked); a failed job opens at its failed step (`?step=`). */
export const jobPath = (runId: number, id: number, step?: number): string =>
  `/runs/${runId}/jobs/${id}${step === undefined ? '' : `?step=${step}`}`;

export const checksPath = (run: Pick<RunItem, 'head_sha' | 'repository'>): string =>
  `/runs/checks/${run.head_sha}?repository=${encodeURIComponent(run.repository)}`;

export const runPath = (id: number, attempt?: number): string =>
  `/runs/${id}${attempt ? `?attempt=${attempt}` : ''}`;

/** The failed jobs, in the order the run lists them. */
export const failedOf = (run: RunItem): Job[] =>
  run.jobs.filter((j) => jobKind(j) === 'failed');

/** "test failed at step 3, Unit tests, after 1m 12s (2 jobs failed in all)". */
export function failureLine(run: RunItem): string | undefined {
  const failed = failedOf(run);
  const first = failed[0];
  if (!first) return undefined;
  const fs = first.failed_step;
  const where = fs
    ? ` at step ${fs.number}, ${fs.name}${fs.seconds !== undefined ? `, after ${formatDuration(fs.seconds)}` : ''}`
    : '';
  const why = !where && first.failure_summary ? `: ${first.failure_summary}` : '';
  const all =
    failed.length > 1 ? `${failed.length} jobs failed in all` : 'the only failed job';
  return `${first.job_name} failed${where}${why} (${all}).`;
}

/** Why a waiting job waits, with who or what it waits for when the API says (fork, reviewer, concurrency). */
export function waitSentence(j: Job): string {
  const d = j.wait_detail;
  if (j.wait_reason === 'reviewer')
    return d?.reviewers?.length
      ? `Needs approval from ${d.reviewers.join(', ')}${d.environment ? ` for ${d.environment}` : ''}.`
      : 'Needs a reviewer to approve it.';
  if (j.wait_reason === 'concurrency')
    return `Waits for run #${d?.blocking_run_id ?? '?'}${d?.concurrency_group ? `, group ${d.concurrency_group}` : ''}.`;
  if (j.wait_reason === 'fork_approval')
    return 'A person with write access has to approve this run from a fork.';
  const w = waitWords(j);
  return /[.!?]$/.test(w) ? w : `${w[0]?.toUpperCase() ?? ''}${w.slice(1)}.`;
}

/** One sentence per job (the prototype's `jobLine`). */
export function jobLine(run: RunItem, j: Job, now: number): string {
  const kind = jobKind(j);
  const by = new Map(run.jobs.map((x) => [x.node_id ?? String(x.id), x]));
  switch (kind) {
    case 'failed': {
      const fs = j.failed_step;
      if (fs)
        return `Failed at step ${fs.number}${j.steps_total ? ` of ${j.steps_total}` : ''}, ${fs.name}${fs.seconds !== undefined ? `, after ${formatDuration(fs.seconds)}` : ''}`;
      return j.failure_summary ?? 'Failed';
    }
    case 'waiting':
      return waitSentence(j);
    case 'running': {
      const s = j.step_current;
      if (s)
        return `Step ${s.number}${j.steps_total ? ` of ${j.steps_total}` : ''}, ${s.name}`;
      return j.started_at
        ? `Running for ${formatDuration(Math.max(0, Math.round((now - Date.parse(j.started_at)) / 1000)))}`
        : 'Running';
    }
    case 'skipped':
      return (j.needs ?? []).some((n) => {
        const x = by.get(n);
        return x ? jobKind(x) === 'failed' : false;
      })
        ? 'Skipped because a job it needs failed'
        : 'Skipped';
    case 'queued': {
      const names = (j.needs ?? []).map((n) => by.get(n)?.job_name ?? n);
      return names.length ? `Queues after ${names.join(', ')} finish` : 'Not queued yet';
    }
    case 'cancelled':
      return 'Cancelled';
    default:
      return j.run_seconds !== undefined
        ? `Passed in ${formatDuration(j.run_seconds)}`
        : 'Passed';
  }
}

/** "the waiting jobs wait for N reasons" banner. */
export function waitBanner(run: RunItem): string | undefined {
  const waits = run.jobs.filter((j) => jobKind(j) === 'waiting');
  if (waits.length === 0) return undefined;
  const reasons = new Set(waits.map((w) => w.wait_reason)).size;
  return `${waits.length} ${waits.length === 1 ? 'job waits' : 'jobs wait'}, for ${reasons} ${reasons === 1 ? 'reason' : 'different reasons'}. Each job below says why and what to do.`;
}

/** The line under the Re-run / Stop button: what the person said, else the state of the run. */
export function statusLine(run: RunItem, stopped: boolean, said: string): string {
  if (said) return said;
  if (isLive(run)) return stopped ? 'Stopping the run.' : 'The run is still going.';
  const n = failedOf(run).length;
  return n > 0
    ? `${n} of ${run.jobs.length} jobs failed.`
    : runKind(run) === 'cancelled'
      ? 'The run was cancelled.'
      : 'Every job passed.';
}

export const ANNOTATION_RANK: Record<Annotation['level'], number> = {
  error: 0,
  warning: 1,
  notice: 2,
};

export const ANNOTATION_STATUS: Record<Annotation['level'], StatusKind> = {
  error: 'failed',
  warning: 'waiting',
  notice: 'info',
};

/** "2 errors, 1 warning, 0 notices in 3 files". */
export function annotationSummary(items: readonly Annotation[]): string {
  if (items.length === 0) return 'None';
  const n = (l: Annotation['level']) => items.filter((a) => a.level === l).length;
  const files = new Set(items.map((a) => a.path ?? 'run')).size;
  const part = (c: number, one: string) => `${c} ${one}${c === 1 ? '' : 's'}`;
  return `${part(n('error'), 'error')}, ${part(n('warning'), 'warning')}, ${part(n('notice'), 'notice')} in ${part(files, 'file')}`;
}

/** "build-linux (12.4 MB)". */
export const artifactName = (a: Schemas['RunArtifact']): string =>
  `${a.name} (${formatSize(a.size_bytes)})`;

export function artifactSummary(items: readonly Schemas['RunArtifact'][]): string {
  return items.length ? items.map(artifactName).join(', ') : 'None yet';
}

export const artifactLine = (a: Schemas['RunArtifact']): string =>
  `${formatSize(a.size_bytes)}. ${
    a.expired
      ? 'Expired.'
      : a.expires_at
        ? `Kept until ${formatDateTime(a.expires_at)}.`
        : 'No expiry known.'
  }`;

/** The last non-empty lines of a step, for "Last N lines of the step". */
export const tailOf = <T extends { text: string }>(lines: readonly T[], n = 6): T[] =>
  lines.filter((l) => l.text.trim() !== '').slice(-n);

export const DOWNLOAD_NOTE =
  'crsp passes the file on from GitHub; nothing is stored here.';

/** Q-R3: job summaries and cache hits have no source the API serves; the page leaves the panes out. */
export const NOT_AVAILABLE = (what: string, permission?: string): string =>
  permission
    ? `${what} are not available: GitHub has not let crsp read them.`
    : `${what} are not available right now.`;
