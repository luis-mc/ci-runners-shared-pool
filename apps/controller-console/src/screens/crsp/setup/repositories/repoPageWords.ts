// LOOK233 (prototype `setup6.RepoSetupScreen`): the words of the repository page head and its Overview. Every word here
// is in `docs/design-system/next-version/content.md` ("Repository page words"); a new word is added to both.
import { TIMING } from '../../../../timing';

const seconds = (ms: number): number => Math.round(ms / 1000);

export const REPO_PAGE = {
  uses: 'Uses the pool.',
  notUsing: 'Not using the pool.',
  nothingNeeds: 'Nothing needs you.',
  jobsWait: 'Its jobs cannot start in the pool yet.',
  oneProblem: '1 problem needs you.',
  problems: (n: number): string => `${n} problems need you.`,
  live: (at: string): string =>
    `Live. Checked against the machines that are online now (${at}).`,
  // Where its jobs go.
  whereTitle: 'Where its jobs go',
  whereNone: 'No job has asked for the pool yet.',
  served: 'served',
  noRunner: 'no runner',
  hostedWord: 'hosted',
  noMachine: 'No online machine has these labels: bring one back or change the line.',
  runsOn: (who: string): string => `Runs on ${who}.`,
  hostedLine: 'Runs on GitHub-hosted runners.',
  moreJobs: (n: number): string => `${n} more`,
  // Checked live by crsp.
  checksTitle: 'Checked live by crsp',
  checksAllPass: (n: number): string => `All ${n} checks pass`,
  checksLook: (bad: number, n: number): string => `${bad} of ${n} checks need a look`,
  ok: 'ok',
  problem: 'problem',
  polling: 'polling',
  checkedAt: (at: string): string =>
    `Last checked ${at}; crsp checks again every ${seconds(TIMING.needsReadMs)} seconds.`,
  notChecked: 'Not checked yet. Scan it on the Runners tab.',
  checkJobs: 'Jobs can run',
  checkJobsOk: 'Every job of this repository has a runner.',
  checkVariables: 'Variables',
  checkVariablesOk: 'Repository variables are set.',
  checkVariablesWait: 'The variables are saved; a need still waits for a fix.',
  checkAppTitle: 'GitHub App',
  checkForksTitle: 'Forks',
  checkWebhookTitle: 'Webhook',
  checkCapacityTitle: 'Capacity',
  checkApp: 'The crsp GitHub App is installed on this repository.',
  checkForks: 'Fork pull requests do not run on the pool.',
  checkForksOn: 'Fork pull requests run on the pool: their code is not yours.',
  checkWebhook: 'Webhooks arrive; polling is the backup.',
  checkPolling: 'crsp asks GitHub for jobs instead of waiting for webhooks.',
  checkCapacity: 'Its jobs have a runner that takes them one at a time.',
  checkNoCapacity: 'No ephemeral runner capacity: jobs would wait.',
  // Rollout, repair, last jobs, facts.
  rolloutTitle: 'Rollout',
  rolloutDone: 'done',
  rolloutNext: 'next',
  rolloutApp: 'The crsp App is installed on the repository.',
  rolloutWorkflow: 'A workflow asks for the pool.',
  rolloutRunners: 'Every line has a runner that serves it.',
  rolloutJob: 'A job has run on the pool.',
  repairLead:
    'Repair checks the App, the webhook and the variables again and fixes what it can.',
  repair: 'Repair',
  lastJobs: 'Its last jobs',
  runsNow: 'Runs now',
  and: 'and',
  finishedRuns: 'finished runs',
  of: 'of',
  noJobs: 'No job of this repository ran yet.',
  factRepository: 'Repository',
  factMachines: 'Machines used',
  noMachines: 'none yet',
  // Rules tab.
  routingTitle: 'How its jobs are routed',
  stopTitle: 'Stop using the pool',
  stopLead:
    'Stopping tells crsp to stop serving this repository. You merge the pull request that puts its workflows back.',
  offLead: (name: string): string =>
    `${name} is off the pool. Its jobs run on GitHub-hosted runners until you turn it on.`,
} as const;
