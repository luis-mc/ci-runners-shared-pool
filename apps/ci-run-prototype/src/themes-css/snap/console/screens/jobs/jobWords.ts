// The words and small rules of the job page (port LOOK179, prototype runs7 `Job7Screen`): the line under the title, the
// seven reasons a job waits with the one next action of each, the steps of the log as the shared viewer reads them, the
// address of the error line, and the size a job's label names. Data in, words out: no markup here.
import { formatDuration, type LogKind, type LogStep, type LogStepState } from '@snap/ui';
import type { Schemas } from '../../api/api';

type JobDetail = Schemas['JobDetail'];
type StepItem = Schemas['StepItem'];
type JobLog = Schemas['JobLog'];

/** The eight reasons the page explains. Every wait reason of the controller maps to one of them. */
export type WaitId =
  | 'no_runner'
  | 'busy'
  | 'stuck'
  | 'fork_approval'
  | 'reviewer'
  | 'concurrency'
  | 'layer'
  | 'drained';

export function waitId(reason: Schemas['WaitReason'] | undefined): WaitId {
  switch (reason) {
    case 'no_runner_with_labels':
      return 'no_runner';
    case 'fork_approval':
      return 'fork_approval';
    case 'reviewer':
      return 'reviewer';
    case 'concurrency':
      return 'concurrency';
    case 'missing_layer':
      return 'layer';
    case 'machine_drained':
    case 'paused':
    case 'on_battery':
      return 'drained';
    case 'schedule_stuck':
      return 'stuck';
    default:
      return 'busy';
  }
}

export interface WaitWords {
  word: string;
  /** The server's own line when it has one; this is the fallback. */
  sentence: string;
  /** The one next action, as a button label. */
  next: string;
  /** What the status line says once the action was taken. */
  done: string;
  /** The action opens GitHub (an external button), not a page of the console. */
  external: boolean;
}

export const WAITS: Readonly<Record<WaitId, WaitWords>> = {
  no_runner: {
    word: 'No runner fits',
    sentence:
      'The job asks for a label that no machine in the pool has. It waits until one does.',
    next: 'Add the label to a machine',
    done: 'Opened Setup, runners. Add the label to a machine and the job starts by itself.',
    external: false,
  },
  busy: {
    word: 'Machines busy',
    sentence: 'Every slot that fits is in use. The job starts when one is free.',
    next: 'Wait for a slot',
    done: 'You will get a notice when it starts. Nothing else to do.',
    external: false,
  },
  stuck: {
    word: 'Not offered to a runner',
    sentence: 'A slot is free, but GitHub has not offered the job to a runner.',
    next: 'See the runners',
    done: 'Opened Runners.',
    external: false,
  },
  fork_approval: {
    word: 'Waits for approval',
    sentence:
      'The pull request comes from a fork. GitHub does not run its code until a person with write access approves.',
    next: 'Approve on GitHub',
    done: 'GitHub opened. After you approve, this job queues within a second.',
    external: true,
  },
  reviewer: {
    word: 'Waits for a reviewer',
    sentence: 'The environment needs a review before this job runs.',
    next: 'Review on GitHub',
    done: 'GitHub opened. After the review, this job queues within a second.',
    external: true,
  },
  concurrency: {
    word: 'Waits for another run',
    sentence:
      'The concurrency group allows one run at a time. This run starts when the other ends.',
    next: 'Open the run it waits for',
    done: 'Opened the run it waits for.',
    external: false,
  },
  layer: {
    word: 'Image layer being built',
    sentence: 'The machine builds a layer this job needs. It starts right after.',
    next: 'Wait for the layer',
    done: 'You will get a notice when it starts. Nothing else to do.',
    external: false,
  },
  drained: {
    word: 'Machine not taking jobs',
    sentence: 'The only machine that fits is not taking jobs now.',
    next: 'Resume the machine',
    done: 'Opened the machine. Press Resume there to take jobs again.',
    external: false,
  },
};

/** The reasons whose action only tells the person to wait: the button is a notice, not a link. */
export const waitsOnly = (id: WaitId): boolean => id === 'busy' || id === 'layer';

/** The sentence of a wait: the server's line, else the plain one of the reason, with what the controller knows added. */
export function waitSentence(j: JobDetail): string {
  const id = waitId(j.wait_reason);
  const d = j.wait_detail;
  if (j.wait_text) return j.wait_text;
  if (id === 'layer' && j.wait_layer)
    return `The machine builds the ${j.wait_layer.layer} layer for this job. It starts right after.`;
  if (id === 'reviewer' && d?.environment)
    return `The environment ${d.environment} needs a review before this job runs.${d.reviewers?.length ? ` Reviewers: ${d.reviewers.join(', ')}.` : ''}`;
  if (id === 'concurrency' && d?.concurrency_group)
    return `The concurrency group ${d.concurrency_group} allows one run at a time.${d.blocking_run_id ? ` Run #${d.blocking_run_id} holds the turn; this run starts when it ends.` : ' This run starts when the other ends.'}`;
  return WAITS[id].sentence;
}

// ---------------------------------------------------------------------------------------------------------------
// The steps and the log

const STEP_STATE: Record<JobLogStepState, LogStepState> = {
  queued: 'pending',
  running: 'running',
  passed: 'passed',
  failed: 'failed',
  skipped: 'skipped',
  cancelled: 'skipped',
};
type JobLogStepState = Schemas['JobLogStep']['state'];

/** The step as the job detail knows it (done with a result), in the viewer's five states. */
export function stepState(s: StepItem): LogStepState {
  if (s.state === 'queued') return 'pending';
  if (s.state === 'running') return 'running';
  if (s.state === 'skipped' || s.result === 'skipped' || s.result === 'cancelled')
    return 'skipped';
  return s.result === 'failure' ? 'failed' : 'passed';
}

const NOISE =
  /^(Receiving objects|Resolving deltas|remote: |Unpacking objects|Downloading |Download action repository|##\[debug\])/;

/** A log line as the viewer draws it: errors and warnings by the server's mark, progress and debug lines as noise. */
export function lineKind(kind: Schemas['JobLogLine']['kind'], text: string): LogKind {
  if (text.startsWith('##[debug]')) return 'debug';
  if (kind === 'error') return 'error';
  if (kind === 'warning') return 'warn';
  if (kind === 'group') return 'group';
  if (kind === 'command') return 'notice';
  return NOISE.test(text) ? 'noise' : 'plain';
}

/** GitHub names its set-up and clean-up steps the same way for every job. */
export const isQuietStep = (name: string): boolean =>
  /^(Set up job|Complete job|Post |Initialize containers|Stop containers)/.test(name);

export type StepLines = ReadonlyMap<number, readonly Schemas['JobLogLine'][]>;

/** The steps of the log, from the log's own step list and the lines read for each. */
export function logSteps(log: JobLog, lines: StepLines): LogStep[] {
  return log.steps.map((s) => ({
    n: s.number,
    name: s.name,
    state: STEP_STATE[s.state],
    secs: s.seconds ?? 0,
    quiet: isQuietStep(s.name),
    lines: (lines.get(s.number) ?? []).map((l) => ({
      text: l.text,
      kind: lineKind(l.kind, l.text),
    })),
  }));
}

/** `?line=step:n` of the first error line of the failed step: where "Show the error in the log" leads. */
export function errorLine(
  steps: readonly StepItem[],
  log?: LogStep[],
): string | undefined {
  const failed = steps.find((s) => stepState(s) === 'failed');
  if (!failed) return undefined;
  const at = log?.find((s) => s.n === failed.number);
  const i = at ? at.lines.findIndex((l) => l.kind === 'error') : -1;
  return `?line=${failed.number}:${i < 0 ? 1 : i + 1}`;
}

/** The first line of the failed step that went wrong, for the problem message; empty when the log is not read. */
export function firstErrorText(log: readonly LogStep[], step: number): string {
  return log.find((s) => s.n === step)?.lines.find((l) => l.kind === 'error')?.text ?? '';
}

/** "Failed at step 3 of 8, Unit tests, after 1 min 4 s". */
export function failedLine(j: JobDetail): string | undefined {
  const f = j.steps.find((s) => stepState(s) === 'failed');
  if (!f) return undefined;
  return `Failed at step ${f.number} of ${j.steps.length}, ${f.name}${f.run_seconds !== undefined ? `, after ${formatDuration(f.run_seconds)}` : ''}`;
}

/** The line under the status: what the job is doing, or what it did. */
export function jobLine(j: JobDetail): string {
  if (j.state === 'queued') return 'Waiting to start';
  if (j.state === 'running') {
    const cur = j.steps.find((s) => s.state === 'running');
    return cur ? `Step ${cur.number} of ${j.steps.length}, ${cur.name}` : 'Starting';
  }
  if (j.result === 'skipped') return 'Skipped because a job it needs failed';
  if (j.result === 'cancelled') return 'Cancelled before it ended';
  const failed = failedLine(j);
  if (failed) return failed;
  return j.steps.length ? `All ${j.steps.length} steps passed` : 'Done';
}

/** The line under the page title: "Job in octo/app · ci.yml · main · commit a1b2c3d · attempt 1". */
export function leadLine(j: JobDetail): string {
  return [
    `Job in ${j.repository}`,
    j.workflow ?? 'workflow not known',
    j.branch ?? 'branch not known',
    j.head_sha ? `commit ${j.head_sha.slice(0, 7)}` : 'commit not known',
    `attempt ${j.run_attempt}`,
  ].join(' · ');
}

// ---------------------------------------------------------------------------------------------------------------
// Sizes

/** The sizes a `crsp-<size>` label names, with their capacity. */
export const SIZES = [
  { label: 'small', cpus: 1, gb: 2 },
  { label: 'medium', cpus: 2, gb: 4 },
  { label: 'large', cpus: 4, gb: 8 },
  { label: 'xl', cpus: 8, gb: 16 },
] as const;
export type Size = (typeof SIZES)[number];

/** The size of the job's own label (`crsp-medium`), when it names one. */
export function sizeOf(labels: readonly string[]): Size | undefined {
  for (const l of labels) {
    const m = /^crsp-(small|medium|large|xl)$/.exec(l);
    if (m) return SIZES.find((s) => s.label === m[1]);
  }
  return undefined;
}

/** The size that fits better, or none when this one fits (the prototype's limits). */
export function betterSize(
  size: Size,
  cpuPct: number,
  memPct: number,
): { to: Size; why: 'big' | 'small' } | undefined {
  const i = SIZES.indexOf(size);
  const small = SIZES[i - 1];
  const big = SIZES[i + 1];
  if (small && cpuPct < 40 && memPct < 40) return { to: small, why: 'big' };
  if (big && (cpuPct > 92 || memPct > 90)) return { to: big, why: 'small' };
  return undefined;
}
