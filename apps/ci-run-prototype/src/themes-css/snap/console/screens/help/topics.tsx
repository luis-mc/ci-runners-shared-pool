// The topics of Help (CRSP740, port of the approved prototype `helptopics214.tsx`). Each topic is data: a title, one intro
// line, and blocks (headings, paragraphs, steps, commands, a diagram, buttons into the console). `Help.tsx` draws them
// with the shared docs layout. The words are short and say what crsp does; the person never edits a file or a GitHub
// setting by hand where the console can do it. Every address below is a console route that exists today.
import type { ReactNode } from 'react';
import { TextLink } from '@snap/ui';
import {
  SETTING_TABS,
  SETTING_TAB_WORDS,
  TAB_GROUPS,
  type SettingGroup,
} from '../settings/settingTabs';
import { JOBS_HISTORY, JOBS_TIMELINE, MACHINES_PATH } from '../crsp/common/paths';
import { AWS_PATH, WHERE_PATH } from '../crsp/setup/configuration/configPaths';
import {
  ADD_MACHINE,
  GITHUB_PATH,
  OVERVIEW_PATH,
  POOL_PATH,
  REPOSITORIES_PATH,
  RUNNERS_PATH,
  SIZES_PATH,
  UPDATES_PATH,
  repoAddPath,
} from './helpLinks';

export type HelpSection = 'start' | 'concepts' | 'guides' | 'reference';

export interface FlowBox {
  title: string;
  text: string;
  end?: boolean;
  stop?: boolean;
}

export type Block =
  | { k: 'settings'; group: SettingGroup }
  | { k: 'p'; text: ReactNode }
  | { k: 'h'; id: string; text: string }
  | { k: 'steps'; label: string; steps: readonly string[] }
  | { k: 'code'; label: string; text: string }
  | { k: 'flow'; boxes: readonly FlowBox[] }
  | { k: 'list'; items: readonly ReactNode[] }
  | { k: 'go'; links: readonly { to: string; label: string }[] };

export interface Topic {
  id: HelpTopicId;
  section: HelpSection;
  title: string;
  intro: string;
  /** More words the search finds the topic by. */
  keywords: string;
  blocks: readonly Block[];
}

/** Every topic, in the order of the tree. */
export const HELP_TOPIC_IDS = [
  'what',
  'add-machine',
  'add-repository',
  'crsp-page',
  'pool',
  'runner-kinds',
  'aws-two-ways',
  'how-crsp-picks',
  'limits',
  'live-history',
  'remove-repository',
  'drain-machine',
  'change-limits',
  'failed-log',
  'rerun',
  'update',
  'fix-offline',
  'fix-draining',
  'fix-docker',
  'fix-disk',
  'fix-mac-queue',
  'fix-permission',
  'fix-cpu-cap',
  'fix-runner',
  'fix-service',
  'fix-github-only',
  'fix-crsp-only',
  'fix-webhook',
  'fix-leftovers',
  'words',
  'settings',
  'ports',
  'cli',
] as const;
export type HelpTopicId = (typeof HELP_TOPIC_IDS)[number];

// ---------------------------------------------------------------------------------------------------------------
// Block builders

const p = (text: ReactNode): Block => ({ k: 'p', text });
const h = (id: string, text: string): Block => ({ k: 'h', id, text });
const steps = (label: string, list: readonly string[]): Block => ({
  k: 'steps',
  label,
  steps: list,
});
const code = (label: string, text: string): Block => ({ k: 'code', label, text });
const flow = (boxes: readonly FlowBox[]): Block => ({ k: 'flow', boxes });
const list = (items: readonly ReactNode[]): Block => ({ k: 'list', items });
const go = (...links: { to: string; label: string }[]): Block => ({ k: 'go', links });
const to = (id: HelpTopicId, label: string, heading?: string): ReactNode => (
  <TextLink to={heading ? `/help/${id}#${heading}` : `/help/${id}`}>{label}</TextLink>
);
const page = (path: string, label: string): ReactNode => (
  <TextLink to={path}>{label}</TextLink>
);
const b = (text: string): ReactNode => <b>{text}</b>;

const RUNS_ON = 'runs-on: [self-hosted, crsp-pool, linux, x64]';

// ---------------------------------------------------------------------------------------------------------------
// Settings: one line each, from the console's own list of settings (drawn by `HelpSettingsList`, which loads with Settings).

const settingsBlocks = (): Block[] => {
  const out: Block[] = [
    p(
      'Settings has five tabs. Each setting has its own page. Press its name to change it there.',
    ),
  ];
  for (const tab of SETTING_TABS) {
    out.push(h(`settings-${tab}`, SETTING_TAB_WORDS[tab]));
    for (const group of TAB_GROUPS[tab]) {
      out.push(p(b(group)));
      out.push({ k: 'settings', group });
    }
  }
  return out;
};

// ---------------------------------------------------------------------------------------------------------------
// The topics

export const TOPICS: Record<HelpTopicId, Topic> = {
  what: {
    id: 'what',
    section: 'start',
    title: 'What crsp is',
    intro: 'crsp turns your own computers into one shared pool of CI runners.',
    keywords: 'overview introduction pool runners self-hosted cost',
    blocks: [
      h('how-it-works', 'How it works'),
      p(
        'A repository sends a job when you push. The job waits in one line. crsp gives it to a free machine that can run it. You do not tie a runner to a repository.',
      ),
      flow([
        { title: 'Your repositories', text: 'send jobs when you push' },
        { title: 'The pool', text: 'one line, one set of rules' },
        { title: 'Your machines', text: 'run the jobs, one slot each', end: true },
      ]),
      h('what-you-do', 'What you do'),
      steps('Setting up', [
        'Add a machine.',
        'Add a repository and let crsp change its runs-on line.',
        'Push. Watch the job on the CRSP page.',
      ]),
      go(
        { to: ADD_MACHINE, label: 'Add a machine' },
        { to: repoAddPath(), label: 'Add a repository' },
      ),
      h('what-crsp-does', 'What crsp does'),
      list([
        'It makes and registers the runners.',
        'It picks the machine and keeps it under your limits.',
        'It shows each step live and says why a job waits.',
        'It tells you in Doctor what needs you, with the fix next to it.',
      ]),
      h('cost', 'What it costs'),
      p(
        'A job on your hardware costs $0 a minute. Only Cloud overflow, if you turn it on, sends a job to GitHub-hosted runners that cost money.',
      ),
      go({ to: OVERVIEW_PATH, label: 'Open the CRSP page' }),
    ],
  },

  'add-machine': {
    id: 'add-machine',
    section: 'start',
    title: 'Add a machine',
    intro: 'Put a computer in the pool so it runs jobs.',
    keywords: 'install join computer server linux windows macos mac code token agent',
    blocks: [
      h('before', 'Before you start'),
      list([
        'The computer is on and can reach the crsp console on your network.',
        'For Linux jobs the computer needs Docker. crsp checks it and tells you if it is missing.',
        'For macOS jobs the computer is a Mac with Apple silicon.',
      ]),
      h('steps', 'Add it'),
      steps('Add a machine', [
        'Open Setup > Machines and press Add a machine. Pick its system.',
        'Copy the one command it shows and run it on that computer.',
        'Wait about 5 seconds. crsp makes its runners and the machine shows as online.',
      ]),
      p(
        'The command holds a one-time code. It works for 15 minutes; ask for a new one if it ran out.',
      ),
      code(
        'Install on Linux (the console shows your own)',
        'curl -fsSL https://crsp.example.com:8443/install.sh | sudo sh -s -- --join crsp-home --token CRSP-7Q4F-92KD',
      ),
      go({ to: ADD_MACHINE, label: 'Open Add a machine' }),
      h('after', 'When it does not come up'),
      p(
        <>
          The machine shows its problem in {page('/doctor', 'Doctor')} with a fix. A
          Docker or disk problem has its own guide: {to('fix-docker', 'Start Docker')} and{' '}
          {to('fix-disk', 'Clean up the disk')}.
        </>,
      ),
      h('cli', 'By command line'),
      code('Print a join command with a code', 'crsp machine add --name build-box'),
    ],
  },

  'add-repository': {
    id: 'add-repository',
    section: 'start',
    title: 'Add a repository',
    intro: 'Let a repository run its jobs on the pool.',
    keywords: 'runs-on workflow pull request label github app enable',
    blocks: [
      h('steps', 'Add it'),
      steps('Add a repository', [
        'Open Setup > Repositories and press Add a repository.',
        'Pick the repository. crsp checks that its App can see it.',
        'crsp opens a pull request that changes the runs-on line of the workflows.',
        'Merge the pull request on GitHub, then press I merged it.',
      ]),
      p(
        'The next push runs on your machines. You see the job on the Runs and Jobs pages within a second.',
      ),
      go({ to: repoAddPath(), label: 'Open Add a repository' }),
      h('runs-on', 'The runs-on line'),
      p(
        'This is the line crsp puts in a workflow. A job goes to a runner that has all its labels.',
      ),
      code('The runs-on line', RUNS_ON),
      p(
        <>
          For a Mac use <code>runs-on: [self-hosted, macos, arm64]</code>. For a larger
          runner add a size label, see{' '}
          {to('runner-kinds', 'How jobs run, and sizes', 'sizes')}.
        </>,
      ),
      h('public', 'Public repositories'),
      p(
        <>
          The pool serves private repositories only. Code from strangers could run on your
          machines, so a public repository needs the{' '}
          {page('/pool/configuration', 'Public repositories')} setting turned on first.
        </>,
      ),
    ],
  },

  'crsp-page': {
    id: 'crsp-page',
    section: 'start',
    title: 'Read the CRSP page',
    intro: 'The first page: what the pool does now, and what needs you.',
    keywords: 'overview home landing warnings errors panes dashboard',
    blocks: [
      h('panes', 'What it shows'),
      list([
        <>{b('Repositories')}: the repositories on the pool and how busy each is.</>,
        <>
          {b('Runs now')} and {b('Jobs now')}: what runs and what waits, newest first.
        </>,
        <>{b('Machines')}: which are online, how full their slots are.</>,
        <>{b('Runners')}: how many are idle, busy or in trouble.</>,
        <>
          {b('Warnings and errors')}: what needs you, each with a link to where you fix
          it.
        </>,
      ]),
      p('The numbers change by themselves. You do not reload the page.'),
      h('warnings', 'Warnings and errors'),
      p(
        <>
          A warning line names the thing and where it is. Press it to open that page. The
          fix is in {page('/doctor', 'Doctor')}; see the guides that start with Fix, for
          example {to('fix-offline', 'Machine offline')}.
        </>,
      ),
      h('menu', 'Where things are'),
      list([
        <>{b('CRSP')}: this page.</>,
        <>{b('Pool')}: Repositories, Runs, Jobs. Each has a Live and a History switch.</>,
        <>
          {b('Setup')}: Repositories, Pool configuration, Machines, Runners, Shared
          services.
        </>,
        <>
          {b('Doctor')}: checks and fixes. {b('Analytics')}: trends and savings.{' '}
          {b('Settings')}: the limits and your choices.
        </>,
      ]),
      go({ to: OVERVIEW_PATH, label: 'Open the CRSP page' }),
    ],
  },

  pool: {
    id: 'pool',
    section: 'concepts',
    title: 'The pool',
    intro: 'One shared line of jobs and one set of machines for all your repositories.',
    keywords: 'shared line queue machines slots label crsp-pool runners repositories',
    blocks: [
      h('one-pool', 'One pool'),
      p(
        'Every repository you add sends its jobs to the same line. Every machine you add takes jobs from it. A busy repository can use the free machines of a quiet one.',
      ),
      h('parts', 'The parts'),
      list([
        <>{b('Repository')}: sends jobs when you push.</>,
        <>{b('Machine')}: a computer in the pool. It has slots.</>,
        <>{b('Slot')}: room for one job on a machine.</>,
        <>
          {b('Runner')}: the program that takes one job at a time. crsp makes them, see{' '}
          {to('runner-kinds', 'How jobs run, and sizes')}.
        </>,
      ]),
      h('label', 'The pool label'),
      p(
        <>
          Every crsp runner carries one label, <code>crsp-pool</code> here. A workflow
          that asks for it goes to the pool.{' '}
          {to('how-crsp-picks', 'How crsp picks a machine')} says what happens next.
        </>,
      ),
      go(
        { to: MACHINES_PATH, label: 'Machines' },
        { to: REPOSITORIES_PATH, label: 'Repositories' },
        { to: POOL_PATH, label: 'Pool configuration' },
      ),
    ],
  },

  'runner-kinds': {
    id: 'runner-kinds',
    section: 'concepts',
    title: 'How jobs run, and sizes',
    intro: 'How each system runs its jobs, and how big a job is.',
    keywords:
      'docker wsl2 tart host native small medium large persistent ephemeral container size label vm backend budget',
    blocks: [
      h('kinds', 'How jobs run'),
      p('The system of the job decides how it runs. There is no runner type to pick.'),
      list([
        <>
          {b('Linux')}: a fresh container for each job, on a machine with Docker (on
          Windows, Docker in WSL2). Nothing to add: there are no Linux runners.
        </>,
        <>
          {b('Windows')}: a persistent runner on the machine itself, cleaned between jobs.
        </>,
        <>{b('macOS')}: a persistent runner on a Mac, cleaned between jobs.</>,
      ]),
      h('sizes', 'Sizes'),
      p(
        'A size is a label in runs-on. A job without one gets medium. A job runs only on a machine whose CI budget holds its size.',
      ),
      list([
        <>{b('small')}: 2 CPUs, 4 GB. For lint and small tests.</>,
        <>{b('medium')}: 4 CPUs, 8 GB. For most builds (the default).</>,
        <>{b('large')}: 8 CPUs, 16 GB. For end-to-end tests and bundling.</>,
      ]),
      code(
        'A large Linux job',
        'runs-on: [self-hosted, crsp-pool, linux, x64, size-large]',
      ),
      go({ to: SIZES_PATH, label: 'Open Job sizes' }),
      h('types', 'Ephemeral containers and persistent runners'),
      p(
        'A fresh container does one job and is gone. Nothing from the job stays. Every Linux job runs this way.',
      ),
      p(
        'A persistent runner stays and takes job after job; crsp cleans it between jobs and, by default, starts it clean again after 100 jobs or 7 days. Windows and macOS jobs run on persistent runners. A public repository never uses one.',
      ),
      go({ to: RUNNERS_PATH, label: 'Open Runners' }),
    ],
  },

  'aws-two-ways': {
    id: 'aws-two-ways',
    section: 'concepts',
    title: 'AWS machines: pay per job, or persistent',
    intro: 'Two ways to use AWS. Both run in your own AWS account.',
    keywords:
      'aws ec2 where jobs run instance cost hour cache persistent aws machine cloud machine per job',
    blocks: [
      h('overflow', 'AWS as a place: pay per job'),
      p('crsp starts one machine for one waiting job and ends it when the job ends.'),
      list([
        <>
          {b('Cost')}: only the minutes a job ran. Nothing runs, and nothing is billed,
          while no job waits.
        </>,
        <>{b('Caches')}: none are kept. Every job starts on a clean machine.</>,
        <>
          {b('Best for')}: a few jobs now and then, when your own machines are full or
          off.
        </>,
      ]),
      p(
        'Today this way keeps your choice only: you connect AWS and turn the place on in Where jobs run, but crsp does not start a machine for a waiting job yet.',
      ),
      go({ to: WHERE_PATH, label: 'Open Where jobs run' }),
      h('cloud-machine', 'Persistent AWS machine: always on'),
      p(
        'crsp starts an instance that joins the pool like any machine. It stays until you terminate it, or until it has had no job for the idle hours you chose.',
      ),
      list([
        <>
          {b('Cost')}: by the hour, all the time the instance exists, with or without
          jobs. crsp ends every AWS machine when the month reaches the limit you set.
        </>,
        <>
          {b('Caches')}: they stay warm between jobs while the instance exists. Nothing on
          its disk is kept after it ends.
        </>,
        <>
          {b('Best for')}: steady work that needs a bigger or different machine than
          yours.
        </>,
      ]),
      p(
        'First connect AWS on the AWS tab. Then Add a machine, and pick the AWS machine row: choose Linux x64 or Arm64 and a size, and crsp starts it. Each AWS machine has its own page with Terminate, and Start a new machine once it has ended. There is no Stop.',
      ),
      go({ to: ADD_MACHINE, label: 'Add a machine' }),
      go({ to: AWS_PATH, label: 'Open the AWS tab' }),
      p(
        'An AWS account connected for a persistent AWS machine also opens the AWS tab in Pool configuration, even while AWS is off in Where jobs run.',
      ),
    ],
  },

  'how-crsp-picks': {
    id: 'how-crsp-picks',
    section: 'concepts',
    title: 'How crsp picks a machine',
    intro: 'Five questions, asked in order, for every job.',
    keywords:
      'schedule scheduling queue wait waits waiting label slot memory cpu order priority',
    blocks: [
      h('steps', 'Where a job goes'),
      flow([
        { title: '1. The job asks', text: 'The labels in its runs-on line.' },
        {
          title: '2. A machine has them?',
          text: 'No: it waits, "no runner with labels".',
          stop: true,
        },
        { title: '3. A slot is free?', text: 'No: it waits for a slot.', stop: true },
        {
          title: '4. Under the limits?',
          text: 'No: it waits for memory or CPU.',
          stop: true,
        },
        { title: '5. It runs', text: 'On a clean runner. Steps show live.', end: true },
      ]),
      h('why-wait', 'Why a job waits'),
      list([
        <>
          {b('For a slot')}: every runner that fits is busy. The oldest job goes first.
        </>,
        <>
          {b('For memory or CPU')}: the machine is at your limit, see{' '}
          {to('limits', 'Limits')}. The job starts when another ends.
        </>,
        <>
          {b('For a machine')}: it restarts or is offline.{' '}
          {to('fix-draining', 'Draining')} and {to('fix-offline', 'offline')} have their
          fix.
        </>,
        <>
          {b('For a label')}: no machine has all the labels. Fix the runs-on line or add a
          machine.
        </>,
      ]),
      p('The job row says which one it is, in words.'),
      h('order', 'Order'),
      p(
        <>
          The oldest waiting job goes first. Change it with{' '}
          {page('/pool/configuration', 'Queue order')}. A newer push to the same branch
          cancels the older run, so it frees its place.
        </>,
      ),
      go({ to: JOBS_TIMELINE, label: 'Open Jobs' }),
    ],
  },

  limits: {
    id: 'limits',
    section: 'concepts',
    title: 'Limits',
    intro: 'How much of a machine the jobs may use, so your own work keeps the rest.',
    keywords: 'cpu memory budget disk free keep mac vm 2 apple timeout slots',
    blocks: [
      h('budgets', 'CPU and memory'),
      p(
        'Jobs may use a share of each machine: 85% of the memory and 60% of the CPU by default. At the limit crsp gives the machine no new job until one ends.',
      ),
      p('A machine can have its own values. They win over the pool values.'),
      h('disk', 'Keep free on disk'),
      p(
        'crsp cleans caches when less than this much is free. Below 5 GB it gives the machine no new jobs.',
      ),
      h('slots', 'Slots'),
      p('One job per slot. How many slots a machine has is part of its limits.'),
      h('mac', 'The Mac limit'),
      p(
        'A Mac runs 2 virtual machines at a time. This is an Apple limit, not a crsp setting. More macOS jobs wait in line.',
      ),
      p(<>A second Mac is the fix: {to('fix-mac-queue', 'Add a second Mac')}.</>),
      h('timeout', 'Job timeout'),
      p(
        'A job that runs longer than the timeout (360 minutes by default) is stopped, so a stuck job cannot hold a slot for ever.',
      ),
      go(
        { to: '/pool/machines/defaults', label: 'Memory budget' },
        { to: '/pool/machines/defaults', label: 'CPU budget' },
        { to: '/pool/configuration', label: 'Job timeout' },
      ),
    ],
  },

  'live-history': {
    id: 'live-history',
    section: 'concepts',
    title: 'Live and history',
    intro: 'How the console stays live, and what a History page is.',
    keywords:
      'realtime real-time webhook confirm github runner report update polling switch',
    blocks: [
      h('live', 'How it stays live'),
      p(
        'The runner tells crsp at once when a job starts, a step ends or a job finishes. The console shows it in the same second.',
      ),
      p(
        'GitHub confirms it a few seconds later. If the two differ, GitHub is right, and the page changes to match it.',
      ),
      flow([
        { title: 'The runner reports', text: 'at once' },
        { title: 'The console shows it', text: 'in the same second' },
        { title: 'GitHub confirms', text: 'seconds later', end: true },
      ]),
      h('history', 'History'),
      p(
        <>
          Runs, Jobs and Repositories each have a Live and a History switch. Live shows
          what waits or runs. History shows what finished. How long it is kept is the{' '}
          {page('/settings/history', 'Keep job history')} setting.
        </>,
      ),
      h('late', 'When it is late'),
      p(
        <>
          If GitHub stops answering the webhook, crsp looks for new jobs by asking, up to
          15 seconds late. Runs still start. See{' '}
          {to('fix-webhook', 'Send a test delivery')}.
        </>,
      ),
      go(
        { to: JOBS_TIMELINE, label: 'Jobs' },
        { to: JOBS_HISTORY, label: 'Job history' },
      ),
    ],
  },

  'remove-repository': {
    id: 'remove-repository',
    section: 'guides',
    title: 'Remove a repository',
    intro: 'Take a repository off the pool.',
    keywords: 'delete stop unregister runs-on pull request',
    blocks: [
      steps('Remove a repository', [
        'Open Setup > Repositories and the repository.',
        'Press Remove a repository, then Remove repository.',
        'Wait for running jobs. They finish first; new jobs go to GitHub-hosted runners.',
        'Merge the pull request that puts its workflows back.',
      ]),
      p('Nothing changes until you press Remove. The pool keeps its other repositories.'),
      go({ to: REPOSITORIES_PATH, label: 'Open Repositories' }),
      h('later', 'Add it again'),
      p(to('add-repository', 'Add a repository')),
    ],
  },

  'drain-machine': {
    id: 'drain-machine',
    section: 'guides',
    title: 'Drain or pause a machine',
    intro: 'Stop giving a machine new jobs without cutting the ones that run.',
    keywords: 'drain pause restart maintenance resume paused until battery',
    blocks: [
      h('drain', 'Drain'),
      p(
        'A draining machine finishes its jobs and takes no new ones. Use it before you restart or work on the computer.',
      ),
      steps('Drain a machine', [
        'Open Setup > Machines and the machine.',
        'Drain it. Its row says Draining and shows what holds it.',
        'When the jobs have ended, restart or work on it.',
        'Resume it so it takes jobs again.',
      ]),
      code(
        'By command line',
        'crsp machine drain build-box\ncrsp machine resume build-box',
      ),
      h('pause', 'Pause for a time'),
      p(
        'A machine page has a Paused until field. crsp takes no new job there until that time. The same page can pause new jobs while the computer runs on battery.',
      ),
      go({ to: MACHINES_PATH, label: 'Open Machines' }),
      h('stuck', 'When it stays draining'),
      p(
        <>
          A restart that crsp planned drains for you. If it does not end, see{' '}
          {to('fix-draining', 'Stop draining')}.
        </>,
      ),
    ],
  },

  'change-limits': {
    id: 'change-limits',
    section: 'guides',
    title: "Change a machine's limits",
    intro: 'Give CI less (or more) of one computer.',
    keywords: 'cpu memory budget slots disk free machine pool default percent',
    blocks: [
      steps("Change a machine's limits", [
        'Open Setup > Machines and the machine.',
        'In Limits and schedule, change the value, for example the CPU budget.',
        'Press Save. Jobs over the new limit wait.',
      ]),
      p(
        <>
          The pool values are the default for every machine:{' '}
          {page('/pool/machines/defaults', 'Memory budget')} and{' '}
          {page('/pool/machines/defaults', 'CPU budget')}. A machine value wins over them.
        </>,
      ),
      h('values', 'What you can set'),
      list([
        'Memory budget and CPU budget: the share jobs may use.',
        'Keep free on disk: crsp cleans caches below it.',
        'Slots: how many jobs run at once.',
        'Time to finish when draining.',
      ]),
      p(<>{to('limits', 'Limits')} says what each one does.</>),
      go({ to: MACHINES_PATH, label: 'Open Machines' }),
    ],
  },

  'failed-log': {
    id: 'failed-log',
    section: 'guides',
    title: "Read a failed job's log",
    intro: 'Find the step that failed and its last lines.',
    keywords: 'log error failed job step flaky runner failure output',
    blocks: [
      steps('Read the log', [
        'Open Pool > Jobs and press the failed job. Or open its run.',
        'The failed step is marked. Press it to open its log.',
        'Read the last lines first. The note says whether it was the code, a flaky test or the runner.',
      ]),
      p('The row also says where the job ran and how long it waited.'),
      go(
        { to: JOBS_TIMELINE, label: 'Open Jobs' },
        { to: JOBS_HISTORY, label: 'Job history' },
      ),
      h('runner', 'When it was the runner'),
      p(
        <>
          If the note blames the runner or the machine, look in{' '}
          {page('/doctor', 'Doctor')}. The matching guide starts with Fix, for example{' '}
          {to('fix-docker', 'Start Docker')}.
        </>,
      ),
      p(<>The next step is usually to {to('rerun', 're-run failed jobs')}.</>),
    ],
  },

  rerun: {
    id: 'rerun',
    section: 'guides',
    title: 'Re-run failed jobs',
    intro: 'Run only what failed, or the whole run again.',
    keywords: 'rerun retry again attempt flaky debug',
    blocks: [
      steps('Re-run', [
        'Open the run or the job.',
        'Press Re-run failed jobs. Or choose Re-run all jobs or Re-run this job.',
        'crsp asks GitHub. The new attempt queues within a second.',
      ]),
      p(
        'A re-run costs $0 on the pool. If it passes, crsp marks the first failure as flaky.',
      ),
      p('You can ask for debug logs in the same window.'),
      go({ to: JOBS_TIMELINE, label: 'Open Jobs' }),
    ],
  },

  update: {
    id: 'update',
    section: 'guides',
    title: 'Update crsp',
    intro: 'Install a new version. Running jobs finish first.',
    keywords: 'upgrade version release window nights restart',
    blocks: [
      h('console', 'In the console'),
      steps('Update crsp', [
        'Open Settings > Update window. A ready version shows there and on the CRSP page.',
        'Choose when to install it, or press Update to install it now.',
        'crsp stops new jobs, waits for running jobs to end, installs and starts again.',
      ]),
      go({ to: UPDATES_PATH, label: 'Open Update window' }),
      h('when', 'When it installs'),
      p(
        <>
          The {page('/settings/updates', 'Update window')} setting says when: at night,
          whenever the pool is idle, or only when you press Update.
        </>,
      ),
      h('cli', 'By command line'),
      code(
        'Look, then install',
        'crsp update status\ncrsp update check\ncrsp update apply',
      ),
    ],
  },

  'fix-offline': {
    id: 'fix-offline',
    section: 'guides',
    title: 'Fix: Machine offline',
    intro: 'A machine stopped reporting. Reconnect it.',
    keywords: 'offline heartbeat reconnect agent ssh raspberry unreachable restart',
    blocks: [
      h('reconnect', 'Reconnect it'),
      steps('Reconnect a machine', [
        'Open Doctor and find the machine.',
        'Press Reconnect it. crsp restarts its agent.',
        'Wait a few seconds. The line turns green when the machine reports again.',
      ]),
      p('Jobs that waited for the machine move to it when it is back.'),
      go({ to: '/doctor', label: 'Open Doctor' }),
      h('by-hand', 'When crsp cannot reach it'),
      p(
        'crsp cannot restart the agent of a machine it cannot reach. Doctor then shows the steps instead of the button.',
      ),
      steps('Bring the machine back', [
        'Check that the power supply and the network cable are plugged in.',
        'From your computer, connect and restart the agent with the first command below.',
        'Wait up to 30 seconds. If it still shows offline, read the agent log with the second command.',
        'Press Try again in Doctor.',
      ]),
      code('Restart the agent', "ssh pi@rpi5.local 'sudo systemctl restart crsp-agent'"),
      code(
        'Read the agent log',
        "ssh pi@rpi5.local 'journalctl -u crsp-agent -n 40 --no-pager'",
      ),
      p('Use the name of your own machine in place of rpi5.local.'),
    ],
  },

  'fix-draining': {
    id: 'fix-draining',
    section: 'guides',
    title: 'Fix: Machine draining',
    intro: 'A machine takes no new jobs while it finishes its own.',
    keywords: 'draining stop draining resume restart wait longer',
    blocks: [
      h('stop', 'Stop draining'),
      steps('Stop draining', [
        'Open Doctor and find the machine.',
        'Press Stop draining.',
        'The machine takes jobs again. Waiting jobs move to it.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      h('why', 'Why it drains'),
      p(
        <>
          Draining starts for a restart or an update, or when you drain it yourself, see{' '}
          {to('drain-machine', 'Drain or pause a machine')}. It ends by itself when the
          jobs end.
        </>,
      ),
      h('long', 'When a job holds it'),
      p(
        'The machine page says which job holds the drain. crsp waits 15 minutes, then stops that job. Press Wait longer to give it 30 more.',
      ),
      code('By command line', 'crsp machine resume build-box'),
    ],
  },

  'fix-docker': {
    id: 'fix-docker',
    section: 'guides',
    title: 'Fix: Docker not running',
    intro: 'Linux jobs cannot start on a machine whose Docker is down.',
    keywords:
      'docker engine whale wsl windows macos linux systemctl start desktop containers',
    blocks: [
      h('start', 'Start Docker'),
      steps('Start Docker', [
        'Open Doctor and find the Docker line.',
        'Press Start Docker.',
        'crsp starts it and the check turns green. Jobs for the machine start again.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      p(
        'Linux runners on that machine are containers, so no Docker means no jobs there. Jobs wait for another machine until Docker runs.',
      ),
      h('by-hand', "I'll do it myself"),
      p('Pick the system of the machine.'),
      h('windows', 'Windows'),
      steps('Start Docker on Windows', [
        'Open Docker Desktop from the Start menu and wait for "Engine running" at its bottom left.',
        'If it stays red, open PowerShell and run the line below, then open Docker Desktop again.',
        'Check it worked with docker version in the same PowerShell.',
      ]),
      code('Windows', 'wsl --shutdown'),
      h('macos', 'macOS'),
      steps('Start Docker on macOS', [
        'Open Docker from Applications, or run the line below in Terminal.',
        'Wait for the whale in the menu bar to stop moving.',
        'Check it worked with docker version.',
      ]),
      code('macOS', 'open -a Docker'),
      h('linux', 'Linux'),
      steps('Start Docker on Linux', [
        'Start the service with the line below.',
        'Check it runs with sudo systemctl status docker --no-pager.',
        'If it fails, read the last lines with sudo journalctl -u docker -n 30.',
      ]),
      code('Linux', 'sudo systemctl start docker'),
    ],
  },

  'fix-disk': {
    id: 'fix-disk',
    section: 'guides',
    title: 'Fix: Disk full',
    intro: 'A machine is nearly out of disk. Clean it up.',
    keywords: 'disk full space prune docker images cache clean cleanup free gb',
    blocks: [
      h('clean', 'Clean up now'),
      steps('Clean up the disk', [
        'Open Doctor and find the disk line.',
        'Press Clean up now.',
        'crsp removes Docker images and caches nobody used for 7 days. The disk line shows what was freed.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      h('why', 'Why it matters'),
      p(
        <>
          crsp stops new jobs on a machine with less than 5 GB free. It cleans caches by
          itself below the {to('limits', 'Keep free on disk', 'disk')} value.
        </>,
      ),
      h('by-hand', 'By hand'),
      p(
        'This is the command crsp runs on a Docker machine. It asks for an administrator.',
      ),
      code('Remove old Docker data', 'docker system prune -af --filter until=168h'),
      p(
        <>
          To keep more free from now on, raise Keep free on disk, see{' '}
          {to('change-limits', "Change a machine's limits")}.
        </>,
      ),
    ],
  },

  'fix-mac-queue': {
    id: 'fix-mac-queue',
    section: 'guides',
    title: 'Fix: macOS jobs wait',
    intro:
      'One Mac runs 2 virtual machines at a time. Add a second Mac to shorten the line.',
    keywords: 'mac macos tart vm apple limit queue second mac wait add machine',
    blocks: [
      h('why', 'Why they wait'),
      p(
        'Only 2 Tart VMs run at a time on one Mac. This is an Apple limit, not a crsp setting. The line clears by itself. crsp cannot add a Mac for you.',
      ),
      h('add', 'Add a second Mac'),
      steps('Add a second Mac', [
        'Open Setup > Machines > Add a machine and pick macOS.',
        'Run the one install command it shows on the new Mac.',
        'crsp makes its Tart runners. Waiting jobs move over within a minute.',
      ]),
      go(
        { to: ADD_MACHINE, label: 'Add a machine' },
        { to: '/analytics', label: 'Open Analytics' },
      ),
      p('The trend of the wait is in Analytics.'),
      code('Join command from a terminal', 'crsp machine add --name mac-two'),
    ],
  },

  'fix-permission': {
    id: 'fix-permission',
    section: 'guides',
    title: 'Fix: Missing Actions read permission',
    intro: 'crsp cannot read the Actions settings of a repository.',
    keywords:
      'permission github app actions read repository settings self-hosted allowed',
    blocks: [
      h('allow', 'Allow crsp to read Actions settings'),
      steps('Allow it', [
        'Open Doctor and find the repository.',
        'Press Allow crsp to read Actions settings.',
        'crsp asks GitHub for the permission. The check turns green when it is given.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      h('why', 'Why it matters'),
      p(
        'Without the permission crsp cannot see whether self-hosted runners are allowed on the repository. Jobs may wait and crsp cannot say why.',
      ),
      p(
        <>
          The App and its permissions are on the {page(GITHUB_PATH, 'GitHub App')} page.
        </>,
      ),
    ],
  },

  'fix-cpu-cap': {
    id: 'fix-cpu-cap',
    section: 'guides',
    title: 'Fix: CPU cap failed',
    intro: 'The machine kept its own limit, so jobs may use more CPU than you set.',
    keywords: 'cpu cap limit windows processor budget set again',
    blocks: [
      h('again', 'Set the CPU cap again'),
      steps('Set the CPU cap again', [
        'Open Doctor and find the machine.',
        'Press Set the CPU cap again.',
        'crsp sets the cap and checks it. The line turns green.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      h('why', 'Why it matters'),
      p(
        <>
          Jobs may then use more than the CPU budget (60% by default), and your own work
          gets less. See {to('limits', 'Limits', 'budgets')}.
        </>,
      ),
      p('If it fails again, the machine page shows the reason in its log.'),
    ],
  },

  'fix-runner': {
    id: 'fix-runner',
    section: 'guides',
    title: 'Fix: Runner trouble',
    intro: 'A runner is not taking jobs. Each kind of trouble has its own button.',
    keywords:
      'runner registration failed token labels wrong not managed record offline replace register again',
    blocks: [
      h('registration', 'Registration failed'),
      p(
        'GitHub refused the registration, for example because the one-time token had expired. Press Register again. crsp asks for a new token.',
      ),
      h('unmanaged', 'Not managed'),
      p(
        <>
          The runner is on GitHub, but no machine runs it and crsp did not make it. Press
          Delete registration. This is the same as{' '}
          {to('fix-github-only', 'Remove it from GitHub')}.
        </>,
      ),
      h('record', 'Record only'),
      p(
        <>
          crsp has a record, but the machine no longer has the runner and GitHub has none.
          Press Remove. This is the same as {to('fix-crsp-only', 'Delete the record')}.
        </>,
      ),
      h('labels', 'Wrong labels'),
      p(
        'The runner has no crsp-pool label, so no job picks it. Press Replace. crsp makes a new runner with the right labels.',
      ),
      go(
        { to: '/doctor', label: 'Open Doctor' },
        { to: RUNNERS_PATH, label: 'Open Runners' },
      ),
      code('See the runners from a terminal', 'crsp runner list'),
    ],
  },

  'fix-service': {
    id: 'fix-service',
    section: 'guides',
    title: 'Fix: Runner service did not start',
    intro: 'The runners of a machine take no jobs until its service runs.',
    keywords: 'service start windows runners not starting systemd stopped',
    blocks: [
      h('start', 'Start the service'),
      steps('Start the service', [
        'Open Doctor and find the machine.',
        'Press Start the service.',
        'crsp starts it. The runners take jobs when the line turns green.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      h('one', 'One runner'),
      p('To start the service of one stopped runner, open the runner and press Start.'),
      code('By command line', 'crsp runner start pool-6'),
      p('If it stops again, open the runner page. The log says why.'),
    ],
  },

  'fix-github-only': {
    id: 'fix-github-only',
    section: 'guides',
    title: 'Fix: Runner only on GitHub',
    intro: 'GitHub lists a runner that crsp has no record of.',
    keywords: 'github only runner registration delete remove offline old unmanaged',
    blocks: [
      h('remove', 'Remove it from GitHub'),
      steps('Remove it from GitHub', [
        'Open Doctor and find the runner.',
        'Press Remove it from GitHub, then confirm the name.',
        'The line turns green. This cannot be undone: the runner would have to register again.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      h('why', 'Why it matters'),
      p(
        'The runner shows offline in your GitHub runner list and takes no jobs. A job that asks for its labels would wait for it.',
      ),
      code(
        'Delete the registration of an offline runner',
        'crsp runner delete-offline old-win-9',
      ),
    ],
  },

  'fix-crsp-only': {
    id: 'fix-crsp-only',
    section: 'guides',
    title: 'Fix: Record only in crsp',
    intro: 'crsp has a record of a runner that GitHub does not know.',
    keywords: 'record only crsp runner delete stale missing github',
    blocks: [
      h('delete', 'Delete the record'),
      steps('Delete the record', [
        'Open Doctor and find the runner.',
        'Press Delete the record, then confirm.',
        'The machine and its other runners are not touched.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      h('why', 'Why it matters'),
      p(
        'crsp waits for that runner for jobs that never start. Deleting the record stops the wait.',
      ),
      code('Remove a runner from a terminal', 'crsp runner remove docker-4'),
    ],
  },

  'fix-webhook': {
    id: 'fix-webhook',
    section: 'guides',
    title: 'Fix: Webhook not answered',
    intro: 'GitHub does not answer the webhook, so new jobs are found late.',
    keywords: 'webhook delivery redeliver github test late polling address forward',
    blocks: [
      h('test', 'Send a test delivery'),
      steps('Send a test delivery', [
        'Open Doctor and find the webhook line.',
        'Press Send a test delivery. crsp asks GitHub to send the last 2 events again.',
        'When GitHub answers 200, the line turns green.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      h('meanwhile', 'Meanwhile'),
      p('New jobs are found by asking GitHub, up to 15 seconds late. Runs still start.'),
      h('address', 'If it keeps failing'),
      p(
        <>
          The console answers webhooks at the path <code>/webhooks/github</code>. GitHub
          must be able to reach it. See {to('ports', 'Ports and addresses')}.
        </>,
      ),
    ],
  },

  'fix-leftovers': {
    id: 'fix-leftovers',
    section: 'guides',
    title: 'Fix: Leftovers of an older install',
    intro: 'Services and folders of runners that no longer exist.',
    keywords: 'leftovers old install services folders remove cleanup disk names',
    blocks: [
      h('remove', 'Remove leftovers'),
      steps('Remove leftovers', [
        'Open Doctor and find the leftovers line.',
        'Look at the list: each item has its size and why it is left.',
        'Press Remove the items. Services are stopped, then deleted; folders are deleted.',
      ]),
      go({ to: '/doctor', label: 'Open Doctor' }),
      p(
        'The runners that work are not touched. An item with an open file is kept and removed after the next restart.',
      ),
      h('why', 'Why it matters'),
      p('No job uses them. Removing them frees their names and some disk.'),
      code('List or remove from a terminal', 'crsp machine leftovers build-box'),
    ],
  },

  words: {
    id: 'words',
    section: 'reference',
    title: 'Words',
    intro: 'What the words in the console mean.',
    keywords: 'glossary terms run job runner machine slot label limit drain menu',
    blocks: [
      h('work', 'Work'),
      list([
        <>{b('Run')}: one start of a workflow, for a push or a pull request.</>,
        <>{b('Job')}: one part of a run. It needs one runner.</>,
        <>{b('Step')}: one command list inside a job.</>,
        <>{b('Queue wait')}: how long a job waited before it started.</>,
        <>{b('Label')}: a word in runs-on. A job goes to a runner with all its labels.</>,
      ]),
      h('pool', 'The pool'),
      list([
        <>{b('Pool')}: all your machines and one line of jobs.</>,
        <>{b('Machine')}: a computer in the pool. It has slots.</>,
        <>{b('Slot')}: room for one job on a machine.</>,
        <>{b('Runner')}: the program that takes one job at a time.</>,
        <>{b('Limit')}: the share of memory and CPU jobs may use.</>,
        <>{b('Drain')}: let a machine finish its jobs and take no new ones.</>,
      ]),
      h('menu', 'The menu'),
      list([
        <>{b('CRSP')}: the first page, what the pool does now.</>,
        <>
          {b('Pool')}: Repositories, Runs and Jobs, each with a Live and a History switch.
        </>,
        <>
          {b('Setup')}: Repositories, Pool configuration, Machines, Runners and Shared
          services.
        </>,
        <>{b('Doctor')}: the checks and their fixes.</>,
        <>{b('Analytics')}: trends, savings and failures over time.</>,
        <>{b('Settings')}: the limits and your own choices.</>,
        <>{b('Help')}: this site.</>,
      ]),
      p(
        <>
          More on how they fit: {to('pool', 'The pool')} and{' '}
          {to('how-crsp-picks', 'How crsp picks a machine')}.
        </>,
      ),
    ],
  },

  settings: {
    id: 'settings',
    section: 'reference',
    title: 'Settings',
    intro: 'Every setting, in one line.',
    keywords:
      'setting options memory cpu public look sign in updates notices history users timeout logs order cloud port',
    blocks: settingsBlocks(),
  },

  ports: {
    id: 'ports',
    section: 'reference',
    title: 'Ports and addresses',
    intro: 'Where the console and the agents listen.',
    keywords: 'port address listen 8460 8461 webhook healthz network firewall url',
    blocks: [
      h('console', 'The console'),
      p(
        'The controller serves the console and its API on port 8460 unless you pick another. Change it in Settings; the console restarts on the new port.',
      ),
      go({ to: '/settings/port', label: 'Network ports' }),
      h('agents', 'The agents'),
      p(
        'Machines connect to the controller on port 8461. The installer sets the address for you. Open this port on the controller for your machines.',
      ),
      h('webhook', 'The webhook'),
      p(
        <>
          GitHub posts its events to <code>/webhooks/github</code> on the console address.
          GitHub must be able to reach that address. See{' '}
          {to('fix-webhook', 'Webhook not answered')}.
        </>,
      ),
      code('The webhook path', '/webhooks/github'),
      h('health', 'The health address'),
      p('The console answers a health check at /healthz, for your own monitoring.'),
      p(
        'The demo in this prototype shows other numbers for the console and agents. The values above are the controller defaults.',
      ),
    ],
  },

  cli: {
    id: 'cli',
    section: 'reference',
    title: 'CLI',
    intro: 'The crsp commands for what you do in the console.',
    keywords:
      'command line terminal crsp machine runner repo update doctor drain resume ssh',
    blocks: [
      p(
        'Run crsp help for the whole list. Commands that remove something ask first; add --yes to skip the question.',
      ),
      h('machines', 'Machines'),
      code(
        'Machines',
        'crsp machine list\ncrsp machine add --name build-box\ncrsp machine join-file --os linux\ncrsp machine drain build-box\ncrsp machine resume build-box\ncrsp machine remove build-box\ncrsp machine leftovers build-box',
      ),
      h('runners', 'Runners'),
      code(
        'Runners',
        'crsp runner list --machine build-box\ncrsp runner start pool-6\ncrsp runner reregister pool-6\ncrsp runner remove pool-6\ncrsp runner delete-offline old-win-9',
      ),
      h('repos', 'Repositories'),
      code(
        'Repositories',
        'crsp repo list --pool on\ncrsp repo enable luis-mc/padevia\ncrsp repo disable luis-mc/padevia\ncrsp repo policy luis-mc/padevia --max-parallel 4',
      ),
      h('jobs', 'Jobs'),
      code('Jobs', 'crsp job list --since 24h\ncrsp job watch'),
      h('care', 'Care of crsp'),
      code(
        'Care',
        'crsp doctor\ncrsp update status\ncrsp update apply\ncrsp restart\ncrsp backup\ncrsp open',
      ),
      p(
        <>
          Each command has its guide: {to('add-machine', 'Add a machine')},{' '}
          {to('drain-machine', 'Drain or pause a machine')}, {to('update', 'Update crsp')}
          .
        </>,
      ),
    ],
  },
};

/** The topics in the order of the tree, grouped by section. */
export const SECTION_ORDER: readonly HelpSection[] = [
  'start',
  'concepts',
  'guides',
  'reference',
];
