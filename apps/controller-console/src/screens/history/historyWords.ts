// LOOK165: the words and small rules of Pool > History (prototype history6.tsx). No React here, so the page and its
// tests read the same sentences.
import type { Schemas } from '../../api/api';
import type { StatusKind } from '@crsp/ui';

export const HISTORY_PATH = '/pool/history';
/** crsp keeps this many days of finished jobs (retention). */
export const KEPT_DAYS = 90;
/** "Show more" adds this many rows (Q-N7: the cursor API, no page numbers). */
export const HISTORY_STEP = 25;

export type Job = Schemas['Job'];
export type HistoryResult = 'passed' | 'failed' | 'cancelled';
export type HistoryGroup = 'none' | 'repository' | 'machine' | 'result' | 'day';

export const SEARCH_LABEL = 'Search jobs';
export const SEARCH_PLACEHOLDER = 'Search, or repo: job: branch: machine: result: label:';
export const NO_MATCH =
  'No job matches. Clear the search or widen the filters to see them.';
export const NO_EXPORT = 'No job matches, so there is nothing to export.';

export const GROUP_OPTIONS: readonly { value: HistoryGroup; label: string }[] = [
  { value: 'none', label: 'No grouping' },
  { value: 'repository', label: 'Repository' },
  { value: 'machine', label: 'Machine' },
  { value: 'result', label: 'Result' },
  { value: 'day', label: 'Day' },
];

export const RANGE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '1', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];

/** The API result word of a prototype result word. */
export const API_RESULT: Record<HistoryResult, Schemas['JobResult']> = {
  passed: 'success',
  failed: 'failure',
  cancelled: 'cancelled',
};

export function resultOf(j: Job): HistoryResult {
  return j.result === 'success'
    ? 'passed'
    : j.result === 'cancelled'
      ? 'cancelled'
      : 'failed';
}

export const kindOf = (r: HistoryResult): StatusKind =>
  r === 'passed' ? 'ok' : r === 'failed' ? 'failed' : 'off';

export const repoShort = (full: string): string => full.split('/').pop() ?? full;

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole calendar days between the job's end and now: 0 is today. */
export function daysAgo(iso: string | undefined, now: Date = new Date()): number {
  if (!iso) return 0;
  return Math.max(
    0,
    Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000),
  );
}

export const dayWord = (d: number): string =>
  d === 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`;

const clock = (iso: string | undefined): string => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** "Today 08:00", "Yesterday 17:40", "3 days ago 09:12". */
export const whenOf = (j: Job, now: Date = new Date()): string =>
  `${dayWord(daysAgo(j.completed_at, now))} ${clock(j.completed_at)}`.trim();

/** The sentence that says why a job ended the way it did: the server's, else one made from the failed step. */
export function whyOf(j: Job): string {
  if (j.failure_summary) return j.failure_summary;
  if (resultOf(j) === 'passed') return 'All steps passed';
  if (resultOf(j) === 'cancelled') return 'It was cancelled';
  return j.failed_step ? `Failed at ${j.failed_step.name}` : 'It failed';
}

export const waitedOf = (j: Job): number =>
  (j.github_wait_seconds ?? 0) + (j.slot_wait_seconds ?? 0);

/** Who told crsp: GitHub once a result is recorded, the runner before that. */
export const freshnessOf = (j: Job): 'runner' | 'github' =>
  j.result ? 'github' : 'runner';

export const leadOf = (total: number, failed: number, days: number): string =>
  `${total} finished ${total === 1 ? 'job' : 'jobs'} in the last ${days} days, ${failed} failed. crsp keeps ${KEPT_DAYS} days.`;

export const filterSummary = (
  result: string,
  repo: string,
  machine: string,
  days: string,
): string =>
  `Filters: ${result || 'any result'}, ${repo || 'every repository'}, ${machine || 'every machine'}, ${days} days`;

export const groupKey = (g: HistoryGroup, j: Job, now: Date = new Date()): string =>
  g === 'repository'
    ? repoShort(j.repository)
    : g === 'machine'
      ? (j.runner_name ?? j.machine_id ?? 'No machine')
      : g === 'result'
        ? resultOf(j)
        : g === 'day'
          ? dayWord(daysAgo(j.completed_at, now))
          : '';
