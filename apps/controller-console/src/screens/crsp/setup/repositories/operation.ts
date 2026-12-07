// CRSP734 (prototype `wizards213.tsx`): the pure part of the Add repository and Remove repository wizards. A
// repository operation is the controller's plan (`/repository-plans`) plus, for Add, the runs-on pull request. This file
// turns that work into the shared JobLog's steps (one log step per step of the operation) and says what the wizard's
// state is. No React, no calls: the tests read it directly.
import type { JobLogStepData, StatusKind, WizardPhase } from '@crsp/ui';
import type { Schemas } from '../../../../api/api';
import type { Repository } from '../../../repositories/plans';
import { mayTry, publicWhileOff } from '../../../repositories/publicRepositories';

type Plan = Schemas['Plan'];
type PlanStep = Plan['steps'][number];

export type OpKind = 'add' | 'remove';

/** The states of a wizard in the order of its life (first run to done after a reload). */
export const WIZARD_PHASES = [
  'first-run',
  'running',
  'paused',
  'stopped',
  'failed',
  'done',
  'done-after-reload',
] as const;
export type OpPhase = (typeof WIZARD_PHASES)[number];

/** The step names of each wizard, as the shared Wizard draws them (Review or Repository, the work, Done). */
export const OP_STEPS: Record<OpKind, readonly [string, string, string]> = {
  add: ['Repository', 'Add', 'Done'],
  remove: ['Review', 'Remove', 'Done'],
};

/** One step of the operation, in the words the log shows. */
export interface OpStep {
  id: string;
  name: string;
  state: PlanStep['state'];
  /** What the step did, one line each; the last line of a failed step is its error. */
  lines: readonly string[];
  error?: string | undefined;
}

/** The step of Add that opens the runs-on pull request (not a step of the plan: it is its own call). */
export const PR_STEP_ID = 'open-pr';
export const PR_STEP_NAME = 'Open pull request';

/** The plan's steps as operation steps. A plan that is not made yet shows the steps it will have, not started. */
export function stepsOfPlan(plan: Plan | undefined): OpStep[] {
  if (!plan) return [];
  return plan.steps.map((s) => ({
    id: s.id,
    name: nameOf(s),
    state: s.state,
    lines: [s.text, ...(s.detail && s.state === 'running' ? [s.detail] : [])],
    ...(s.error ? { error: s.error } : {}),
  }));
}

/** A short name for a step of the log: the first words of what the plan says it does. */
function nameOf(s: PlanStep): string {
  const text = s.text.replace(/\s+/g, ' ').trim();
  // The plan's own sentence names the repository; the log step names the action.
  const word: Partial<Record<PlanStep['action'], string>> = {
    pool_on: 'Turn the pool on',
    pool_off: 'Turn the pool off',
    write_variable: 'Write the variable',
    delete_variable: 'Delete the variable',
    sync_runners: 'Sync the runners',
    check_runs_on: 'Check the workflows',
  };
  return word[s.action] ?? text;
}

/** The pull request step of Add, from the controller's answer. */
export function prStep(
  result: Schemas['RunsOnPullRequestResult'] | undefined,
  state: PlanStep['state'],
  error?: string,
): OpStep {
  const lines: string[] = [];
  if (result?.state === 'opened' || result?.state === 'existing') {
    const n = result.number ?? result.pr?.number;
    lines.push(
      n
        ? `Pull request #${n} is open. Review and merge it on GitHub.`
        : 'The pull request is open. Review and merge it on GitHub.',
    );
  } else if (result?.state === 'nothing_to_change')
    lines.push('Nothing to change: its workflows already use the pool.');
  else if (result?.message) lines.push(result.message);
  return {
    id: PR_STEP_ID,
    name: PR_STEP_NAME,
    state,
    lines: lines.length
      ? lines
      : ['Open the pull request that points its workflows at the pool.'],
    ...(error ? { error } : {}),
  };
}

/** Where a wizard stands: the index of the step that works, waits, stopped or failed; the step count when done. */
export function stepAt(steps: readonly OpStep[], phase: OpPhase): number {
  if (phase === 'done' || phase === 'done-after-reload') return steps.length;
  if (phase === 'first-run') return 0;
  const failed = steps.findIndex((s) => s.state === 'failed');
  if (phase === 'failed' && failed >= 0) return failed;
  const open = steps.findIndex(
    (s) => s.state === 'running' || s.state === 'waiting' || s.state === 'planned',
  );
  return open >= 0 ? open : Math.max(0, steps.length - 1);
}

export const PHASE_KIND: Record<OpPhase, StatusKind> = {
  'first-run': 'off',
  running: 'running',
  paused: 'waiting',
  stopped: 'off',
  failed: 'failed',
  done: 'ok',
  'done-after-reload': 'ok',
};
export const PHASE_WORD: Record<OpPhase, string> = {
  'first-run': 'not started',
  running: 'running',
  paused: 'paused',
  stopped: 'stopped',
  failed: 'failed',
  done: 'done',
  'done-after-reload': 'done',
};

/** The phase as the shared Wizard takes it. */
export const wizardPhase = (p: OpPhase): WizardPhase => p;

/** The operation as the shared JobLog's steps: one log step per step of the work. `stamp` gives a line its time. */
export function logOf(
  steps: readonly OpStep[],
  phase: OpPhase,
  stamp: (key: string) => string = () => '',
): JobLogStepData[] {
  return steps.map((st, i) => {
    const base = { n: i + 1, name: st.name };
    const mk = (texts: readonly string[], errorAt?: number) => {
      const items = texts.map((text, k) => ({
        type: 'line' as const,
        line: {
          no: k + 1,
          ts: stamp(`${st.id}:${k}`),
          kind: errorAt === k ? ('error' as const) : ('plain' as const),
          text,
        },
      }));
      return {
        items,
        lineCount: items.length,
        ...(errorAt !== undefined ? { errorNo: errorAt + 1 } : {}),
      };
    };
    switch (st.state) {
      case 'done':
        return {
          ...base,
          kind: 'ok',
          stateWord: 'passed',
          time: 'done',
          ...mk(st.lines),
        };
      case 'skipped':
        return {
          ...base,
          kind: 'off',
          stateWord: 'skipped',
          time: 'skipped',
          ...mk(st.lines),
        };
      case 'failed': {
        const texts = [...st.lines, st.error ?? 'The step failed.'];
        return {
          ...base,
          kind: 'failed',
          stateWord: 'failed',
          time: 'failed',
          ...mk(texts, texts.length - 1),
        };
      }
      case 'running':
        return {
          ...base,
          kind: phase === 'paused' ? 'waiting' : 'running',
          stateWord: phase === 'paused' ? 'paused' : 'running',
          time: phase === 'paused' ? 'paused' : 'running',
          ...mk(st.lines),
        };
      case 'waiting':
        return {
          ...base,
          kind: 'waiting',
          stateWord: 'waiting',
          time: 'waiting',
          ...mk(st.lines),
        };
      default:
        // planned: a stopped wizard says so on the step it did not reach; the others have not started.
        return phase === 'stopped'
          ? {
              ...base,
              kind: 'off',
              stateWord: 'stopped',
              time: 'stopped',
              ...mk(['Stopped by you before this step went on.']),
            }
          : {
              ...base,
              kind: 'off',
              stateWord: 'not started',
              time: 'not started',
              items: [],
              lineCount: 0,
            };
    }
  });
}

/** The phase of a plan the controller reports; `afterReload` is a plan that ended before this page opened. */
export function phaseOfPlan(plan: Plan, afterReload: boolean): OpPhase {
  if (plan.state === 'done') return afterReload ? 'done-after-reload' : 'done';
  if (plan.state === 'stopped') return 'stopped';
  if (plan.state === 'failed' || plan.state === 'stale') return 'failed';
  if (plan.state === 'applying') return 'running';
  return 'first-run';
}

/** The text of the live line: "Turn the pool on: 1 of 3". */
export function progressOf(
  steps: readonly OpStep[],
  at: number,
): { text: string; value: number; max: number } {
  const n = steps.length;
  const name = steps[Math.min(at, n - 1)]?.name ?? '';
  return {
    text: n ? `${name}: ${Math.min(at + 1, n)} of ${n}` : 'Working',
    value: at,
    max: Math.max(n, 1),
  };
}

/** Why a repository cannot be added, or undefined (the choice shows it beside the name). */
export function whyNotAdd(
  r: Repository,
  publicEnabled: boolean | undefined,
): string | undefined {
  if (r.pool_on) return 'Already on the pool.';
  if (r.archived) return 'Archived on GitHub: it cannot run jobs.';
  if (!mayTry(r)) return 'You need admin rights on this repository in GitHub.';
  if (publicWhileOff(r, publicEnabled))
    return 'Public repositories are off. Turn them on in Settings first.';
  return undefined;
}

/** Why a repository cannot be removed, or undefined. */
export function whyNotRemove(r: Repository): string | undefined {
  if (!r.pool_on) return 'This repository is not on the pool.';
  if (!mayTry(r)) return 'You need admin rights on this repository in GitHub.';
  return undefined;
}
