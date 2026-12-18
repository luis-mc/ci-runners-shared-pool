// LOOK397 (owner D726): the one source of a repository's state. The Overview sentence, its next step and the Setup steps list
// all come from `stepsOf`, so the page never says "pool on" beside "jobs go to: pool off". The three steps are in order:
// turn on the pool, check what the jobs need (the scan and its fixes), switch the workflows. LOOK411 (D760): no rollout step.
import type { StatusKind } from '@crsp/ui';
import { openFix } from '../../../repositories/check';
import type { RepositoryNeeds } from '../../../repositories/needs';
import type { Repository } from '../../../repositories/plans';
import { routingWhy } from '../../../repositories/fallback';
import type { Problem } from '../../../doctor/problems';
import { REPO_WORDS as W } from './repoWords';

export type StepId = 'pool' | 'scan' | 'switch';
export type StepState = 'done' | 'now' | 'later';

export interface Step {
  id: StepId;
  state: StepState;
  title: string;
}

export const STEP_STATUS: Record<StepState, { kind: StatusKind; word: string }> = {
  done: { kind: 'ok', word: W.stateDone },
  now: { kind: 'waiting', word: W.stateNow },
  later: { kind: 'off', word: W.stateLater },
};

/** The inputs: everything the page has read, `undefined` while a read is under way. */
export interface RepoRead {
  r: Repository;
  needs: RepositoryNeeds | undefined;
  /** Whether a pull request would still change a runs-on line; undefined while it is read. */
  switchOffer: boolean | undefined;
  /** LOOK418 (F9): the open issues of this repository, the same list as Setup > Repositories > Issues and Doctor. */
  issues: readonly Problem[];
  /** LOOK418 (D779): the pull request of Turn on, while it is open or once merged; undefined while it is read or when there is none. */
  pr: SwitchPrInfo | undefined;
}

export interface SwitchPrInfo {
  state: 'open' | 'merged';
  number: number;
  url: string;
}

const SYSTEM = { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as const;

export const scanned = (needs: RepositoryNeeds | undefined): boolean =>
  needs !== undefined && needs.status !== 'not_scanned' && needs.scanned_at !== undefined;

/** The needs that wait for a fix in crsp. A need that asks for the workflow change belongs to the Switch step, not here. */
export const openNeeds = (needs: RepositoryNeeds | undefined) =>
  (needs?.items ?? []).filter((n) => openFix(n) && n.action !== 'change_workflow');

/** The three steps with their state. A later step never starts before the one before it is done. */
export function stepsOf(x: RepoRead): Step[] {
  const { r, needs } = x;
  const poolDone = r.pool_on;
  const scanDone = poolDone && scanned(needs) && openNeeds(needs).length === 0;
  const switchOffer =
    x.switchOffer === true ||
    (needs?.items ?? []).some((n) => n.action === 'change_workflow' && openFix(n));
  const switchDone = scanDone && !switchOffer && x.pr?.state !== 'open';
  const later = (ok: boolean, title: string, id: StepId): Step => ({
    id,
    title,
    state: ok ? 'now' : 'later',
  });
  return [
    { id: 'pool', title: W.poolTitle, state: poolDone ? 'done' : 'now' },
    scanDone
      ? { id: 'scan', title: W.scanTitle, state: 'done' }
      : later(poolDone, W.scanTitle, 'scan'),
    switchDone
      ? { id: 'switch', title: W.switchTitle, state: 'done' }
      : later(scanDone, W.switchTitle, 'switch'),
  ];
}

/** The first step that is under way: the one next step. */
export const nextOf = (steps: readonly Step[]): Step | undefined =>
  steps.find((s) => s.state === 'now');

/** The label of the button that does the next step. */
export function nextLabel(s: Step, pr?: SwitchPrInfo): string {
  switch (s.id) {
    case 'pool':
      return 'Turn on the pool';
    case 'scan':
      return W.scanTitle;
    case 'switch':
      return pr?.state === 'open' ? W.prMergeTitle : W.switchTitle;
  }
}

/** What crsp runs for this repository, as "Linux and Windows"; empty when no job asked for a runner. */
function systemsOf(needs: RepositoryNeeds | undefined): string {
  const names = [
    ...new Set(
      (needs?.items ?? [])
        .filter((n) => n.status === 'ready' && n.os)
        .map((n) => SYSTEM[n.os!]),
    ),
  ];
  return names.length === 0
    ? ''
    : names.length === 1
      ? names[0]!
      : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export interface Overview {
  kind: StatusKind;
  /** The one sentence. */
  sentence: string;
  /** One line under it: why, or what is left. */
  line: string | undefined;
  next: Step | undefined;
  /** The issues the sentence counts (empty when none), for the Fix button. */
  issues: readonly Problem[];
}

/** The status of the page: one sentence derived from the steps, never from a second source. */
export function overviewOf(x: RepoRead): Overview {
  const steps = stepsOf(x);
  const next = nextOf(steps);
  const { r, needs } = x;
  const issues = x.issues;
  if (!r.pool_on)
    return { kind: 'off', sentence: W.offNow, line: W.offLine, next, issues: [] };
  // LOOK418 (F9): an open issue of the repository is part of its one sentence, so it never reads "Nothing is left to do" beside one.
  if (issues.length > 0)
    return {
      kind: 'failed',
      sentence: W.issuesNow(issues.map((p) => p.what)),
      line: undefined,
      next,
      issues,
    };
  if (!scanned(needs))
    return { kind: 'waiting', sentence: W.notScannedNow, line: undefined, next, issues };
  const open = openNeeds(needs);
  if (open.length > 0)
    return {
      kind: 'failed',
      sentence: W.waitingNow(open.length),
      line: open[0]?.problem,
      next,
      issues,
    };
  if (x.pr?.state === 'open')
    return {
      kind: 'waiting',
      sentence: W.prOpenNow(x.pr.number),
      line: undefined,
      next,
      issues,
    };
  if (steps.find((s) => s.id === 'switch')?.state !== 'done')
    return { kind: 'waiting', sentence: W.switchNow, line: undefined, next, issues };
  const systems = systemsOf(needs);
  const where = r.routing && r.routing.where !== 'crsp' ? routingWhy(r) : undefined;
  return {
    kind: where ? 'waiting' : 'ok',
    sentence: systems ? W.runsNow(systems) : W.runsNowAny,
    line: where,
    next,
    issues,
  };
}
