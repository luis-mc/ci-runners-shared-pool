// LOOK397 (owner D726): the one source of a repository's state. The Overview sentence, its next step and the Setup steps list
// all come from `stepsOf`, so the page never says "pool on" beside "jobs go to: pool off". The four steps are in order:
// turn on the pool, check what the jobs need (the scan and its fixes), switch the workflows, roll out (optional).
import type { StatusKind } from '@snap/ui';
import { openFix } from '../../../repositories/check';
import type { RepositoryNeeds } from '../../../repositories/needs';
import type { Repository } from '../../../repositories/plans';
import { STEP_WORDS, nextStep } from '../../../repositories/Rollout';
import type { Schemas } from '../../../../api/api';
import { routingWhy } from '../../../repositories/fallback';
import { REPO_WORDS as W } from './repoWords';

export type Mode = Schemas['Trial']['mode'];
export type StepId = 'pool' | 'scan' | 'switch' | 'rollout';
export type StepState = 'done' | 'now' | 'later' | 'optional';

export interface Step {
  id: StepId;
  state: StepState;
  title: string;
}

export const STEP_STATUS: Record<StepState, { kind: StatusKind; word: string }> = {
  done: { kind: 'ok', word: W.stateDone },
  now: { kind: 'waiting', word: W.stateNow },
  later: { kind: 'off', word: W.stateLater },
  optional: { kind: 'info', word: W.stateOptional },
};

/** The inputs: everything the page has read, `undefined` while a read is under way. */
export interface RepoRead {
  r: Repository;
  needs: RepositoryNeeds | undefined;
  /** Whether a pull request would still change a runs-on line; undefined while it is read. */
  switchOffer: boolean | undefined;
  mode: Mode | undefined;
}

const SYSTEM = { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as const;

export const scanned = (needs: RepositoryNeeds | undefined): boolean =>
  needs !== undefined && needs.status !== 'not_scanned' && needs.scanned_at !== undefined;

/** The needs that wait for a fix in crsp. A need that asks for the workflow change belongs to the Switch step, not here. */
export const openNeeds = (needs: RepositoryNeeds | undefined) =>
  (needs?.items ?? []).filter((n) => openFix(n) && n.action !== 'change_workflow');

/** The four steps with their state. A later step never starts before the one before it is done. */
export function stepsOf(x: RepoRead): Step[] {
  const { r, needs } = x;
  const poolDone = r.pool_on;
  const scanDone = poolDone && scanned(needs) && openNeeds(needs).length === 0;
  const switchOffer = x.switchOffer === true || (needs?.items ?? []).some((n) => n.action === 'change_workflow' && openFix(n));
  const switchDone = scanDone && !switchOffer;
  const later = (ok: boolean, title: string, id: StepId): Step => ({ id, title, state: ok ? 'now' : 'later' });
  const rolloutState: StepState =
    !switchDone ? 'later' : x.mode === 'live' ? 'done' : x.mode && x.mode !== 'off' ? 'now' : 'optional';
  return [
    { id: 'pool', title: W.poolTitle, state: poolDone ? 'done' : 'now' },
    scanDone ? { id: 'scan', title: W.scanTitle, state: 'done' } : later(poolDone, W.scanTitle, 'scan'),
    switchDone ? { id: 'switch', title: W.switchTitle, state: 'done' } : later(scanDone, W.switchTitle, 'switch'),
    { id: 'rollout', title: W.rolloutTitle, state: rolloutState },
  ];
}

/** The first step that is under way: the one next step. A trial in progress counts; an optional step never does. */
export const nextOf = (steps: readonly Step[]): Step | undefined => steps.find((s) => s.state === 'now');

/** The label of the button that does the next step. */
export function nextLabel(s: Step, mode: Mode | undefined): string {
  switch (s.id) {
    case 'pool':
      return 'Turn on the pool';
    case 'scan':
      return W.scanTitle;
    case 'switch':
      return W.switchTitle;
    case 'rollout': {
      const to = mode ? nextStep(mode) : undefined;
      return to ? `Go to ${STEP_WORDS[to]}` : W.rolloutTitle;
    }
  }
}

/** What crsp runs for this repository, as "Linux and Windows"; empty when no job asked for a runner. */
function systemsOf(needs: RepositoryNeeds | undefined): string {
  const names = [...new Set((needs?.items ?? []).filter((n) => n.status === 'ready' && n.os).map((n) => SYSTEM[n.os!]))];
  return names.length === 0 ? '' : names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export interface Overview {
  kind: StatusKind;
  /** The one sentence. */
  sentence: string;
  /** One line under it: why, or what is left. */
  line: string | undefined;
  next: Step | undefined;
}

/** The status of the page: one sentence derived from the steps, never from a second source. */
export function overviewOf(x: RepoRead): Overview {
  const steps = stepsOf(x);
  const next = nextOf(steps);
  const { r, needs } = x;
  if (!r.pool_on) return { kind: 'off', sentence: W.offNow, line: W.offLine, next };
  if (!scanned(needs)) return { kind: 'waiting', sentence: W.notScannedNow, line: undefined, next };
  const open = openNeeds(needs);
  if (open.length > 0)
    return { kind: 'failed', sentence: W.waitingNow(open.length), line: open[0]?.problem, next };
  if (steps.find((s) => s.id === 'switch')?.state !== 'done')
    return { kind: 'waiting', sentence: W.switchNow, line: undefined, next };
  const mode = x.mode;
  if (mode && mode !== 'off' && mode !== 'live')
    return { kind: 'running', sentence: W.trialNow(STEP_WORDS[mode]), line: undefined, next };
  const systems = systemsOf(needs);
  const where = r.routing && r.routing.where !== 'crsp' ? routingWhy(r) : undefined;
  return {
    kind: where ? 'waiting' : 'ok',
    sentence: systems ? W.runsNow(systems) : W.runsNowAny,
    line: where,
    next,
  };
}

