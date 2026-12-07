// The one content layer of the ten website concepts (CRSP429). Every word, command, number and demo row a visitor
// reads is here; a layout holds none (scripts/no-copy.mjs). Facts come from the repository's docs, named per block.
// Copy is new marketing copy for engineers (owner, 29 Nov). No competitor numbers (owner, 29 Nov).

export type Os = 'linux' | 'macos' | 'windows';
export type Availability = 'now' | 'planned';

export interface Link {
  label: string;
  href: string;
}

export interface Command {
  os: Os;
  /** What the tab says. */
  label: string;
  /** The prompt glyph of that shell. */
  prompt: string;
  lines: string[];
}

export interface Feature {
  id: string;
  /** A short command-like name, for terminal layouts (`crsp machines`). */
  verb: string;
  title: string;
  /** One line. */
  line: string;
  /** Two or three sentences. */
  body: string;
  /** Three facts, for dense layouts. */
  facts: string[];
  /** The headline features come first in every layout that cannot show all of them. */
  headline: boolean;
}

export interface Place {
  id: string;
  title: string;
  availability: Availability;
  /** The label a job uses, or the variable that carries it. */
  label: string;
  line: string;
  body: string;
  costLine: string;
}

export interface Step {
  n: number;
  id: string;
  title: string;
  line: string;
  body: string;
  /** How long it takes, in plain words. */
  takes: string;
  /** The way without a terminal (installer or console), said first in the compact steps. */
  click: string;
  /** The terminal way of the step: its own line, text and commands (docs/features/cli/spec.md command tree). */
  term: { line: string; body: string; commands?: Command[]; note?: string };
  /** The line of the installer and web app way. */
  appLine: string;
  commands?: Command[];
  /** A file a step shows instead of a command. */
  file?: { name: string; language: 'yaml' | 'diff'; lines: DiffLine[] };
  note?: string;
}

export interface DiffLine {
  kind: 'same' | 'remove' | 'add' | 'comment';
  text: string;
}

export interface Machine {
  name: string;
  os: Os;
  osLabel: string;
  cpu: string;
  memory: string;
  /** Percent, 0 to 100. */
  cpuLoad: number;
  memoryLoad: number;
  slots: number;
  busy: number;
  state: 'online' | 'busy' | 'offline';
  stateLabel: string;
}

export interface Job {
  id: string;
  repo: string;
  workflow: string;
  job: string;
  machine: string;
  state: 'running' | 'queued' | 'done' | 'failed';
  stateLabel: string;
  /** Shown as written. */
  waited: string;
  ran: string;
}

export interface LogLine {
  /** Seconds from the start of the job, for layouts that replay it. */
  at: number;
  time: string;
  source: 'github' | 'pool' | 'machine' | 'job';
  level: 'info' | 'ok' | 'warn';
  text: string;
}

export interface Content {
  product: {
    name: string;
    short: string;
    cli: string;
    version: string;
    licence: string;
    repo: string;
    site: string;
    tagline: string;
  };
  nav: {
    items: Link[];
    primary: Link;
    secondary: Link;
    skip: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    /** The headline in two parts, for layouts that break or colour it. */
    headlineParts: [string, string];
    sub: string;
    points: string[];
    primary: Link;
    secondary: Link;
    /** One line under the buttons. */
    reassurance: string;
    /** The hero as a shell session: what was typed and what came back. */
    session: { command: string; output: string[] }[];
  };
  audience: { title: string; line: string; fits: string[]; notFits: string[] };
  pillars: { id: string; title: string; line: string; body: string }[];
  places: { title: string; line: string; items: Place[]; note: string };
  features: { title: string; line: string; items: Feature[] };
  how: { title: string; line: string; steps: Step[]; after: string };
  workflow: {
    title: string;
    line: string;
    fileName: string;
    diff: DiffLine[];
    variables: { name: string; value: string; note: string }[];
    note: string;
  };
  demo: {
    title: string;
    line: string;
    caption: string;
    pool: {
      name: string;
      machinesOnline: string;
      slots: string;
      queue: string;
      jobsToday: string;
    };
    machines: Machine[];
    jobs: Job[];
    log: LogLine[];
    /** The words of the preview's own headings, so a layout can draw it in its own way. */
    labels: {
      overview: string;
      machines: string;
      jobs: string;
      log: string;
      machine: string;
      system: string;
      cpu: string;
      memory: string;
      slots: string;
      state: string;
      repo: string;
      job: string;
      waited: string;
      ran: string;
      queue: string;
      today: string;
      demoBadge: string;
    };
  };
  cost: {
    title: string;
    line: string;
    badge: string;
    assumption: string;
    /** Said after the pool price: it holds for jobs on the owner's own machines only. */
    localLabel: string;
    rows: {
      who: string;
      perMinute: string;
      perMonth: string;
      note: string;
      ours: boolean;
      planned?: boolean;
    }[];
    caveats: string[];
    source: string;
    /** The inputs of a calculator, for the layout that draws one. */
    calculator: {
      minutesLabel: string;
      minutesDefault: number;
      minutesMin: number;
      minutesMax: number;
      minutesStep: number;
      hostedRate: number;
      hostedRateLabel: string;
      resultHosted: string;
      resultPool: string;
      resultSaved: string;
      unit: string;
    };
  };
  limits: { title: string; line: string; items: { title: string; body: string }[] };
  requirements: {
    title: string;
    line: string;
    rows: { name: string; value: string }[];
    permissionsTitle: string;
    permissions: { scope: string; access: string; why: string }[];
  };
  security: {
    title: string;
    line: string;
    points: { title: string; body: string }[];
    link: Link;
  };
  download: {
    title: string;
    line: string;
    version: string;
    systems: { os: Os; label: string; formats: string; arch: string }[];
    verifyTitle: string;
    verify: Command[];
    unsigned: string;
    link: Link;
  };
  themes: {
    title: string;
    line: string;
    switcherLabel: string;
    modeLabel: string;
    modes: { id: 'dark' | 'light'; label: string }[];
    note: string;
  };
  faq: { title: string; items: { q: string; a: string }[] };
  docs: {
    title: string;
    line: string;
    groups: { title: string; links: (Link & { line: string })[] }[];
  };
  closing: { headline: string; line: string; primary: Link; secondary: Link };
  footer: { line: string; links: Link[]; legal: string };
  /** Small words of the interface, shared by every layout. */
  ui: {
    orCommand: string;
    mainMenu: string;
    wayLabel: string;
    wayApp: string;
    wayTerminal: string;
    wayAppHint: string;
    wayTerminalHint: string;
    stepsLabel: string;
    theCommand: string;
    yourSystem: string;
    getInstaller: string;
    copy: string;
    copied: string;
    planned: string;
    available: string;
    example: string;
    menu: string;
    close: string;
    search: string;
    searchHint: string;
    palettePlaceholder: string;
    paletteEmpty: string;
    jumpTo: string;
    step: string;
    of: string;
    next: string;
    back: string;
    expand: string;
    collapse: string;
    play: string;
    pause: string;
    replay: string;
    before: string;
    after: string;
    diffView: string;
    showAll: string;
    showLess: string;
    showAllSteps: string;
    perMonth: string;
    perMinute: string;
    readMore: string;
    seeAlso: string;
    name: string;
    synopsis: string;
    description: string;
    options: string;
    examples: string;
    files: string;
    bugs: string;
    exitStatus: string;
    statusOk: string;
    contents: string;
    note: string;
    results: string;
    keys: { key: string; does: string }[];
  };
}

const REPO = 'https://github.com/luis-mc/ci-runners-shared-pool';
const SITE = 'https://crsp.luismc.net';
/** The version of the latest release: the build writes it in (`__CRSP_VERSION__`), so no page repeats a number by hand. The build's own script only reads titles, so it needs no version. */
export const VERSION: string =
  typeof __CRSP_VERSION__ === 'string' ? __CRSP_VERSION__ : '0.0.0';

export const content: Content = {
  product: {
    name: 'CI Runners Shared Pool',
    short: 'CRSP',
    cli: 'crsp',
    version: VERSION,
    licence: 'Apache 2.0',
    repo: REPO,
    site: SITE,
    tagline: 'GitHub Actions on machines you already own.',
  },

  nav: {
    items: [
      { label: 'Why', href: '#why' },
      { label: 'Where jobs run', href: '#places' },
      { label: 'Features', href: '#features' },
      { label: 'Install', href: '#install' },
      { label: 'Cost', href: '#cost' },
      { label: 'Docs', href: '#docs' },
    ],
    primary: { label: 'Install', href: '#install' },
    secondary: { label: 'GitHub', href: REPO },
    skip: 'Skip to the content',
  },

  hero: {
    // Owner, 29 Nov: the top line says what it is, not the licence.
    eyebrow: 'Self-hosted runners for GitHub Actions · Windows, macOS, Linux',
    // Owner, 29 Nov: no "$0" in the headline (a job on AWS or a hosted runner is not free). The point is the shared pool:
    // the most out of your own machines, and cheaper cloud options when you choose.
    headline:
      'One runner pool for all your private repositories. Your machines first. Cheaper cloud when you choose.',
    headlineParts: [
      'One runner pool for all your private repositories.',
      'Your machines first. Cheaper cloud when you choose.',
    ],
    // Owner, 29 Nov: self-hosted is not the point (GitHub has that); the shared pool is. docs/overview/product.md, github-integration R5.20, R5.21.
    sub: 'A plain self-hosted runner belongs to one repository, or needs an organisation to be shared. CRSP turns your computers into one self-hosted pool that every private repository you turn on shares, so no machine sits idle while a job waits. Public repositories can join too, if you turn that on. You decide where each job runs: your machines first, then a cheaper cloud you choose.',
    points: [
      'One pool for all your repositories, private ones included: no runner set up per repository',
      'Windows, macOS and Linux machines in the same pool',
      'A console on your network: add machines, watch jobs, fix problems',
    ],
    primary: { label: 'Install in 3 steps', href: '#install' },
    secondary: { label: 'See it run', href: '#demo' },
    reassurance: 'No account. No minutes to buy.',
    // docs/features/machines/spec.md R5.3, docs/overview/product.md (ports), .github/workflows/ci.yml (runs-on)
    session: [
      {
        command: `curl -fsSL ${REPO}/releases/latest/download/install.sh | sh`,
        output: [
          'Downloaded the Controller for linux/x64. SHA-256 checked.',
          'Controller installed as a service.',
          'Console: https://pool.lan:8460',
        ],
      },
      {
        command: '# on build-01: paste the command that Add machine shows in the console',
        output: [
          'Downloaded the Agent from pool.lan. SHA-256 checked.',
          'build-01 joined the pool. 4 slots ready.',
        ],
      },
      {
        command: 'crsp repos runs-on-pr --repo you/app',
        output: [
          'Pull request opened: runs-on now reads CRSP_RUNS_ON_LINUX. Review and merge it.',
        ],
      },
      {
        command: 'git push   # after the merge',
        output: [
          'ci / test  → build-01  queued 2 s, running',
          'ci / lint  → mac-mini  queued 1 s, running',
          'Cost of this run: $0.00',
        ],
      },
    ],
  },

  audience: {
    title: 'Who it is for',
    line: 'A developer or a small team that pays for hosted CI minutes and has computers that sit idle.',
    fits: [
      'You have private repositories and a hosted-minutes bill',
      'You have a desktop, a spare laptop, a Mac mini or a server that is on most of the day',
      'You want Windows, macOS and Linux jobs without three separate setups',
      'You want to see and control where your code is built',
    ],
    notFits: [
      'Your repositories are all public: hosted runners are already free there',
      'You have no machine that stays on: the pool saves only while machines are on',
      'You want a hosted service: this runs on your computers, and you look after them',
    ],
  },

  pillars: [
    {
      id: 'pool',
      title: 'One pool, every repository',
      line: 'What plain self-hosted runners do not give you.',
      body: 'A machine joins the pool, not a repository. Every repository you turn on shares the same machines, private ones included, with a fair share of the queue for each. The pool creates and removes the GitHub runners for you, so there is no runner to register by hand.',
    },
    {
      id: 'control',
      title: 'You choose where jobs run',
      line: 'Local first. Anything else is your call.',
      body: 'Each job runs on your own machines by default. When the pool is busy or off, you decide what happens: wait, fall back to hosted runners, or (planned) start machines in your own AWS account, each with a cap you set.',
    },
    {
      id: 'systems',
      title: 'Three systems, one queue',
      line: 'Windows, macOS and Linux together.',
      body: 'One console and one queue per machine for every system. A workflow asks for a system by a variable, and the pool finds a machine with a free slot.',
    },
    {
      id: 'cost',
      title: '$0 a minute',
      line: 'What follows from using your own machines.',
      body: 'Jobs run on computers you own, so there is no per-minute price and nothing to buy. You pay for power and hardware you already have.',
    },
  ],

  // docs/features/github-integration/spec.md R5.114 (built: routing and caps), docs/features/aws-overflow/spec.md (proposed)
  places: {
    title: 'Where your jobs run',
    line: 'You set the order. The pool follows it, job by job.',
    items: [
      {
        id: 'local',
        title: 'Your machines',
        availability: 'now',
        label: 'CRSP_RUNS_ON_LINUX',
        line: 'The default. Free, fast and on your network.',
        body: 'Desktops, laptops, Mac minis and servers that joined the pool. Caches and built images stay on the local network, so the second run is quick.',
        costLine: '$0 a minute',
      },
      {
        id: 'hosted',
        title: 'GitHub-hosted runners',
        availability: 'now',
        label: 'ubuntu-latest',
        line: 'A fallback you can switch on, with a cap in minutes.',
        body: 'When your machines are off or full, a job can go to a hosted runner instead of waiting. You set how many minutes a month may go there.',
        costLine: 'GitHub price, up to your cap',
      },
      {
        id: 'aws',
        title: 'Your AWS account',
        availability: 'planned',
        label: 'aws_ec2',
        line: 'Overflow machines that the pool starts and stops for you.',
        body: 'Planned: the pool starts EC2 machines in your own account for the overflow and removes them when the queue is empty, inside a budget in dollars that you set.',
        costLine: 'AWS price, up to your budget',
      },
    ],
    note: 'Jobs on your machines never leave your network. A job you send to a hosted runner or to your cloud account runs there, and the console says so on every run.',
  },

  // First paragraphs of docs/features/<feature>/spec.md, rewritten short.
  features: {
    title: 'What the pool does',
    line: 'Everything a self-hosted setup makes you build by hand.',
    items: [
      {
        id: 'machines',
        verb: 'machines',
        title: 'Machines join with one command',
        line: 'The console shows the command. Paste it on the machine.',
        body: 'The command carries the controller address, its certificate fingerprint and a one-time code that works once and expires after 15 minutes. Changes that restart runners wait for running jobs. They never cut a job.',
        facts: [
          'One-time join code, 15 minutes',
          'Certificate fingerprint checked',
          'Never cuts a running job',
        ],
        headline: true,
      },
      {
        id: 'runners',
        verb: 'runners',
        title: 'Runners are made and removed for you',
        line: 'No runner tokens, no per-repository setup.',
        body: 'The pool creates GitHub self-hosted runners on your machines, watches them and removes them. A job can run in a clean container that is removed after it. A virtual machine per job is planned.',
        facts: [
          'A clean container per job',
          'Virtual machine per job: planned',
          'Old runners cleaned up',
        ],
        headline: true,
      },
      {
        id: 'scheduling',
        verb: 'slots',
        title: 'A load budget keeps machines usable',
        line: 'Your desktop stays a desktop.',
        body: 'Each machine has one queue and a fixed number of slots. By default the pool keeps a machine at or below 85% memory and 60% CPU in total, so you can keep working on it.',
        facts: [
          'One queue per machine',
          'Default budget 85% memory, 60% CPU',
          'Slots you set per machine',
        ],
        headline: true,
      },
      {
        id: 'caches',
        verb: 'cache',
        title: 'Caches stay on your network',
        line: 'Stop downloading the same things on every run.',
        body: 'The actions cache, git history, tools and images are kept on the local network. The next job, on any machine, reads them from there.',
        facts: [
          'actions/cache served locally',
          'Git history kept',
          'Tools and images kept',
        ],
        headline: true,
      },
      {
        id: 'registry',
        verb: 'images',
        title: 'Job images are built once',
        line: 'The next machine pulls in minutes.',
        body: 'Building a job image on a machine takes 15 to 36 minutes. The pool builds each image once, keeps it inside the controller, and every other machine pulls it.',
        facts: [
          'Built once per pool',
          'Kept inside the controller',
          'Minutes instead of 15 to 36',
        ],
        headline: false,
      },
      {
        id: 'insights',
        verb: 'insights',
        title: 'CI run insights',
        line: 'Where the time of a run really goes.',
        body: 'The pool sees every job it runs: waiting, holding and running time, the slow steps, the flaky tests. It ranks what to fix next. Nothing changes the pool by itself.',
        facts: [
          'Wait, hold and run split',
          'Flaky and slow tests',
          'A ranked "do next" list',
        ],
        headline: true,
      },
      {
        id: 'observability',
        verb: 'top',
        title: 'A live view of the pool',
        line: 'Queue, jobs and load, right now.',
        body: 'See what the pool is doing, what it did, and who changed it. Nothing is sent anywhere else.',
        facts: ['Live queue and load', 'History of jobs', 'Audit of changes'],
        headline: false,
      },
      {
        id: 'doctor',
        verb: 'doctor',
        title: 'A doctor that says how to fix it',
        line: 'Health checks with the fix steps.',
        body: 'The doctor checks that the whole pool is healthy and gives the steps for each problem. It only reads. It never changes anything.',
        facts: ['Checks every machine', 'Fix steps per problem', 'Read only'],
        headline: true,
      },
      {
        id: 'notifications',
        verb: 'notify',
        title: 'Told once, when it needs you',
        line: 'Not over and over.',
        body: 'A machine went offline, a job waits too long, a disk is nearly full, an update is ready. The pool tells you once per change.',
        facts: ['Offline machine', 'Long wait, full disk', 'Update ready'],
        headline: false,
      },
      {
        id: 'github',
        verb: 'github',
        title: 'Your own GitHub App',
        line: 'Made in a first-run wizard. No shared app, no shared secrets.',
        body: 'Each controller registers its own GitHub App with a short list of permissions. People sign in to the console with GitHub, and the first sign-in becomes the owner.',
        facts: [
          'One app per controller',
          'Six permissions, listed below',
          'Sign in with GitHub',
        ],
        headline: false,
      },
      {
        id: 'console',
        verb: 'console',
        title: 'A keyboard-first console',
        line: 'Nine screens, a command palette, twelve themes.',
        body: 'The controller serves the console on your network. Every action has a key, the command palette reaches every screen, and the look is yours: six colour themes and six terminal palettes, dark or light.',
        facts: [
          'Command palette and shortcuts',
          '12 themes, dark and light',
          'HTTPS on your network',
        ],
        headline: false,
      },
      {
        id: 'operations',
        verb: 'service',
        title: 'Runs as a service',
        line: 'One command per system installs it.',
        body: 'The controller and the agents run as services and update themselves when you say so. One config file, checked against one schema.',
        facts: ['Service on every system', 'Updates when you say', 'One config file'],
        headline: false,
      },
      {
        id: 'tray',
        verb: 'tray',
        title: 'A tray icon on each desktop',
        line: 'Pause the machine when you need all of it.',
        body: 'A small icon on each desktop machine shows what the pool is doing there and lets the person at the machine pause it.',
        facts: [
          'Shows jobs on this machine',
          'Pause from the desktop',
          'Windows, macOS, Linux',
        ],
        headline: false,
      },
    ],
  },

  // docs/features/operations/spec.md R5.1 (install scripts: planned as release assets), docs/features/machines/spec.md R5.3,
  // apps/controller/internal/machines/service.go (join command), docs/overview/product.md (variables and ports)
  how: {
    title: 'Install in 3 steps',
    line: 'About ten minutes for the first machine. One command for each one after it.',
    steps: [
      {
        n: 1,
        id: 'controller',
        title: 'Install the Controller',
        line: 'On one computer that stays on.',
        body: 'Start here: nothing has to be on the computer first. The one-line script downloads the Controller for your system, checks its SHA-256 and build provenance, and installs it as a service. It needs only curl on Linux and macOS, or PowerShell on Windows. The Controller runs the pool and serves the console.',
        takes: '2 minutes',
        click:
          'Download the installer for your system and open it. It installs the Controller, the console and the service.',
        appLine: 'Download, open, done. On one computer that stays on.',
        term: {
          line: 'One line in a terminal, on one computer that stays on.',
          body: 'The script downloads the Controller for your system, checks its SHA-256 and build provenance, and installs it as a service. It needs only curl. On Windows the line works in Command Prompt and in PowerShell.',
          note: 'Linux and macOS use the same line: the script reads your system and CPU, then downloads the file that matches. Windows has its own script.',
        },
        commands: [
          {
            os: 'linux',
            label: 'Linux',
            prompt: '$',
            lines: [`curl -fsSL ${REPO}/releases/latest/download/install.sh | sh`],
          },
          {
            os: 'macos',
            label: 'macOS',
            prompt: '$',
            lines: [`curl -fsSL ${REPO}/releases/latest/download/install.sh | sh`],
          },
          {
            os: 'windows',
            label: 'Windows',
            prompt: '>',
            lines: [
              `powershell -NoProfile -Command "irm ${REPO}/releases/latest/download/install.ps1 | iex"`,
            ],
          },
        ],
        note: 'Prefer a file? Every installer is on the download page with its checksum.',
      },
      {
        n: 2,
        id: 'github',
        title: 'Connect GitHub and add machines',
        line: 'The console walks you through both.',
        body: 'Open the console. A wizard registers your own GitHub App. Then press Add machine: the console shows one command with a one-time code. Paste it on each computer that should join. Nothing has to be on that computer first: the command downloads the Agent from your Controller, checks it, installs it and joins the pool.',
        takes: '5 minutes',
        click:
          'The console opens when the installer ends. A wizard registers your GitHub App. Then press Add machine for each computer that joins: the console gives one line to paste there, and the machine shows up in the list.',
        appLine: 'Two short wizards in the console.',
        term: {
          line: 'One command on the Controller, one on each machine.',
          body: 'GitHub asks you to approve your new GitHub App in a browser, so that one part stays in the console. Machines join from the terminal: one command prints the join command, and you run that on each computer.',
          commands: [
            {
              os: 'linux',
              label: 'Linux',
              prompt: '$',
              lines: [
                'crsp login https://pool.lan:8460',
                'crsp machine add',
                '# It prints a join command with a one-time code. On each computer that joins:',
                'sudo crsp agent install --controller pool.lan:8461 \\',
                '  --fingerprint sha256:9f2c…e1a7 --join-code 7K2M-Q9XD',
              ],
            },
            {
              os: 'macos',
              label: 'macOS',
              prompt: '$',
              lines: [
                'crsp login https://pool.lan:8460',
                'crsp machine add',
                '# It prints a join command with a one-time code. On each computer that joins:',
                'sudo crsp agent install --controller pool.lan:8461 \\',
                '  --fingerprint sha256:9f2c…e1a7 --join-code 7K2M-Q9XD',
              ],
            },
            {
              os: 'windows',
              label: 'Windows',
              prompt: 'PS>',
              lines: [
                'crsp login https://pool.lan:8460',
                'crsp machine add',
                '# It prints a join command with a one-time code. On each computer that joins:',
                'crsp.exe agent install --controller pool.lan:8461 `',
                '  --fingerprint sha256:9f2c…e1a7 --join-code 7K2M-Q9XD',
              ],
            },
          ],
        },
        commands: [
          {
            os: 'linux',
            label: 'Linux',
            prompt: '$',
            lines: [
              '# Copied from the console, shortened here. When crsp is missing it first',
              '# downloads the Agent from your Controller and checks it. Then it runs:',
              'sudo crsp agent install --controller pool.lan:8461 \\',
              '  --fingerprint sha256:9f2c…e1a7 --join-code 7K2M-Q9XD',
            ],
          },
          {
            os: 'macos',
            label: 'macOS',
            prompt: '$',
            lines: [
              '# Copied from the console, shortened here. When crsp is missing it first',
              '# downloads the Agent from your Controller and checks it. Then it runs:',
              'sudo crsp agent install --controller pool.lan:8461 \\',
              '  --fingerprint sha256:9f2c…e1a7 --join-code 7K2M-Q9XD',
            ],
          },
          {
            os: 'windows',
            label: 'Windows',
            prompt: 'PS>',
            lines: [
              '# Copied from the console, shortened here. When crsp.exe is missing it first',
              '# downloads the Agent from your Controller and checks it. Then it runs:',
              'crsp.exe agent install --controller pool.lan:8461 `',
              '  --fingerprint sha256:9f2c…e1a7 --join-code 7K2M-Q9XD',
            ],
          },
        ],
        note: 'The code works once and expires after 15 minutes. A Linux or macOS machine needs curl and openssl for the download.',
      },
      {
        n: 3,
        id: 'workflow',
        title: 'Turn on a repository',
        line: 'One switch in the console. The pool opens the pull request.',
        body: 'Turn a repository on in the console. The pool sets the variables on it. Then ask for the pull request, in the console or with the command below: the pool reads your workflows, shows the change as a diff and opens one pull request per repository. You review and merge it; the pool never merges and never pushes.',
        takes: '3 minutes',
        click:
          'All in the console: turn the repository on, look at the diff, and let the pool open the pull request. You merge it.',
        appLine: 'One switch in the console. The pool opens the pull request.',
        term: {
          line: 'Three commands. The pool opens the pull request.',
          body: 'The first turns the repository on and sets its variables. The second shows the workflow change as a diff. The third opens the pull request. You merge it.',
          commands: [
            {
              os: 'linux',
              label: 'Any system',
              prompt: '$',
              lines: [
                'crsp repo enable OWNER/NAME',
                'crsp repos runs-on-pr --repo OWNER/NAME --preview',
                'crsp repos runs-on-pr --repo OWNER/NAME',
              ],
            },
          ],
        },
        commands: [
          {
            os: 'linux',
            label: 'Any system',
            prompt: '$',
            lines: [
              'crsp repos runs-on-pr --repo OWNER/NAME --preview',
              'crsp repos runs-on-pr --repo OWNER/NAME',
            ],
          },
        ],
        file: {
          name: '.github/workflows/ci.yml',
          language: 'diff',
          lines: [
            { kind: 'same', text: 'jobs:' },
            { kind: 'same', text: '  test:' },
            { kind: 'remove', text: '    runs-on: ubuntu-latest' },
            {
              kind: 'add',
              text: '    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}',
            },
            { kind: 'same', text: '    steps:' },
            { kind: 'same', text: '      - uses: actions/checkout@v5' },
            { kind: 'same', text: '      - run: make test' },
          ],
        },
        note: 'Nothing else in the workflow changes. Your actions, caches and secrets work as before.',
      },
    ],
    after:
      'Merge the pull request and push a commit. The job shows in the console, on the machine that took it.',
  },

  workflow: {
    title: 'One line in your workflow',
    line: 'The pool sets a variable on each repository you turn on. Your workflow reads it.',
    fileName: '.github/workflows/ci.yml',
    diff: [
      { kind: 'same', text: 'name: ci' },
      { kind: 'same', text: 'on: [push, pull_request]' },
      { kind: 'same', text: 'jobs:' },
      { kind: 'same', text: '  test:' },
      { kind: 'remove', text: '    runs-on: ubuntu-latest' },
      { kind: 'add', text: '    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}' },
      { kind: 'same', text: '    steps:' },
      { kind: 'same', text: '      - uses: actions/checkout@v5' },
      { kind: 'same', text: '      - uses: actions/cache@v5' },
      { kind: 'same', text: '        with: { path: ~/.cache, key: deps }' },
      { kind: 'same', text: '      - run: make test' },
      { kind: 'same', text: '  package-windows:' },
      { kind: 'remove', text: '    runs-on: windows-latest' },
      { kind: 'add', text: '    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_WINDOWS) }}' },
      { kind: 'same', text: '    steps:' },
      { kind: 'same', text: '      - run: ./build.ps1' },
    ],
    variables: [
      {
        name: 'CRSP_RUNS_ON_LINUX',
        value: '["self-hosted","linux","x64"]',
        note: 'Linux jobs',
      },
      {
        name: 'CRSP_RUNS_ON_WINDOWS',
        value: '["self-hosted","windows","x64"]',
        note: 'Windows jobs',
      },
      {
        name: 'CRSP_RUNS_ON_MACOS',
        value: '["self-hosted","macos","arm64"]',
        note: 'macOS jobs',
      },
    ],
    note: 'Turn the repository off in the console and its variables are removed, after the console names the workflows that still read them. Give a job a hosted default if it must keep running then.',
  },

  // Demo data only. No real machine, repository or person.
  demo: {
    title: 'The console, on a demo pool',
    line: 'Real console parts with made-up data. Change the theme in the header: the console has the same twelve.',
    caption: 'Demo pool. No real machine or repository is shown.',
    pool: {
      name: 'demo-pool',
      machinesOnline: '4 of 5 online',
      slots: '9 of 14 slots busy',
      queue: '1 job waiting',
      jobsToday: '312 jobs today',
    },
    machines: [
      {
        name: 'build-01',
        os: 'linux',
        osLabel: 'Ubuntu 24.04',
        cpu: '16 cores',
        memory: '64 GiB',
        cpuLoad: 52,
        memoryLoad: 61,
        slots: 4,
        busy: 3,
        state: 'busy',
        stateLabel: 'Busy',
      },
      {
        name: 'mac-mini',
        os: 'macos',
        osLabel: 'macOS 15, Apple silicon',
        cpu: '10 cores',
        memory: '32 GiB',
        cpuLoad: 38,
        memoryLoad: 47,
        slots: 2,
        busy: 1,
        state: 'online',
        stateLabel: 'Online',
      },
      {
        name: 'desk-win',
        os: 'windows',
        osLabel: 'Windows 11 Pro',
        cpu: '12 cores',
        memory: '32 GiB',
        cpuLoad: 57,
        memoryLoad: 72,
        slots: 3,
        busy: 3,
        state: 'busy',
        stateLabel: 'Busy',
      },
      {
        name: 'nuc-02',
        os: 'linux',
        osLabel: 'Fedora 43',
        cpu: '8 cores',
        memory: '32 GiB',
        cpuLoad: 21,
        memoryLoad: 33,
        slots: 3,
        busy: 2,
        state: 'online',
        stateLabel: 'Online',
      },
      {
        name: 'old-laptop',
        os: 'linux',
        osLabel: 'Debian 13',
        cpu: '4 cores',
        memory: '16 GiB',
        cpuLoad: 0,
        memoryLoad: 0,
        slots: 2,
        busy: 0,
        state: 'offline',
        stateLabel: 'Offline',
      },
    ],
    jobs: [
      {
        id: '4821',
        repo: 'acme/api',
        workflow: 'ci',
        job: 'test',
        machine: 'build-01',
        state: 'running',
        stateLabel: 'Running',
        waited: '2 s',
        ran: '1 min 12 s',
      },
      {
        id: '4822',
        repo: 'acme/api',
        workflow: 'ci',
        job: 'lint',
        machine: 'nuc-02',
        state: 'running',
        stateLabel: 'Running',
        waited: '1 s',
        ran: '41 s',
      },
      {
        id: '4820',
        repo: 'acme/web',
        workflow: 'ci',
        job: 'e2e',
        machine: 'mac-mini',
        state: 'running',
        stateLabel: 'Running',
        waited: '3 s',
        ran: '4 min 05 s',
      },
      {
        id: '4823',
        repo: 'acme/desktop',
        workflow: 'release',
        job: 'package-windows',
        machine: 'desk-win',
        state: 'running',
        stateLabel: 'Running',
        waited: '6 s',
        ran: '2 min 30 s',
      },
      {
        id: '4824',
        repo: 'acme/web',
        workflow: 'ci',
        job: 'unit',
        machine: '',
        state: 'queued',
        stateLabel: 'Waiting',
        waited: '9 s',
        ran: '',
      },
      {
        id: '4819',
        repo: 'acme/docs',
        workflow: 'pages',
        job: 'build',
        machine: 'nuc-02',
        state: 'done',
        stateLabel: 'Done',
        waited: '1 s',
        ran: '58 s',
      },
      {
        id: '4818',
        repo: 'acme/api',
        workflow: 'ci',
        job: 'integration',
        machine: 'build-01',
        state: 'failed',
        stateLabel: 'Failed',
        waited: '2 s',
        ran: '3 min 44 s',
      },
    ],
    log: [
      {
        at: 0,
        time: '14:02:07',
        source: 'github',
        level: 'info',
        text: 'push to acme/api · workflow ci · job test',
      },
      {
        at: 1,
        time: '14:02:08',
        source: 'pool',
        level: 'info',
        text: 'job 4821 queued · wants linux · 3 machines match',
      },
      {
        at: 2,
        time: '14:02:09',
        source: 'pool',
        level: 'info',
        text: 'build-01 has a free slot · load 52% CPU, 61% memory · inside budget',
      },
      {
        at: 3,
        time: '14:02:10',
        source: 'machine',
        level: 'ok',
        text: 'build-01 took job 4821 · waited 2 s',
      },
      {
        at: 4,
        time: '14:02:11',
        source: 'machine',
        level: 'info',
        text: 'image ubuntu-24.04 found in the pool registry · no build',
      },
      {
        at: 6,
        time: '14:02:13',
        source: 'job',
        level: 'info',
        text: 'actions/checkout · git history from the local cache',
      },
      {
        at: 8,
        time: '14:02:15',
        source: 'job',
        level: 'ok',
        text: 'actions/cache · hit · restored 1.8 GiB from the pool in 4 s',
      },
      {
        at: 10,
        time: '14:02:17',
        source: 'job',
        level: 'info',
        text: 'make test · 1,204 tests',
      },
      {
        at: 15,
        time: '14:03:19',
        source: 'job',
        level: 'ok',
        text: 'make test · passed in 1 min 02 s',
      },
      {
        at: 16,
        time: '14:03:20',
        source: 'machine',
        level: 'info',
        text: 'runner removed · slot free on build-01',
      },
      {
        at: 17,
        time: '14:03:21',
        source: 'pool',
        level: 'ok',
        text: 'job 4821 done · ran 1 min 12 s on your machine · cost $0.00',
      },
    ],
    labels: {
      overview: 'Overview',
      machines: 'Machines',
      jobs: 'Jobs',
      log: 'Job log',
      machine: 'Machine',
      system: 'System',
      cpu: 'CPU',
      memory: 'Memory',
      slots: 'Slots',
      state: 'State',
      repo: 'Repository',
      job: 'Job',
      waited: 'Waited',
      ran: 'Ran',
      queue: 'Queue',
      today: 'Today',
      demoBadge: 'Demo data',
    },
  },

  // Cost example: GitHub's published list price for 4-vCPU Linux, read 25 Nov 2026, and the owner's own machines at $0
  cost: {
    title: 'What it could save',
    line: 'An example, not a measurement.',
    badge: 'Example',
    assumption:
      '10,000 minutes a month of 4-vCPU Linux jobs in private repositories, all on your own machines. GitHub price read on 25 Nov 2026. A job you send to a hosted runner or to AWS is billed there.',
    localLabel: 'on your machines',
    rows: [
      {
        who: 'GitHub-hosted runners',
        perMinute: '$0.012',
        perMonth: '$120',
        note: '4-vCPU Linux, list price',
        ours: false,
      },
      {
        who: 'Your pool',
        perMinute: '$0',
        perMonth: '$0',
        note: 'Power and hardware not counted',
        ours: true,
      },
      {
        who: 'Your AWS account, if every minute overflowed',
        perMinute: 'about $0.003',
        perMonth: 'about $30',
        note: 'One 4-vCPU EC2 machine (c7i.xlarge, us-east-1) on demand at $0.1785 an hour, read on 29 Nov 2026. Spot is lower. AWS bills you directly.',
        ours: false,
        planned: true,
      },
    ],
    caveats: [
      'Power and hardware are yours and are not in this example.',
      'It saves only while your machines are on and large enough for the job.',
      'Public repositories run free on hosted runners, so the pool saves nothing there.',
      'The AWS row is the worst case: overflow is only for jobs your machines cannot take. Disk, traffic and the time a machine takes to start are not in it. AWS overflow is planned, not built.',
    ],
    source:
      'Sources: the cost study in the docs, section 6; the AWS EC2 on-demand price list.',
    calculator: {
      minutesLabel: 'Private CI minutes a month',
      minutesDefault: 10000,
      minutesMin: 1000,
      minutesMax: 100000,
      minutesStep: 1000,
      hostedRate: 0.012,
      hostedRateLabel: '$0.012 a minute (4-vCPU Linux, GitHub list price, 25 Nov 2026)',
      resultHosted: 'On hosted runners',
      resultPool: 'On your pool',
      resultSaved: 'Stays with you',
      unit: 'a month',
    },
  },

  limits: {
    title: 'What it does not do',
    line: 'Better to know now.',
    items: [
      {
        title: 'It does not save on public repositories',
        body: 'Hosted runners are free for public repositories. Keep those where they are.',
      },
      {
        title: 'It does not run when your machines are off',
        body: 'Savings last only while machines are on. You choose what a job does then: wait, or fall back to a hosted runner within your cap.',
      },
      {
        title: 'It is not a hosted service',
        body: 'There is no cloud of ours. The Controller and the machines are yours to keep on and up to date; the doctor and the notifications help.',
      },
      {
        title: 'The installers are not signed yet',
        body: 'Windows SmartScreen and macOS Gatekeeper may warn. Every file has a SHA-256 and a build attestation you can check.',
      },
    ],
  },

  // docs/overview/product.md (ports), docs/features/runners/spec.md (hosts), docs/features/github-integration/spec.md R5.23
  requirements: {
    title: 'What you need',
    line: 'Short list. No cloud account.',
    rows: [
      {
        name: 'Controller',
        value: 'One computer that stays on: Windows, macOS or Linux, x64 or arm64',
      },
      {
        name: 'Pool machines',
        value: 'Any computer on the same network. At least 2 CPUs and 4 GiB for the pool',
      },
      {
        name: 'Container jobs',
        value:
          'Linux, or Windows with WSL2. Jobs can also run on a persistent runner on any system',
      },
      {
        name: 'Virtual machine jobs',
        value: 'Planned: Hyper-V on Windows, KVM on Linux, Apple silicon on macOS',
      },
      {
        name: 'Network',
        value:
          'Port 8460 for the console (HTTPS), port 8461 for machines (gRPC over TLS). Both can change',
      },
      {
        name: 'GitHub',
        value: 'An account or organisation where you can register a GitHub App',
      },
    ],
    permissionsTitle: 'The GitHub App asks for exactly these',
    permissions: [
      {
        scope: 'Administration',
        access: 'Read and write',
        why: 'Create and remove runners on a repository',
      },
      { scope: 'Actions', access: 'Read', why: 'See queued and running jobs' },
      {
        scope: 'Variables',
        access: 'Read and write',
        why: 'Set CRSP_RUNS_ON_* on repositories you turn on',
      },
      { scope: 'Contents', access: 'Read', why: 'Read workflow files for the checks' },
      { scope: 'Metadata', access: 'Read', why: 'List repositories' },
      {
        scope: 'Self-hosted runners (organisation)',
        access: 'Read and write',
        why: 'Create and remove runners in an organisation',
      },
    ],
  },

  security: {
    title: 'Security, in plain words',
    line: 'Your code, your machines, your GitHub App.',
    points: [
      {
        title: 'Nothing phones home',
        body: 'No account, no telemetry, no analytics. The console is served by your Controller on your network.',
      },
      {
        title: 'Machines prove who they talk to',
        body: 'A machine joins with a one-time code and checks the Controller certificate fingerprint. The link is gRPC over TLS.',
      },
      {
        title: 'Jobs are isolated',
        body: 'A job can run in a clean container, and its runner is removed after it. A virtual machine per job is planned.',
      },
      {
        title: 'Check what you install',
        body: 'Every release has SHA-256 sums, a build attestation and two SBOMs. The install scripts check them for you.',
      },
    ],
    link: { label: 'Read the security page', href: `${SITE}/security` },
  },

  // docs/guides/install.md
  download: {
    title: 'Download the Controller',
    line: 'One download. Machines join from the console, so there is no agent to fetch by hand.',
    version: VERSION,
    systems: [
      { os: 'windows', label: 'Windows', formats: '.msi', arch: 'x64, arm64' },
      { os: 'macos', label: 'macOS', formats: '.pkg', arch: 'arm64, x64' },
      { os: 'linux', label: 'Linux', formats: '.deb or .rpm', arch: 'x64, arm64' },
    ],
    verifyTitle: 'Check the file',
    verify: [
      {
        os: 'linux',
        label: 'Linux',
        prompt: '$',
        lines: ['sha256sum --check --ignore-missing SHA256SUMS'],
      },
      {
        os: 'macos',
        label: 'macOS',
        prompt: '$',
        lines: ['shasum -a 256 --check --ignore-missing SHA256SUMS'],
      },
      {
        os: 'windows',
        label: 'Windows',
        prompt: 'PS>',
        lines: [`Get-FileHash -Algorithm SHA256 .\\Crsp-${VERSION}-win-x64.msi`],
      },
    ],
    unsigned:
      'Not signed yet: your system may warn. Check the SHA-256 or the attestation instead.',
    link: { label: 'All downloads and checksums', href: `${SITE}/download` },
  },

  themes: {
    title: 'Your terminal, your colours',
    line: 'This site wears the console’s themes. Try one.',
    switcherLabel: 'Theme',
    modeLabel: 'Mode',
    modes: [
      { id: 'dark', label: 'Dark' },
      { id: 'light', label: 'Light' },
    ],
    note: 'Six colour themes and six terminal palettes, each in dark and light. The console keeps your choice.',
  },

  faq: {
    title: 'Questions',
    items: [
      {
        q: 'Is it really free?',
        a: 'Yes. There is no fee and there are no minutes to buy. You pay for the power and hardware of your own machines.',
      },
      {
        q: 'Do my workflows change?',
        a: 'One line per job: runs-on reads a variable that the pool sets. Actions, caches, secrets and matrix builds work as before.',
      },
      {
        q: 'What happens when my machines are off?',
        a: 'You choose. Jobs can wait for a machine, or fall back to GitHub-hosted runners up to a cap in minutes that you set.',
      },
      {
        q: 'Can I still use my computer while it runs jobs?',
        a: 'Yes. The load budget keeps each machine at or below 85% memory and 60% CPU by default, and the tray icon pauses it when you need everything.',
      },
      {
        q: 'Does my code leave my network?',
        a: 'Not for jobs on your machines. A job you send to a hosted runner or, later, to your own AWS account runs there. The console shows where each job ran.',
      },
      {
        q: 'How is it different from registering a self-hosted runner myself?',
        a: 'A hand-made runner serves one repository or one organisation on one machine. The pool shares every machine with every repository you turn on, and handles runners, isolation, caches, images, updates and health for you.',
      },
      {
        q: 'Which systems can run jobs?',
        a: 'Windows, macOS and Linux, on x64 and arm64. Container jobs need Linux, or Windows with WSL2. A virtual machine per job is planned.',
      },
    ],
  },

  docs: {
    title: 'Docs',
    line: 'Written for the person doing the install.',
    groups: [
      {
        title: 'Start',
        links: [
          {
            label: 'Quickstart',
            href: `${SITE}/docs/start/quickstart`,
            line: 'From zero to the first green job',
          },
          {
            label: 'Install and check a download',
            href: `${SITE}/docs/guides/install`,
            line: 'Installers, checksums, attestations',
          },
          {
            label: 'Product in one page',
            href: `${SITE}/docs/overview/product`,
            line: 'What it is and how the parts fit',
          },
        ],
      },
      {
        title: 'Features',
        links: [
          {
            label: 'Machines',
            href: `${SITE}/docs/features/machines`,
            line: 'Joining, slots, leaving the pool',
          },
          {
            label: 'Runners and isolation',
            href: `${SITE}/docs/features/runners`,
            line: 'Clean runners per job',
          },
          {
            label: 'Scheduling and load budget',
            href: `${SITE}/docs/features/scheduling`,
            line: 'Queues, slots, limits',
          },
          {
            label: 'CI run insights',
            href: `${SITE}/docs/features/ci-run-insights`,
            line: 'Where run time goes',
          },
        ],
      },
      {
        title: 'Reference',
        links: [
          {
            label: 'Why it is built this way',
            href: `${SITE}/docs/reference/decisions`,
            line: 'The choices behind the pool',
          },
          {
            label: 'Questions and fixes',
            href: `${SITE}/docs/reference/faq`,
            line: 'Answers and troubleshooting',
          },
          { label: 'Source on GitHub', href: REPO, line: 'Code, releases and issues' },
        ],
      },
    ],
  },

  closing: {
    headline: 'Put your idle machines to work.',
    line: 'Ten minutes to the first green run on your own hardware.',
    primary: { label: 'Install in 3 steps', href: '#install' },
    secondary: { label: 'Read the docs', href: `${SITE}/docs` },
  },

  footer: {
    line: 'CI Runners Shared Pool. Self-hosted runners for GitHub Actions.',
    links: [
      { label: 'Docs', href: `${SITE}/docs` },
      { label: 'Download', href: `${SITE}/download` },
      { label: 'GitHub', href: REPO },
    ],
    legal:
      'GitHub and GitHub Actions are trademarks of GitHub, Inc. This project is not affiliated with GitHub.',
  },

  ui: {
    orCommand: 'Or with a command:',
    mainMenu: 'Main menu',
    wayLabel: 'How you want to do it',
    wayApp: 'Installer and web app',
    wayTerminal: 'Terminal commands',
    wayAppHint: 'Click through it. No terminal to learn.',
    wayTerminalHint: 'Type it or script it.',
    stepsLabel: 'Steps',
    theCommand: 'The command it gives:',
    yourSystem: 'Your system',
    getInstaller: 'Get the installer',
    copy: 'Copy',
    copied: 'Copied',
    planned: 'Planned',
    available: 'Available',
    example: 'Example',
    menu: 'Menu',
    close: 'Close',
    search: 'Search',
    searchHint: 'Press Ctrl K',
    palettePlaceholder: 'Type a command or a section',
    paletteEmpty: 'Nothing matches',
    jumpTo: 'Jump to',
    step: 'Step',
    of: 'of',
    next: 'Next',
    back: 'Back',
    expand: 'Expand',
    collapse: 'Collapse',
    play: 'Play',
    pause: 'Pause',
    replay: 'Replay',
    before: 'Before',
    after: 'After',
    diffView: 'Diff',
    showAll: 'Show all',
    showLess: 'Show less',
    showAllSteps: 'Show all steps',
    perMonth: 'a month',
    perMinute: 'a minute',
    readMore: 'Read more',
    seeAlso: 'See also',
    name: 'Name',
    synopsis: 'Synopsis',
    description: 'Description',
    options: 'Options',
    examples: 'Examples',
    files: 'Files',
    bugs: 'Limits',
    exitStatus: 'Exit status',
    statusOk: 'All checks passed',
    contents: 'Contents',
    note: 'Note',
    results: 'results',
    keys: [
      { key: 'Ctrl K', does: 'Open the command palette' },
      { key: 'T', does: 'Next theme' },
      { key: 'M', does: 'Dark or light' },
      { key: '/', does: 'Search' },
    ],
  },
};
