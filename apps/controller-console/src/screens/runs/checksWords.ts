// The words and the order of the commit checks page (prototype Checks7Screen, LOOK166). Pure functions: the page
// passes data only.
import { formatDuration, type StatusKind } from '@crsp/ui';
import type { Schemas } from '../../api/api';

export type CommitChecks = Schemas['CommitChecks'];
export type CommitCheck = Schemas['CommitCheck'];
type CheckState = CommitCheck['state'];

/** Failed first, then what is still going, then what did not run, then passed (prototype CHECK_RANK). */
export const CHECK_RANK: Record<CheckState, number> = {
  failed: 0,
  running: 1,
  queued: 2,
  cancelled: 3,
  skipped: 4,
  passed: 5,
};

export const STATE_WORDS: Record<CheckState, string> = {
  failed: 'failed',
  running: 'running',
  queued: 'waiting',
  cancelled: 'cancelled',
  skipped: 'skipped',
  passed: 'passed',
};

export const STATE_KIND: Record<CheckState, StatusKind> = {
  failed: 'failed',
  running: 'running',
  queued: 'waiting',
  cancelled: 'off',
  skipped: 'off',
  passed: 'ok',
};

/** The Time cell: a queued check says 'waiting'; a check that never ran says nothing. `seconds` is in seconds. */
export function timeWords(c: CommitCheck): string {
  if (c.state === 'queued') return STATE_WORDS.queued;
  return c.seconds ? formatDuration(c.seconds) : '';
}

/** The permissions the page asks for when GitHub lets crsp read none of the checks. */
export const CHECKS_PERMISSIONS = ['checks', 'statuses'] as const;

export const sortChecks = (items: readonly CommitCheck[]): CommitCheck[] =>
  [...items].sort((a, b) => CHECK_RANK[a.state] - CHECK_RANK[b.state]);

export function countOf(items: readonly CommitCheck[], state: CheckState): number {
  return items.filter((c) => c.state === state).length;
}

/** "Waiting" is a check that has not finished: queued or running. */
export const waitingCount = (items: readonly CommitCheck[]): number =>
  countOf(items, 'queued') + countOf(items, 'running');

export function resultLine(items: readonly CommitCheck[]): string {
  return `${countOf(items, 'failed')} failed, ${waitingCount(items)} waiting, ${countOf(items, 'skipped')} skipped, ${countOf(items, 'passed')} passed of ${items.length} checks.`;
}

export const statusLine = (items: readonly CommitCheck[]): string =>
  `${items.length} checks, ${countOf(items, 'failed')} failed.`;

export function problemLine(items: readonly CommitCheck[]): string | undefined {
  const bad = items.find((c) => c.state === 'failed');
  if (!bad) return undefined;
  const skipped = countOf(items, 'skipped');
  const note = bad.note ? `${bad.name}: ${bad.note}.` : `${bad.name} failed.`;
  return skipped > 0 ? `${note} ${skipped} checks were skipped because of it.` : note;
}

/** The lead under the title: "repo · pull request #n · branch · commit sha". */
export function leadLine(d: CommitChecks): string {
  return [
    d.repository,
    d.pull_request ? `pull request #${d.pull_request.number}` : undefined,
    d.branch,
    `commit ${shortSha(d.sha)}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export const shortSha = (sha: string): string => sha.slice(0, 7);

export const NOW_PATH = '/pool/timeline';
export const checksPath = (sha: string, repository?: string): string =>
  `/runs/checks/${sha}${repository ? `?repository=${encodeURIComponent(repository)}` : ''}`;

/** A check of crsp's own runs opens its job, else its run; one from outside Actions has no address. */
export function checkLink(c: CommitCheck): string | undefined {
  if (c.external) return undefined;
  if (c.job_id && c.run_id) return `/runs/${c.run_id}/jobs/${c.job_id}`;
  if (c.run_id) return `/runs/${c.run_id}`;
  return undefined;
}

export const firstFailedLink = (items: readonly CommitCheck[]): string | undefined => {
  const bad = sortChecks(items).find((c) => c.state === 'failed');
  return bad ? checkLink(bad) : undefined;
};
