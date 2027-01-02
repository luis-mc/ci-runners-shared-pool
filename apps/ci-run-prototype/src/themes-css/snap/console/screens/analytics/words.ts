// Analytics landing words and pure helpers (LOOK191, prototype `analytics6.tsx` AnalyticsScreen). The page passes data;
// the sentences and the row order live here so a test can read them.
import type { Schemas } from '../../api/api';
import { rangeWords } from './range';
import { JOBS_HISTORY } from '../crsp/common/paths';

type Trend = Schemas['InsightTrendRepository'];
type Causes = Schemas['InsightFailureCauses'];
type WaitRow = Schemas['WaitSplitRow'];

export const HISTORY = JOBS_HISTORY;
/** A repository is shown as moved when it changed by this many percent or has flaky failures. */
export const MOVED_PERCENT = 5;
export const SLOWER_WAITING_OVER = 8;
export const SLOWER_ROWS = 4;

export const HOME_WORDS = {
  slower: 'Slower?',
  waiting: 'Waiting why?',
  runnerOrCode: 'Runner or code?',
  more: 'More analytics',
  passRate: 'Pass rate',
  poolBusy: 'Pool busy',
  seeFailed: 'See the failed jobs',
  openNow: 'Open Now',
  liveLine: (clock: string) =>
    `Today's numbers include every job up to ${clock}; they move as jobs finish.`,
  labelsFold: (n: number) => `Waits by runner label: ${n} ${n === 1 ? 'set' : 'sets'}`,
  labelsCaption: 'Waits by runner label',
  notEnough: (covered: number, days: number) =>
    `History reaches back ${covered} of ${days} days.`,
  noTrends: 'No repository finished a job in this range.',
  noWaits: 'No finished job waited in this range.',
  noFailures: 'No job failed in this range.',
} as const;

/** "octo/app" -> "app". */
export const repoShort = (full: string): string => full.split('/').pop() ?? full;

/** The repositories that moved by 5% or more, or have flaky failures, the slowest first, at most four. */
export function movedRepositories(items: readonly Trend[]): Trend[] {
  return [...items]
    .sort((a, b) => (b.change_percent ?? 0) - (a.change_percent ?? 0))
    .filter((r) => Math.abs(r.change_percent ?? 0) >= MOVED_PERCENT || r.flaky > 0)
    .slice(0, SLOWER_ROWS);
}

export const roundedChange = (r: Pick<Trend, 'change_percent'>): number =>
  Math.round(r.change_percent ?? 0);

/** "12% slower", "8% faster" or "same". */
export function changeWord(r: Pick<Trend, 'change_percent'>): string {
  const c = roundedChange(r);
  return c > 0 ? `${c}% slower` : c < 0 ? `${-c}% faster` : 'same';
}

export function trendSub(r: Trend, median: string): string {
  return `median ${median}${r.flaky > 0 ? `, ${r.flaky} flaky` : ''}`;
}

/** "3 more stayed within 5%. All repositories: Compare." is built by the page; this is the number. */
export const stayedCount = (items: readonly Trend[], shown: readonly Trend[]): number =>
  Math.max(0, items.length - shown.length);

const SYSTEM_NAMES: Record<string, string> = {
  macos: 'macOS',
  linux: 'Linux',
  windows: 'Windows',
};
const ARCH_NAMES: Record<string, string> = {
  arm64: 'arm64',
  amd64: 'x64',
  x64: 'x64',
  x86_64: 'x64',
};

/** "macos-arm64" -> "macOS arm64". */
export function systemLabel(key: string): string {
  const [os = key, arch] = key.split('-');
  const o = SYSTEM_NAMES[os] ?? os;
  return arch ? `${o} ${ARCH_NAMES[arch] ?? arch}` : o;
}

/** The History search for a system: the label the jobs asked for. */
export const systemHistory = (key: string): string => {
  const os = key.split('-')[0] ?? key;
  return `${HISTORY}?q=${encodeURIComponent(`label:${os === 'windows' ? 'windows' : os}`)}`;
};

export interface MachineLite {
  os: string;
  arch: string;
  online: boolean;
  settings?: { job_slots?: number | undefined } | undefined;
}

/** The key of a machine's system, as the waits API builds it: `macos-arm64`. */
export const machineSystem = (m: Pick<MachineLite, 'os' | 'arch'>): string =>
  `${m.os}-${m.arch}`.toLowerCase();

/** "one Mac mini, 2 slots" is not knowable; this says what is: "2 machines, 6 slots". */
export function systemNote(key: string, machines: readonly MachineLite[]): string {
  const mine = machines.filter((m) => machineSystem(m) === key);
  const slots = mine.reduce((n, m) => n + (m.settings?.job_slots ?? 0), 0);
  if (mine.length === 0) return 'no machine';
  return `${mine.length} ${mine.length === 1 ? 'machine' : 'machines'}, ${slots} ${slots === 1 ? 'slot' : 'slots'}`;
}

/** The waits by system, the longest slow end first; a system with no known wait goes last. */
export const slowestSystems = (rows: readonly WaitRow[]): WaitRow[] =>
  [...rows].sort(
    (a, b) =>
      (b.wait.p90_seconds ?? -1) - (a.wait.p90_seconds ?? -1) ||
      a.key.localeCompare(b.key),
  );

export function waitingFooter(
  row: WaitRow | undefined,
  machines: readonly MachineLite[],
): string {
  if (!row) return '';
  return `${systemLabel(row.key)}: ${systemNote(row.key, machines)}. More slots would cut the wait.`;
}

export interface CauseRow {
  key: 'code' | 'flaky' | 'runner' | 'cancelled';
  label: string;
  value: number;
  to: string;
  linkName: string;
}

/** The four causes in the order of the prototype, each with the page it opens. */
export function causeRows(c: Causes): CauseRow[] {
  return [
    {
      key: 'code',
      label: 'The code (a test or build step failed)',
      value: c.code,
      to: `${HISTORY}?result=failed`,
      linkName: 'Failed jobs caused by code',
    },
    {
      key: 'flaky',
      label: 'A flaky test (passed when re-run)',
      value: c.flaky,
      to: `${HISTORY}?result=failed`,
      linkName: 'Flaky failures',
    },
    {
      key: 'runner',
      label: 'The runner or machine, not the code',
      value: c.runner,
      to: '/doctor',
      linkName: 'Failures caused by the runner',
    },
    {
      key: 'cancelled',
      label: 'Cancelled by a newer push',
      value: c.cancelled,
      to: `${HISTORY}?result=cancelled`,
      linkName: 'Cancelled jobs',
    },
  ];
}

/** Pass rate in percent: every failure but a cancelled job counts against it; undefined when no job finished. */
export function passRate(totalJobs: number, c: Causes): number | undefined {
  if (totalJobs <= 0) return undefined;
  const failed = c.code + c.flaky + c.runner;
  return Math.max(0, Math.round((1 - failed / totalJobs) * 100));
}

/** The lead under the title, built from the three questions; a part with no data is left out. */
export function homeLead(
  days: number,
  worst: Trend | undefined,
  slowest: WaitRow | undefined,
  causes: Causes | undefined,
): string {
  const words = rangeWords(days);
  const parts = [`${words.charAt(0).toUpperCase()}${words.slice(1)}.`];
  if (worst && worst.change_percent !== undefined) {
    const c = roundedChange(worst);
    parts.push(
      `Slower? ${repoShort(worst.repository)} is ${c >= 0 ? `${c}% slower` : `${-c}% faster`}.`,
    );
  }
  if (slowest) parts.push(`Waiting why? ${systemLabel(slowest.key)} jobs wait longest.`);
  if (causes && causes.total > 0)
    parts.push(
      `Runner or code? ${causes.runner} of ${causes.total} failures were the runner.`,
    );
  return parts.join(' ');
}

export const suggestionsLine = (count: number, minutes: number, days: number): string =>
  count === 0
    ? 'Nothing to change right now'
    : `${count} ${count === 1 ? 'change' : 'changes'} would save about ${minutes} minutes a week, ${rangeWords(days)} measured`;

export const elsewhereLine = (count: number): string =>
  `${count} ${count === 1 ? 'job' : 'jobs'} ran on another runner instead of the pool`;

export interface MoreLines {
  suggestions: string;
  savings: string;
  elsewhere: string;
}

export const MORE_FIXED = {
  compare: "One repository's jobs on crsp and on GitHub-hosted runners",
  charts: 'CPU, memory, jobs and waits per day, busiest hours, forecast',
  failures: 'Which workflows fail most, and how many failures are flaky',
  insights: 'Where the time goes, the waits by label and the runner timeline',
  queue: 'What waits, why it waits and where running jobs are going',
  tests: 'Slowest, flaky and duplicated tests, and tests that check nothing',
  guardrails: 'Seven rules for tests and CI jobs, and how often each was broken',
} as const;
