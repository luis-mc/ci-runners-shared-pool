// CRSP733 WP-B: the words of the run page and the job page that `words.ts` does not have. Each is a row of the table
// "Run page and job page words" in docs/design-system/next-version/content.md (the words lint reads that table).

export const RUN_WORDS = {
  prevJob: '‹ Prev job',
  nextJob: 'Next job ›',
  otherJobs: 'Other jobs of this run',
  timeline: 'Timeline',
  jobsViews: 'How the jobs are shown',
  stepsAndLog: 'Steps',
  summary: 'Run Summary',
  jobsOfRun: 'Jobs of this run',
  showJobs: 'Jobs',
  searchLogs: 'Search all logs',
  searchLogsPlaceholder: 'Search the logs of every job in this run',
  searchResults: 'Search results',
  backToResults: 'Back to results',
  noLogLine: (q: string) => `No log line holds "${q}".`,
  matches: (n: number) => `${n} ${n === 1 ? 'match' : 'matches'} in this run.`,
  moreTitle: 'More',
  moreRun:
    'Why it waits, what went wrong, annotations, artifacts, attempts, follow-ups and the checks of this commit.',
  moreJob: 'Why it waits, the job card, CPU and memory, and the debug session.',
  cancelAsked:
    'Cancel asked. GitHub stops the run; the jobs show cancelled in about a second.',
  noRunHere: 'No run with this id.',
  noJobHere: 'No job with this id.',
  attemptOf: (attempt: number, attempts: number, actor: string) =>
    attempt > 1
      ? `attempt ${attempt} of ${attempts}, re-run by ${actor}`
      : `attempt 1 of ${attempts}, then re-run`,
  failedAt: (n: number, name: string) => `at step ${n}, ${name}.`,
  timedOut: 'timed out',
  failed: 'failed',
  thisJob: 'This job',
  checksOfCommit: 'Checks of this commit',
  githubRunId: 'GitHub run id',
} as const;
