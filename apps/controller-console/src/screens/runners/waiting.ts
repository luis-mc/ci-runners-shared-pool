// LOOK498: a runner crsp has just made is not at once on GitHub. For a few minutes it is waiting, not broken: the list, the runner page and
// the Issues tab say "Waiting for GitHub to see it" with the time it has waited, offer no Drain, and offer Remove as a fix only after the grace.
// Words: content.md "Machines and runners fixes, LOOK498"; the source in code is `WAITING_WORDS`.
import { formatDuration } from '@crsp/ui';
import type { Schemas } from '../../api/api';

type Runner = Pick<Schemas['Runner'], 'state' | 'created_at'>;

/** How long a new runner may wait for GitHub before a missing registration is a problem (owner, 22 Dec). */
export const GRACE_MS = 5 * 60_000;

export const WAITING_WORDS = {
  status: (ms: number): string => `waiting for GitHub, ${formatDuration(ms / 1000)}`,
  line: (name: string, ms: number): string =>
    `Waiting for GitHub to see ${name}. It has waited ${formatDuration(ms / 1000)}.`,
  late: (name: string, ms: number): string =>
    `GitHub has not seen ${name} after ${formatDuration(ms / 1000)}. Remove it and make it again.`,
  notOnline: 'It is not online.',
} as const;

/** How long a runner has waited for GitHub, or undefined when it is not waiting (it is online, or it was never new). */
export function waitingMs(r: Runner, now: number = Date.now()): number | undefined {
  if (r.state !== 'creating' && r.state !== 'not_registered') return undefined;
  const made = r.created_at ? Date.parse(r.created_at) : NaN;
  if (Number.isNaN(made)) return r.state === 'creating' ? 0 : undefined;
  const age = Math.max(0, now - made);
  if (r.state === 'creating') return age;
  return age < GRACE_MS ? age : undefined; // not registered long after it was made is a problem, not a wait
}

/** The runner has waited past the grace: its missing registration is a problem and Remove is the fix. */
export function pastGrace(r: Runner, now: number = Date.now()): boolean {
  const ms = waitingMs(r, now);
  return ms !== undefined && ms >= GRACE_MS;
}

/** Online means GitHub sees it and it takes jobs (idle or busy). */
export const isOnline = (r: Pick<Schemas['Runner'], 'state'>): boolean =>
  r.state === 'idle' || r.state === 'busy';

/**
 * The Doctor's findings without those about a runner that is still waiting for GitHub (LOOK498): a runner made a minute ago is not "not
 * registered on GitHub" yet. A finding about a machine, or about a runner past the grace, stays.
 */
export function settledFindings<
  F extends { subject: { kind: string; id: string; name: string } },
>(
  findings: readonly F[],
  runners: readonly (Runner & { id: string; name: string })[],
  now: number = Date.now(),
): F[] {
  return findings.filter((f) => {
    if (f.subject.kind !== 'runner') return true;
    const r = runners.find((x) => x.id === f.subject.id || x.name === f.subject.name);
    if (!r) return true;
    const ms = waitingMs(r, now);
    return ms === undefined || ms >= GRACE_MS;
  });
}
