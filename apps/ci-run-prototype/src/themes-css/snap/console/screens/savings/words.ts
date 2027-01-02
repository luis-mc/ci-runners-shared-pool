// The words of minutes saved and money saved (docs/design-system/next-version/content.md, "Minutes and money saved
// words"; observability R5.15 to R5.19). One place for every sentence the user reads about savings.
import { formatNumber } from '@snap/ui';

/** US dollars as the console shows them: cents for a figure of a dollar or more, tenths of a cent below. */
export function money(usd: number): string {
  const digits = usd >= 1 ? 2 : 3;
  return `$${usd.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

/** The line under the by-machine table: the per-minute price of each system, as the rates table says it. */
export function ratesUsed(t: {
  rates: readonly { os: string; size: string; per_minute: number }[];
}): string {
  const names: Record<string, string> = {
    linux: 'Linux',
    windows: 'Windows',
    macos: 'macOS',
  };
  const parts = (['linux', 'windows', 'macos'] as const).flatMap((os) => {
    const r = t.rates.find((x) => x.os === os && x.size === 'standard');
    return r ? [`${names[os]} ${money(r.per_minute)}`] : [];
  });
  return parts.length === 0 ? '' : `Rates used: ${parts.join(', ')} a minute.`;
}

export const SAVINGS_WORDS = {
  tileMinutes: 'Minutes saved today',
  tileMoney: 'Money saved today',
  tileSaved: 'Saved',
  tileRun: 'Minutes run on your machines',
  estimate: 'estimate',
  minutesUnit: 'min',
  byRepository: 'By repository',
  byRepositoryCaption: 'Savings by repository',
  byMachineCaption: 'Savings by machine',
  byMachine: 'By machine',
  repository: 'Repository',
  columnSaved: 'Saved',
  machine: 'Machine',
  jobs: 'Jobs',
  minutes: 'Minutes',
  money: 'Money',
  empty: 'No job ran on the pool in this range.',
  publicNote: 'Public repositories count their minutes but save no money.',
  notPriced: (n: number) =>
    `${formatNumber(n)} ${n === 1 ? 'job has' : 'jobs have'} no rate for its system, so it adds no money.`,
  // A zero-width space after each single slash lets a narrow screen break the address at a slash, never inside a word.
  source: (url: string, date: string, changed: boolean) =>
    `Rates copied from ${url.replace(/(?<!\/)\/(?!\/)/g, '/\u200b')} on ${date}${changed ? '. You changed some rates.' : '.'}`,
  ratesTitle: 'Savings rates',
  ratesLead:
    'The price of one minute of a GitHub-hosted runner, used to work out the money saved. The shipped rates are copied from the GitHub page named below; change a rate when your plan differs.',
  rate: (os: string, size: string) => `${os} ${size}, dollars per minute`,
  machineSize: (name: string) => `Price ${name} as`,
  reset: 'Reset to shipped rates',
  resetting: 'Resetting',
  resetDone: 'The shipped rates are back.',
  saved: 'Savings rates saved.',
  compareTitle: 'crsp against GitHub-hosted runners',
  comparePane: 'Repository',
  compareRepository: 'Repository',
  compareNone:
    'No repository ran a job on the pool in this range, so there is nothing to compare.',
  compareChoose: 'Choose a repository.',
  compareLead: (repo: string, words: string) =>
    `${repo}: ${words}, its jobs on crsp and on GitHub-hosted runners.`,
  compareRunTime: 'Run time',
  compareByJob: 'By job',
  compareRuns: 'Runs',
  compareWouldCost: 'Would cost',
  compareOnCrsp: 'On crsp',
  compareOnHosted: 'GitHub-hosted',
  compareStale: 'The range changed. Press Compare to load this repository again.',
  compareHelp:
    'Write it as owner/repo. The comparison reads finished jobs from GitHub and starts nothing.',
  compareDays: 'Days',
  compareRun: 'Compare',
  compareRunning: 'Comparing',
  compareBefore:
    'Nothing compared yet. Choose a repository and press Compare: each job shows its median run on crsp and on GitHub-hosted runners, the minutes saved and the cost avoided.',
  compareEmpty: 'No job of this repository ran on both kinds of runner in this window.',
  compareExcluded:
    'Hosted minutes are free for a public repository, so there is nothing to compare.',
  compareJob: 'Job',
  compareCrsp: 'crsp, median run',
  compareHosted: 'Hosted, median run',
  compareSaved: 'Minutes saved',
  compareCost: 'Cost avoided',
  compareTotal: (min: number, usd: number) =>
    `In this window: ${formatNumber(min, 1)} minutes saved, ${money(usd)} avoided (estimate).`,
};
