// Download, Security, the docs index and the non-feature doc pages. Owned by the content builder (CRSP429 round 2).
// Facts come from docs/guides/install.md, docs/guides/settings.md, docs/overview/product.md, SECURITY.md, the operations,
// github-integration, machines and runners specs, and docs/studies/runs-on-vs-crsp/study.md section 6 (cost example only).
// Open questions and conflicts are in docs/work/CRSP429/content-review.md.
import { VERSION, type Command, type DiffLine } from '../content.ts';
import type { DocPage, SitePages } from './types.ts';

const REPO = 'https://github.com/luis-mc/ci-runners-shared-pool';
const SCRIPT_SH = `curl -fsSL ${REPO}/releases/latest/download/install.sh | sh`;
const SCRIPT_PS = `powershell -NoProfile -Command "irm ${REPO}/releases/latest/download/install.ps1 | iex"`;

// Shared commands and files, so every page shows the same words.

const installScript: Command[] = [
  { os: 'linux', label: 'Linux', prompt: '$', lines: [SCRIPT_SH] },
  { os: 'macos', label: 'macOS', prompt: '$', lines: [SCRIPT_SH] },
  { os: 'windows', label: 'Windows', prompt: 'PS>', lines: [SCRIPT_PS] },
];

const joinCommand: Command[] = [
  {
    os: 'linux',
    label: 'Linux',
    prompt: '$',
    lines: [
      'sudo crsp agent install --controller pool.lan:8461 \\',
      '  --fingerprint sha256:9f2c…e1a7 --join-code 7K2M-Q9XD',
    ],
  },
  {
    os: 'macos',
    label: 'macOS',
    prompt: '$',
    lines: [
      'sudo crsp agent install --controller pool.lan:8461 \\',
      '  --fingerprint sha256:9f2c…e1a7 --join-code 7K2M-Q9XD',
    ],
  },
  {
    os: 'windows',
    label: 'Windows',
    prompt: 'PS>',
    lines: [
      'crsp.exe agent install --controller pool.lan:8461 `',
      '  --fingerprint sha256:9f2c…e1a7 --join-code 7K2M-Q9XD',
    ],
  },
];

const checksum: Command[] = [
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
    lines: [
      `Get-FileHash -Algorithm SHA256 .\\Crsp-${VERSION}-win-x64.msi`,
      `Select-String -Path SHA256SUMS -Pattern 'Crsp-${VERSION}-win-x64.msi'`,
    ],
  },
];

const attestation: Command[] = [
  {
    os: 'linux',
    label: 'Linux',
    prompt: '$',
    lines: [
      `gh attestation verify Crsp-${VERSION}-linux-x64.deb --repo luis-mc/ci-runners-shared-pool`,
    ],
  },
  {
    os: 'macos',
    label: 'macOS',
    prompt: '$',
    lines: [
      `gh attestation verify Crsp-${VERSION}-macos-arm64.pkg --repo luis-mc/ci-runners-shared-pool`,
    ],
  },
  {
    os: 'windows',
    label: 'Windows',
    prompt: 'PS>',
    lines: [
      `gh attestation verify Crsp-${VERSION}-win-x64.msi --repo luis-mc/ci-runners-shared-pool`,
    ],
  },
];

const sbom: Command[] = [
  {
    os: 'linux',
    label: 'Linux',
    prompt: '$',
    lines: [
      "jq -r '.packages[].name' crsp-sbom-go.spdx.json | sort",
      'grype sbom:crsp-sbom-go.spdx.json',
    ],
  },
  {
    os: 'macos',
    label: 'macOS',
    prompt: '$',
    lines: [
      "jq -r '.packages[].name' crsp-sbom-go.spdx.json | sort",
      'grype sbom:crsp-sbom-go.spdx.json',
    ],
  },
];

const workflowDiff: DiffLine[] = [
  { kind: 'same', text: 'name: ci' },
  { kind: 'same', text: 'on: [push, pull_request]' },
  { kind: 'same', text: 'jobs:' },
  { kind: 'same', text: '  test:' },
  { kind: 'remove', text: '    runs-on: ubuntu-latest' },
  { kind: 'add', text: '    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}' },
  { kind: 'same', text: '    steps:' },
  { kind: 'same', text: '      - uses: actions/checkout@v5' },
  { kind: 'same', text: '      - run: make test' },
];

const permissionsTable = {
  kind: 'table' as const,
  caption: 'The permissions your GitHub App asks for. It asks for no others.',
  head: ['Level', 'Permission', 'Access', 'Why the pool needs it'],
  rows: [
    [
      'Repository',
      'Administration',
      'Read and write',
      'Register and remove runners, get their one-time tokens, set the fork approval setting',
    ],
    ['Repository', 'Actions', 'Read', 'See queued and running jobs'],
    [
      'Repository',
      'Variables',
      'Read and write',
      'Write the `CRSP_RUNS_ON_*` variables on repositories you turn on',
    ],
    [
      'Repository',
      'Contents',
      'Read',
      'Read `.github/workflows/` to check each `runs-on` line',
    ],
    ['Repository', 'Metadata', 'Read', 'Required by GitHub for every App'],
    [
      'Organisation',
      'Self-hosted runners',
      'Read and write',
      'Organisation runners and the runner group of the pool',
    ],
  ],
};

const unsignedNote = {
  kind: 'note' as const,
  tone: 'warning' as const,
  title: 'The installers are not signed yet',
  text: 'There is no code-signing certificate yet. Windows SmartScreen may stop the `.msi` and say the publisher is unknown. macOS Gatekeeper may refuse to open the `.pkg` because it cannot check the developer. Check the SHA-256 and the build attestation first, and open the file only when both pass.',
};

// The doc pages.

const quickstart: DocPage = {
  path: '/docs/start/quickstart',
  group: 'start',
  title: 'Quickstart',
  lead: 'Set up one pool of machines that all your repositories share, and run your first job on it. About ten minutes for the first machine.',
  status: 'available',
  sections: [
    {
      id: 'before',
      title: 'What you need',
      blocks: [
        {
          kind: 'list',
          items: [
            'One computer that stays on, for the Controller: Windows, macOS or Linux, x64 or arm64. It also runs jobs.',
            'Administrator rights on that computer, for one install step.',
            'A GitHub account or organisation where you can register a GitHub App.',
            'A private repository with a workflow, where you have the admin role on GitHub.',
          ],
        },
        {
          kind: 'p',
          text: 'The full list, with ports and isolation needs, is in [Requirements](/docs/guides/requirements).',
        },
      ],
    },
    {
      id: 'controller',
      title: 'Install the Controller',
      blocks: [
        {
          kind: 'p',
          text: 'The Controller runs the pool and serves the console. Run one command on the computer that stays on.',
        },
        { kind: 'commands', commands: installScript },
        {
          kind: 'p',
          text: 'The script downloads the file for your system, checks its SHA-256 and its build attestation, and installs the Controller as a service. If the GitHub CLI (`gh`) is not installed, the script says that only the checksum was checked and prints the command to check the attestation yourself.',
        },
        {
          kind: 'p',
          text: 'Prefer an installer? Get the `.msi`, `.pkg`, `.deb` or `.rpm` from the [download page](/download) and follow the [install guide](/docs/guides/install).',
        },
      ],
    },
    {
      id: 'github',
      title: 'Open the console and connect GitHub',
      blocks: [
        {
          kind: 'p',
          text: 'On its first start the Controller prints a one-time link to the setup wizard. The tray icon opens the same link. On the Controller itself the console is at `http://127.0.0.1:8460`; from another computer it is `https://pool.lan:8460`.',
        },
        {
          kind: 'steps',
          items: [
            {
              title: 'Setup code',
              text: 'Enter the one-time code from the terminal or the tray.',
            },
            {
              title: 'Console address',
              text: 'Pick the addresses people will use to reach the console. They become the sign-in addresses of your GitHub App.',
            },
            {
              title: 'Account',
              text: 'Choose your personal account or an organisation to own the App.',
            },
            {
              title: 'Review',
              text: 'The wizard shows the App name, the account, the addresses and the six permissions. Nothing has changed yet.',
            },
            {
              title: 'Create the App',
              text: 'Your browser goes to GitHub, you confirm, and it comes back. The Controller keeps the App keys in your system secret store.',
            },
            {
              title: 'Install the App and sign in',
              text: 'Install the App on your account or organisation from the link the wizard shows, then sign in with GitHub. The first person to sign in becomes the owner.',
            },
          ],
        },
      ],
    },
    {
      id: 'machine',
      title: 'Add a machine',
      blocks: [
        {
          kind: 'p',
          text: 'The Controller computer is already your first machine: it joins the pool by itself. To add another computer, press Add machine in the console and run the command it shows on that computer.',
        },
        { kind: 'commands', commands: joinCommand },
        {
          kind: 'p',
          text: 'The code works once and expires after 15 minutes. The machine checks the Controller certificate against the fingerprint and refuses to join if they differ. When `crsp` is not on the machine yet, the command the console shows downloads it from your Controller first and checks its SHA-256.',
        },
      ],
    },
    {
      id: 'repository',
      title: 'Turn on a repository',
      blocks: [
        {
          kind: 'p',
          text: 'Open Repositories in the console and turn the pool on for one repository. The switch needs the admin role on that repository in GitHub; without it, the console says why.',
        },
        {
          kind: 'p',
          text: 'The pool registers runners for the repository and writes a variable per system, for example `CRSP_RUNS_ON_LINUX`. A variable exists only while the repository has a runner for that system.',
        },
        {
          kind: 'note',
          tone: 'note',
          title: 'Private repositories first',
          text: 'The pool offers private repositories by default. Public repositories run free on GitHub-hosted runners, and they need the setting Public repositories turned on.',
        },
      ],
    },
    {
      id: 'workflow',
      title: 'Let the pool open the pull request',
      blocks: [
        {
          kind: 'p',
          text: 'Ask for the pull request in the console, or run `crsp repos runs-on-pr --repo OWNER/NAME` (add `--preview` to see the diff only). The pool reads your workflows and opens one pull request that makes `runs-on` read the variable. You review and merge it; the pool never merges. Nothing else in the workflow changes.',
        },
        { kind: 'file', name: '.github/workflows/ci.yml', lines: workflowDiff },
        {
          kind: 'p',
          text: 'Windows and macOS jobs read `CRSP_RUNS_ON_WINDOWS` and `CRSP_RUNS_ON_MACOS`. More patterns are in [Use the pool from a workflow](/docs/guides/workflows).',
        },
      ],
    },
    {
      id: 'watch',
      title: 'Push and watch',
      blocks: [
        {
          kind: 'p',
          text: 'Push a commit. The job shows in the console under Jobs, with the machine that took it, how long it waited and how long it ran. On GitHub, the run names the runner the pool made.',
        },
        {
          kind: 'p',
          text: 'The first job on a new machine can take longer when the machine has to prepare a job image. The pool keeps the image, and later jobs start from it.',
        },
      ],
    },
    {
      id: 'stuck',
      title: 'When the job does not start',
      blocks: [
        {
          kind: 'list',
          items: [
            'The job waits for a runner: check that the repository is on in the console and that a machine for that system is online.',
            'The variable is missing: the repository has no runner for that system yet. Add a machine that runs it.',
            'The machine did not join: the code may have expired. Press Add machine again for a new one.',
            'The console warns about the certificate: download the Controller CA from the console and trust it on that computer.',
          ],
        },
        {
          kind: 'p',
          text: 'Then run the [doctor](/docs/features/doctor): in the console under Doctor, or `crsp doctor` on the Controller. It checks every machine, runner, the GitHub App, the variables and the workflow labels, and gives the fix for each problem. It only reads.',
        },
      ],
    },
  ],
  next: [
    { label: 'Requirements', href: '/docs/guides/requirements' },
    { label: 'Install the Controller', href: '/docs/guides/install' },
    { label: 'Use the pool from a workflow', href: '/docs/guides/workflows' },
  ],
};

const product: DocPage = {
  path: '/docs/overview/product',
  group: 'start',
  title: 'The product in one page',
  lead: 'What the pool is, how its parts fit, where jobs run and what it costs.',
  status: 'available',
  sections: [
    {
      id: 'what',
      title: 'What it is',
      blocks: [
        {
          kind: 'p',
          text: 'CI Runners Shared Pool turns the computers you own into one pool of GitHub Actions runners that every repository you turn on shares. A machine joins the pool once, not a repository, and you never register a runner by hand.',
        },
        {
          kind: 'list',
          items: [
            'One pool for all your repositories, on Windows, macOS and Linux machines together.',
            'The pool creates and removes the runners for you: a clean container per job where the machine supports it, VMs planned.',
            'One queue and a load budget per machine, so a desktop stays usable while it runs jobs.',
            'Caches and job images kept on your network and shared by every repository and machine.',
            'A console that shows every machine, runner and job, and a doctor that says how to fix what is wrong.',
            'A fallback to GitHub-hosted runners when your machines are off or full, with a cap you set.',
          ],
        },
        {
          kind: 'p',
          text: 'Because the machines are yours, jobs on them cost $0 a minute. There is no account and no hosted service. You install it, and it runs on your network.',
        },
      ],
    },
    {
      id: 'parts',
      title: 'The parts',
      blocks: [
        {
          kind: 'p',
          text: 'All five parts are one program, `crsp`. You install it once on the Controller; each machine gets it when it joins.',
        },
        {
          kind: 'table',
          caption: 'The five parts and where each one runs.',
          head: ['Part', 'Runs on', 'What it does'],
          rows: [
            [
              'Controller',
              'One computer that stays on',
              'Holds the settings, talks to GitHub, decides which job runs where, and serves the console',
            ],
            [
              'Agent',
              'Every machine in the pool',
              'Reports what the machine can do and how loaded it is, and starts and stops runners there',
            ],
            [
              'Console',
              'Your browser, served by the Controller',
              'Add machines, turn repositories on, watch jobs, read the doctor',
            ],
            [
              'Tray',
              'Each desktop machine',
              'Shows what the pool does there, opens the console, pauses the machine, installs updates',
            ],
            [
              'CLI',
              'Any machine with `crsp`',
              'The same powers as the console, for scripts and headless machines',
            ],
          ],
        },
      ],
    },
    {
      id: 'fit',
      title: 'How they fit',
      blocks: [
        {
          kind: 'steps',
          items: [
            {
              title: 'GitHub queues a job',
              text: 'The Controller learns of it through your own GitHub App.',
            },
            {
              title: 'The Controller picks a machine',
              text: 'It matches the labels, then free slots inside the load budget, then the machine whose caches are warm for that repository.',
            },
            {
              title: 'The agent starts a runner',
              text: 'The runner gets a one-time token for that job only, in the isolation the machine supports.',
            },
            {
              title: 'The job runs and the runner goes',
              text: 'The slot is freed and the console shows the result, the wait and the run time.',
            },
          ],
        },
        {
          kind: 'p',
          text: 'Agents dial out to the Controller on port 8461 over TLS. No machine opens a port of its own.',
        },
      ],
    },
    {
      id: 'places',
      title: 'Where jobs run',
      blocks: [
        {
          kind: 'p',
          text: 'You choose. Jobs run on your own machines first. When none can take a job, the repository waits for one, or, if you turn it on, falls back to GitHub-hosted runners up to a monthly cap in minutes.',
        },
        {
          kind: 'note',
          tone: 'planned',
          title: 'Planned: your own AWS account',
          text: 'The pool will start machines in your own AWS account for the overflow and remove them when the queue is empty, inside a budget you set.',
        },
        {
          kind: 'p',
          text: 'The details are in [Where jobs run](/docs/guides/where-jobs-run).',
        },
      ],
    },
    {
      id: 'cost',
      title: 'What it costs',
      blocks: [
        {
          kind: 'p',
          text: 'The software is free. Jobs on your machines cost $0 a minute; you pay for the power and the hardware you already have.',
        },
        {
          kind: 'table',
          caption:
            'Example, not a measurement: 10,000 minutes a month of 4-vCPU Linux jobs in private repositories. GitHub price read on 25 Nov 2026.',
          head: ['Where the jobs run', 'A minute', 'A month'],
          rows: [
            ['GitHub-hosted runners, 4-vCPU Linux', '$0.012', '$120'],
            ['Your pool', '$0', '$0'],
          ],
        },
        {
          kind: 'list',
          items: [
            'Power and hardware are yours and are not in this example.',
            'It saves only while your machines are on and large enough for the job.',
            'Public repositories run free on hosted runners, so the pool saves nothing there.',
          ],
        },
      ],
    },
    {
      id: 'not',
      title: 'What it does not do',
      blocks: [
        {
          kind: 'list',
          items: [
            'It does not save on public repositories: hosted runners are already free there.',
            'It does not run jobs while your machines are off. You choose whether jobs wait or go to hosted runners.',
            'It is not a hosted service. You keep the Controller and the machines on and up to date; the doctor and the notifications help.',
            'It does not manage GitHub-hosted runners. It manages the self-hosted runners it makes.',
          ],
        },
      ],
    },
    {
      id: 'terms',
      title: 'A few terms',
      blocks: [
        {
          kind: 'facts',
          rows: [
            { name: 'Pool', value: 'All the machines that joined your Controller.' },
            { name: 'Machine', value: 'A computer in the pool. It runs the agent.' },
            {
              name: 'Runner',
              value:
                'A GitHub self-hosted runner that the pool makes on a machine and removes again.',
            },
            {
              name: 'Slot',
              value: 'Room for one job on a machine. Each machine has a fixed number.',
            },
            {
              name: 'Load budget',
              value:
                'The share of memory and CPU the pool may fill on a machine. 85% memory and 60% CPU by default.',
            },
            {
              name: 'Join code',
              value:
                'A one-time code in the command that adds a machine. It expires after 15 minutes.',
            },
            {
              name: 'Drain',
              value:
                'A machine takes no new jobs and waits for running ones to end. The pool never cuts a running job.',
            },
            {
              name: 'Hosted fallback',
              value:
                'A repository setting: when no machine can take its jobs, they go to GitHub-hosted runners, up to a cap.',
            },
          ],
        },
      ],
    },
  ],
  next: [
    { label: 'Quickstart', href: '/docs/start/quickstart' },
    { label: 'Why it is built this way', href: '/docs/reference/decisions' },
  ],
};

const install: DocPage = {
  path: '/docs/guides/install',
  group: 'guides',
  title: 'Install the Controller',
  lead: 'Install the Controller on one computer as a service, check what you downloaded, and open the console.',
  status: 'available',
  sections: [
    {
      id: 'script',
      title: 'Install with one command',
      blocks: [
        {
          kind: 'p',
          text: 'This is the quickest way. Run it on the computer that will be the Controller.',
        },
        { kind: 'commands', commands: installScript },
        {
          kind: 'list',
          items: [
            'It downloads the archive for your system and CPU from the latest release.',
            'It checks the SHA-256 against `SHA256SUMS`, then the build attestation with the GitHub CLI.',
            'If a check fails, it stops and installs nothing.',
            'If `gh` is not installed, it says that only the checksum was checked, prints the attestation command, and goes on.',
            'It then runs `crsp install`, which lists the step that needs administrator rights before you say yes. The script does nothing else.',
          ],
        },
      ],
    },
    {
      id: 'installer',
      title: 'Install from a file',
      blocks: [
        {
          kind: 'p',
          text: 'Download the file for your system from the [download page](/download), [check it](#verify), then install it.',
        },
        {
          kind: 'commands',
          commands: [
            {
              os: 'windows',
              label: 'Windows (.msi)',
              prompt: 'PS>',
              lines: [`msiexec /i .\\Crsp-${VERSION}-win-x64.msi`],
            },
            {
              os: 'macos',
              label: 'macOS (.pkg)',
              prompt: '$',
              lines: [`sudo installer -pkg Crsp-${VERSION}-macos-arm64.pkg -target /`],
            },
            {
              os: 'linux',
              label: 'Debian, Ubuntu (.deb)',
              prompt: '$',
              lines: [`sudo apt-get install ./Crsp-${VERSION}-linux-x64.deb`],
            },
            {
              os: 'linux',
              label: 'Fedora, RHEL (.rpm)',
              prompt: '$',
              lines: [`sudo rpm -U Crsp-${VERSION}-linux-x64.rpm`],
            },
          ],
        },
        { kind: 'p', text: 'On Windows you can also double-click the `.msi`.' },
        unsignedNote,
      ],
    },
    {
      id: 'service',
      title: 'What gets installed',
      blocks: [
        {
          kind: 'p',
          text: 'The Controller runs as a service that starts at boot and restarts after a crash. On a desktop, the tray starts at sign-in.',
        },
        {
          kind: 'table',
          caption: 'Where the Controller installs, per system.',
          head: ['', 'Windows', 'macOS', 'Linux'],
          rows: [
            [
              'Program',
              '`%ProgramFiles%\\crsp\\crsp.exe`',
              '`/usr/local/bin/crsp`',
              '`/usr/bin/crsp`',
            ],
            [
              'Service',
              'Windows service `crsp`, as LocalSystem',
              'LaunchDaemon `crsp`, as root',
              'systemd unit `crsp`, as root',
            ],
            [
              'Data',
              '`%ProgramData%\\crsp`',
              '`/Library/Application Support/crsp`',
              '`/var/lib/crsp`',
            ],
            [
              'Config file',
              '`%ProgramData%\\crsp\\config.toml`',
              '`/Library/Application Support/crsp/config.toml`',
              '`/etc/crsp/config.toml`',
            ],
            [
              'Tray',
              'Starts at every sign-in; Start menu entry "CI Runners Shared Pool"',
              'LaunchAgent',
              'XDG autostart; none on a headless machine',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'The service runs with full rights because it manages the runner services and their accounts and installs its own updates. Each runner runs under its own account with fewer rights.',
        },
      ],
    },
    {
      id: 'ports',
      title: 'Ports',
      blocks: [
        {
          kind: 'facts',
          rows: [
            {
              name: '8460',
              value:
                'The console and its API. Plain HTTP on `127.0.0.1` and `::1` only, HTTPS on every other address.',
            },
            {
              name: '8461',
              value:
                'The machine link: gRPC over TLS. Machines connect to it; they open no port themselves.',
            },
          ],
        },
        {
          kind: 'p',
          text: 'Both can be changed in the config file. The Windows installer adds an inbound firewall rule for both ports on the Private network profile only, never Public.',
        },
      ],
    },
    {
      id: 'first-start',
      title: 'First start',
      blocks: [
        {
          kind: 'steps',
          items: [
            {
              title: 'The Controller makes its certificate',
              text: 'It creates its own small certificate authority and a server certificate for the console and the machine link.',
            },
            {
              title: 'It prints a one-time link',
              text: 'The link opens the setup wizard. The tray opens the same link. On a headless machine, `crsp open` prints a sign-in link.',
            },
            {
              title: 'You connect GitHub',
              text: 'The wizard registers your own GitHub App. See the [quickstart](/docs/start/quickstart#github).',
            },
          ],
        },
        {
          kind: 'p',
          text: 'Other computers reach the console over HTTPS with that certificate. Download the CA from the console once on each computer and trust it, and the browser stops warning.',
        },
      ],
    },
    {
      id: 'verify',
      title: 'Check a download',
      blocks: [
        {
          kind: 'p',
          text: 'Put the file and `SHA256SUMS` from the same release in one folder.',
        },
        {
          kind: 'steps',
          items: [
            {
              title: 'Check the checksum',
              text: 'Every line you check must say `OK`. On Windows, compare the hash with the line for that file. If one does not match, do not install the file.',
              commands: checksum,
            },
            {
              title: 'Check the attestation',
              text: 'It needs the GitHub CLI. It prints `Verification succeeded` with the release workflow and the commit the file was built from. Do the same for `SHA256SUMS` and each SBOM. A file with no valid attestation: do not install it.',
              commands: attestation,
            },
            {
              title: 'Read the SBOM, if you want',
              text: 'Two SBOMs (SPDX 2.3 JSON) list the Go modules in the program and the npm packages of the console. Feed them to a scanner.',
              commands: sbom,
            },
          ],
        },
      ],
    },
  ],
  next: [
    { label: 'Update and uninstall', href: '/docs/guides/update-and-uninstall' },
    { label: 'Use the pool from a workflow', href: '/docs/guides/workflows' },
    { label: 'Settings to look at first', href: '/docs/guides/settings' },
  ],
};

const requirements: DocPage = {
  path: '/docs/guides/requirements',
  group: 'guides',
  title: 'Requirements',
  lead: 'The systems, network and GitHub access the pool needs, and what each kind of job isolation asks of a machine.',
  status: 'partly',
  sections: [
    {
      id: 'systems',
      title: 'Systems',
      blocks: [
        {
          kind: 'table',
          caption: 'What runs where.',
          head: ['', 'Windows', 'macOS', 'Linux'],
          rows: [
            ['Controller', 'Yes', 'Yes', 'Yes'],
            ['Pool machine', 'Yes', 'Yes', 'Yes'],
            ['CPU', 'x64, arm64', 'arm64 (Apple silicon), x64', 'x64, arm64'],
            ['Installer', '`.msi`', '`.pkg`', '`.deb`, `.rpm`'],
          ],
        },
        {
          kind: 'list',
          items: [
            'Controller: one computer that stays on. It also runs jobs as a pool machine.',
            'Pool machines: any computer on the same network as the Controller. The pool needs at least 2 CPUs and 4 GiB of memory on it.',
            'Linux service: systemd. Without it the files are installed and the service starts at the next boot.',
          ],
        },
      ],
    },
    {
      id: 'isolation',
      title: 'Job isolation',
      blocks: [
        {
          kind: 'p',
          text: 'Each machine runs jobs in the best isolation it supports. The agent detects what works, and you choose what each machine may use.',
        },
        {
          kind: 'table',
          caption: 'Isolation per system, and what the machine needs.',
          head: ['Isolation', 'System', 'The machine needs', 'Status'],
          rows: [
            [
              'Persistent runner',
              'Windows, macOS, Linux',
              'Nothing extra. Each runner has its own non-admin account',
              'Available',
            ],
            [
              'Container per job',
              'Linux, and Windows through WSL2',
              'Podman (rootless) or Docker',
              'Available',
            ],
            [
              'VM per job',
              'Windows',
              'Windows 10 or 11 Pro, Enterprise or Education, or Windows Server, with Hyper-V',
              'Planned',
            ],
            ['VM per job', 'Linux', 'KVM (`/dev/kvm`)', 'Planned'],
            [
              'VM per job',
              'macOS',
              'Apple silicon, macOS 13 or newer; at most two macOS VMs per Mac',
              'Planned',
            ],
            ['MicroVM per job', 'Linux', 'KVM (`/dev/kvm`)', 'Planned'],
          ],
        },
        {
          kind: 'note',
          tone: 'planned',
          title: 'Planned: a fresh VM for every job',
          text: 'A new virtual machine per job, with the hypervisor each system ships, is designed and not built yet. Today jobs run in containers or on persistent runners.',
        },
      ],
    },
    {
      id: 'network',
      title: 'Network and firewall',
      blocks: [
        {
          kind: 'table',
          caption: 'The connections the pool makes.',
          head: ['From', 'To', 'Port', 'For'],
          rows: [
            ['Browsers', 'Controller', '8460 (HTTPS)', 'The console'],
            ['Pool machines', 'Controller', '8461 (gRPC over TLS)', 'The machine link'],
            [
              'Controller',
              'GitHub',
              '443',
              'The App, runners, variables, queued jobs and releases',
            ],
            ['Pool machines', 'GitHub', '443', 'The runner itself, and agent updates'],
          ],
        },
        {
          kind: 'p',
          text: 'Only the Controller takes incoming connections. Open 8460 and 8461 to your local network on it. Pool machines need no incoming port. Both port numbers can be changed in the config file.',
        },
      ],
    },
    {
      id: 'github',
      title: 'GitHub',
      blocks: [
        {
          kind: 'list',
          items: [
            'An account or organisation where you can register a GitHub App. The setup wizard does it for you.',
            'The admin role on each repository you turn on.',
            'For organisation runners: an owner of the organisation.',
            'No personal access token. The pool never asks for one.',
          ],
        },
        permissionsTable,
      ],
    },
  ],
  next: [
    { label: 'Install the Controller', href: '/docs/guides/install' },
    { label: 'Quickstart', href: '/docs/start/quickstart' },
  ],
};

const workflows: DocPage = {
  path: '/docs/guides/workflows',
  group: 'guides',
  title: 'Use the pool from a workflow',
  lead: 'Each job chooses the pool with one line. Everything else in your workflow stays as it is.',
  status: 'available',
  sections: [
    {
      id: 'variables',
      title: 'The three variables',
      blocks: [
        {
          kind: 'p',
          text: 'When you turn a repository on, the pool writes one Actions variable per system on it. Each holds a JSON list of runner labels, such as `["self-hosted","linux","x64"]`. You never write labels by hand.',
        },
        {
          kind: 'table',
          caption: 'The variables the pool writes on a repository.',
          head: ['Variable', 'For', 'Set while'],
          rows: [
            [
              '`CRSP_RUNS_ON_LINUX`',
              'Linux jobs',
              'The repository is on and has a Linux runner',
            ],
            [
              '`CRSP_RUNS_ON_WINDOWS`',
              'Windows jobs',
              'The repository is on and has a Windows runner',
            ],
            [
              '`CRSP_RUNS_ON_MACOS`',
              'macOS jobs',
              'The repository is on and has a macOS runner',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'The pool checks the variables every 10 minutes. If someone changes one by hand, the pool puts it back and notes it in the audit log.',
        },
      ],
    },
    {
      id: 'one-line',
      title: 'The one-line change',
      blocks: [
        {
          kind: 'p',
          text: 'Make `runs-on` read the variable of the system the job needs.',
        },
        {
          kind: 'file',
          name: '.github/workflows/ci.yml',
          lines: [
            { kind: 'same', text: 'jobs:' },
            { kind: 'same', text: '  test:' },
            { kind: 'remove', text: '    runs-on: ubuntu-latest' },
            {
              kind: 'add',
              text: '    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}',
            },
            { kind: 'same', text: '    steps:' },
            { kind: 'same', text: '      - run: make test' },
            { kind: 'same', text: '  package-windows:' },
            { kind: 'remove', text: '    runs-on: windows-latest' },
            {
              kind: 'add',
              text: '    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_WINDOWS) }}',
            },
            { kind: 'same', text: '    steps:' },
            { kind: 'same', text: '      - run: ./build.ps1' },
          ],
        },
        {
          kind: 'p',
          text: 'Every hour the pool reads the workflow files of each repository you turned on. It reports a `runs-on` that names a label no runner has, with the file and the line.',
        },
      ],
    },
    {
      id: 'default',
      title: 'Keep a hosted default',
      blocks: [
        {
          kind: 'p',
          text: 'With the line above, a job does not start while the variable is not set. To let it run on a hosted runner instead, add a default after the variable.',
        },
        {
          kind: 'file',
          name: '.github/workflows/ci.yml',
          lines: [
            { kind: 'same', text: '  test:' },
            {
              kind: 'remove',
              text: '    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}',
            },
            {
              kind: 'add',
              text: '    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX || \'"ubuntu-latest"\') }}',
            },
          ],
        },
        {
          kind: 'p',
          text: 'A hosted runner bills its minutes on a private repository. Use this only where that is what you want.',
        },
      ],
    },
    {
      id: 'matrix',
      title: 'One job on every system',
      blocks: [
        {
          kind: 'p',
          text: 'A matrix can carry the variable of each system. Each row then runs on a machine of that system.',
        },
        {
          kind: 'file',
          name: '.github/workflows/ci.yml',
          lines: [
            { kind: 'same', text: 'jobs:' },
            { kind: 'same', text: '  test:' },
            { kind: 'add', text: '    strategy:' },
            { kind: 'add', text: '      matrix:' },
            { kind: 'add', text: '        include:' },
            { kind: 'add', text: '          - system: linux' },
            { kind: 'add', text: '            labels: ${{ vars.CRSP_RUNS_ON_LINUX }}' },
            { kind: 'add', text: '          - system: windows' },
            { kind: 'add', text: '            labels: ${{ vars.CRSP_RUNS_ON_WINDOWS }}' },
            { kind: 'add', text: '          - system: macos' },
            { kind: 'add', text: '            labels: ${{ vars.CRSP_RUNS_ON_MACOS }}' },
            { kind: 'add', text: '    runs-on: ${{ fromJSON(matrix.labels) }}' },
            { kind: 'same', text: '    steps:' },
            { kind: 'same', text: '      - run: make test' },
          ],
        },
      ],
    },
    {
      id: 'off',
      title: 'When you turn a repository off',
      blocks: [
        {
          kind: 'p',
          text: 'Before it turns a repository off, the console names the variables it will delete and the workflows that still read them, and asks for a yes.',
        },
        {
          kind: 'list',
          items: [
            'The pool registers no new runner for the repository.',
            'Runners that are running a job finish it first. The pool never cuts a job.',
            'The variables are deleted. A job that reads one without a default will not start; one with a [hosted default](#default) goes to a hosted runner.',
          ],
        },
      ],
    },
    {
      id: 'hosted',
      title: 'Send a job to hosted runners on purpose',
      blocks: [
        {
          kind: 'p',
          text: 'Leave that job as it is, for example `runs-on: ubuntu-latest`. The pool takes only jobs whose `runs-on` reads its variable.',
        },
        {
          kind: 'p',
          text: 'To move jobs to hosted runners only while your machines are off or full, use the hosted fallback of the repository instead. See [Where jobs run](/docs/guides/where-jobs-run).',
        },
      ],
    },
    {
      id: 'unchanged',
      title: 'What stays the same',
      blocks: [
        {
          kind: 'list',
          items: [
            'Actions, secrets and environments work as before. GitHub hands them to the runner as it does on any self-hosted runner.',
            'Your `actions/cache` steps stay as they are. On the pool they can be served from your own network: see [Caches](/docs/features/caches).',
            'Labels stay generic: system, CPU, `docker`, `kvm`, `gpu` and the pool name. The pool refuses project names as labels.',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          title: 'Public repositories and forks',
          text: 'Public repositories are off until you turn on the setting Public repositories. On a public repository, a job from a pull request of a fork fails at once, before any step runs, so fork code never runs on your machines by accident.',
        },
      ],
    },
  ],
  next: [
    { label: 'Where jobs run', href: '/docs/guides/where-jobs-run' },
    { label: 'Settings to look at first', href: '/docs/guides/settings' },
  ],
};

const whereJobsRun: DocPage = {
  path: '/docs/guides/where-jobs-run',
  group: 'guides',
  title: 'Where jobs run',
  lead: 'Every repository you turn on shares your machines first. Anything that can cost money is off until you turn it on, and has a cap you set.',
  status: 'partly',
  sections: [
    {
      id: 'order',
      title: 'The order of places',
      blocks: [
        {
          kind: 'table',
          caption: 'The places a job can run, in order.',
          head: ['Order', 'Place', 'Cost', 'Status'],
          rows: [
            ['1', 'Your machines', '$0 a minute', 'Available'],
            [
              '2',
              'GitHub-hosted runners, when you turn the fallback on',
              'GitHub price, up to your cap',
              'Available',
            ],
            ['3', 'Your own AWS account', 'AWS price, up to your budget', 'Planned'],
          ],
        },
        {
          kind: 'p',
          text: 'By default a job that no machine can take waits in GitHub’s queue for one of your machines. Waiting costs nothing.',
        },
      ],
    },
    {
      id: 'fallback',
      title: 'The hosted fallback',
      blocks: [
        {
          kind: 'p',
          text: 'Each repository has one choice: When no crsp machine can take these jobs, Wait for a crsp machine (the default) or Run on GitHub-hosted runners. Turning the second on asks first, because GitHub may bill those minutes.',
        },
        {
          kind: 'steps',
          items: [
            {
              title: 'The pool watches each system',
              text: 'Every 30 seconds it checks whether a machine of that system is up: online and taking jobs. A paused machine, or a laptop on battery, counts as down.',
            },
            {
              title: 'It waits a grace time',
              text: 'When no machine of a system has been up for 3 minutes, it switches the variable of that system to the hosted label, such as `ubuntu-latest`.',
            },
            {
              title: 'It switches back',
              text: 'As soon as a machine of that system is up again, the variable reads your machines again.',
            },
          ],
        },
        {
          kind: 'p',
          text: 'Only repositories that turned the fallback on are switched. Public repositories cannot turn it on: hosted runners are already free for them.',
        },
      ],
    },
    {
      id: 'caps',
      title: 'Caps and budgets',
      blocks: [
        {
          kind: 'facts',
          rows: [
            {
              name: 'Minutes per repository',
              value: 'A monthly cap for one repository. None by default.',
            },
            {
              name: 'Total minutes',
              value: 'A monthly cap across all repositories together.',
            },
            {
              name: 'Monthly budget',
              value:
                'Money in US dollars across all repositories, counted as minutes times the price of a minute.',
            },
            { name: 'Systems', value: 'The systems a target serves. Empty means all.' },
          ],
        },
        {
          kind: 'p',
          text: 'Minutes count per calendar month in UTC. When a cap is reached, the repository goes back to waiting for your machines. Hosted jobs that are running are not stopped.',
        },
        {
          kind: 'p',
          text: 'Set the order and the caps in the console under Settings, Repositories, Cloud overflow. Only the owner can change them.',
        },
      ],
    },
    {
      id: 'aws',
      title: 'Your own AWS account',
      blocks: [
        {
          kind: 'note',
          tone: 'planned',
          title: 'Planned',
          text: 'The pool will start EC2 machines in your own AWS account when the queue needs them and remove them when it is empty, inside a budget in dollars that you set. It has its own place in the overflow order.',
        },
        { kind: 'p', text: 'Read more in [AWS overflow](/docs/features/aws-overflow).' },
      ],
    },
    {
      id: 'console',
      title: 'What the console shows',
      blocks: [
        {
          kind: 'list',
          items: [
            'The Repositories list and each repository page say where its jobs go now and why.',
            'Where jobs go now lists each repository that is on the fallback or waiting for it.',
            'Minutes and money used this month shows each target with its use, its budget and its caps.',
            'The Overview shows one line while any repository runs on hosted runners, and the doctor warns about it.',
            'Every switch to hosted runners and back is in the audit log, with the system and the reason.',
          ],
        },
        {
          kind: 'table',
          caption: 'The reasons the console gives.',
          head: ['Jobs go to', 'Reason'],
          rows: [
            ['Your machines', 'A machine of that system is up'],
            ['Waiting', 'No machine is up, and the fallback is off'],
            ['Waiting', 'No machine is up, and the grace time has not passed'],
            ['Hosted runners', 'No machine is up, and the fallback is on'],
            ['Waiting', 'The monthly cap is reached'],
            ['Waiting', 'The repository is public'],
          ],
        },
      ],
    },
  ],
  next: [
    { label: 'Settings to look at first', href: '/docs/guides/settings' },
  ],
};

const settings: DocPage = {
  path: '/docs/guides/settings',
  group: 'guides',
  title: 'Settings to look at first',
  lead: 'The defaults a new pool starts with, and where to change them. Most live in the console under Settings.',
  status: 'available',
  sections: [
    {
      id: 'machines',
      title: 'Machines',
      blocks: [
        {
          kind: 'facts',
          rows: [
            {
              name: 'Load budget',
              value:
                'At or below 85% memory and 60% CPU of the whole machine. Set per machine.',
            },
            {
              name: 'Job slots',
              value:
                'Sized from the cores and memory of a new machine, inside the budget. You can change them.',
            },
            {
              name: 'Drain timeout',
              value:
                '60 minutes per machine. After it the pool keeps waiting and warns; it never stops the job.',
            },
            {
              name: 'Backends',
              value:
                'The isolation a machine may use. Detected does not mean allowed: you allow each one.',
            },
          ],
        },
      ],
    },
    {
      id: 'repositories',
      title: 'Repositories',
      blocks: [
        {
          kind: 'facts',
          rows: [
            { name: 'Parallel jobs', value: '2 at a time per repository.' },
            {
              name: 'Priority',
              value:
                'Normal. Higher priority goes first; within one priority, repositories take turns.',
            },
            {
              name: 'Fork pull requests',
              value: 'Off. Turning it on asks first, with a warning.',
            },
            {
              name: 'Public repositories',
              value: 'Off for the whole pool. Only the owner turns it on.',
            },
            {
              name: 'Hosted fallback',
              value: 'Wait for a crsp machine. No monthly cap until you set one.',
            },
          ],
        },
      ],
    },
    {
      id: 'controller',
      title: 'The Controller',
      blocks: [
        {
          kind: 'facts',
          rows: [
            {
              name: 'Console address',
              value:
                'Settings, Networking. Choose this PC’s network address, the address containers reach, or another one. The Controller restarts once, after running jobs finish.',
            },
            { name: 'Update channel', value: 'Stable releases.' },
            {
              name: 'Backups',
              value:
                'Every day at 03:00, kept for 14 days. Secrets are never in a backup.',
            },
            {
              name: 'Retention',
              value:
                'Job history 90 days. Logs 14 days and 512 MiB per machine. Audit log 400 days.',
            },
            {
              name: 'Users',
              value:
                'The first person to sign in is the owner. The owner adds others by GitHub login, as admin or viewer.',
            },
          ],
        },
      ],
    },
    {
      id: 'file',
      title: 'The config file',
      blocks: [
        {
          kind: 'p',
          text: 'The Controller and each agent read one file, `config.toml`, checked against one schema. An environment variable `CRSP_*` overrides the matching key. `crsp config check` prints every problem at once.',
        },
        {
          kind: 'list',
          items: [
            'Windows: `%ProgramData%\\crsp\\config.toml`',
            'macOS: `/Library/Application Support/crsp/config.toml`',
            'Linux: `/etc/crsp/config.toml`',
          ],
        },
        {
          kind: 'p',
          text: 'The service does not start with a file it refuses: unknown keys, wrong types, values out of range, placeholders such as `changeme`, or any secret. Secrets live only in your system secret store.',
        },
      ],
    },
    {
      id: 'addresses',
      title: 'Download addresses',
      blocks: [
        {
          kind: 'p',
          text: 'For a network with no direct internet access, point the pool at your own copies. Set these on the Controller and the agents; they are read once at start.',
        },
        {
          kind: 'table',
          caption: 'Optional environment variables for downloads.',
          head: ['Variable', 'Default', 'Use it to'],
          rows: [
            [
              '`CRSP_RUNNER_DOWNLOAD_URL`',
              'GitHub’s runner releases',
              'Fetch the Actions runner from a local copy',
            ],
            [
              '`CRSP_VM_IMAGE_MIRROR`',
              'None',
              'Fetch VM images from a mirror instead of the distribution hosts',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'Each value is an absolute `https` address, with no trailing slash, query or credentials. A bad value stops the start and the message names the variable. A mirror cannot swap an image: each image is checked against the checksum file first.',
        },
      ],
    },
    {
      id: 'as-code',
      title: 'Keep the setup in a file',
      blocks: [
        {
          kind: 'p',
          text: 'Settings, Data, Config as code exports the whole setup to one file, with no secrets and no history. Apply a changed file and the console lists every change first, asks a yes for each removal, then applies it. From a terminal: `crsp config export`, `crsp config plan`, `crsp config apply`.',
        },
      ],
    },
  ],
  next: [
    { label: 'Update and uninstall', href: '/docs/guides/update-and-uninstall' },
    { label: 'Why it is built this way', href: '/docs/reference/decisions' },
  ],
};

const updateUninstall: DocPage = {
  path: '/docs/guides/update-and-uninstall',
  group: 'guides',
  title: 'Update and uninstall',
  lead: 'Updates check what they download and wait for running jobs. Uninstall says what it removes and keeps your data unless you ask.',
  status: 'available',
  sections: [
    {
      id: 'update',
      title: 'How an update works',
      blocks: [
        {
          kind: 'steps',
          items: [
            {
              title: 'It looks',
              text: 'Every 6 hours the Controller asks GitHub Releases for a newer stable release.',
            },
            {
              title: 'It checks',
              text: 'The download must match `SHA256SUMS` and carry a valid build attestation from this repository’s release workflow. Any failure stops the update and the console says which check failed.',
            },
            {
              title: 'It waits for jobs',
              text: 'The machine takes no new jobs and waits for running ones to end. It never cuts a job.',
            },
            {
              title: 'It backs up and installs',
              text: 'The Controller backs up its database, keeps the old program, and puts the new one in place.',
            },
            {
              title: 'It rolls back if needed',
              text: 'If the new version is not healthy within 60 seconds, the old program and the backup come back.',
            },
            {
              title: 'The machines follow',
              text: 'Then each machine updates to the Controller’s version, one machine at a time.',
            },
          ],
        },
      ],
    },
    {
      id: 'when',
      title: 'Choose when it updates',
      blocks: [
        {
          kind: 'p',
          text: 'Settings, Updates shows the version that runs, the version on offer, when the Controller last looked, and what an update waits for. With automatic updates on, the regular check installs a new release by itself after the wait. With them off, nothing installs until you say yes in the console or the tray.',
        },
        {
          kind: 'commands',
          commands: [
            {
              os: 'linux',
              label: 'Linux',
              prompt: '$',
              lines: ['crsp update status', 'crsp update check', 'crsp update apply'],
            },
            {
              os: 'macos',
              label: 'macOS',
              prompt: '$',
              lines: ['crsp update status', 'crsp update check', 'crsp update apply'],
            },
            {
              os: 'windows',
              label: 'Windows',
              prompt: 'PS>',
              lines: ['crsp update status', 'crsp update check', 'crsp update apply'],
            },
          ],
        },
        {
          kind: 'p',
          text: 'A check you ask for only looks; it never installs. An update that is still waiting or downloading can be cancelled with `crsp update cancel`.',
        },
        {
          kind: 'p',
          text: 'You can also install a newer installer over the old one. It keeps your data. The Windows installer refuses an older version.',
        },
      ],
    },
    {
      id: 'backup',
      title: 'Back up first',
      blocks: [
        {
          kind: 'p',
          text: 'The Controller already writes a backup every day. To make one now, run `crsp backup`; `crsp backup list` shows them with their check result. `crsp restore <file>` puts one back after a yes. Secrets are not in a backup: after a restore on a new computer, the doctor lists the ones to add again.',
        },
      ],
    },
    {
      id: 'uninstall',
      title: 'Uninstall',
      blocks: [
        {
          kind: 'p',
          text: 'Run `crsp uninstall` on the computer. It lists what it removes and what it keeps, then asks for a yes. It unregisters the pool’s runners from GitHub, stops the service and removes the program.',
        },
        {
          kind: 'table',
          caption: 'Uninstall per system.',
          head: ['System', 'Keep your data', 'Delete your data too'],
          rows: [
            ['Any', '`crsp uninstall`', '`crsp uninstall --delete-data`'],
            [
              'Windows',
              'Settings, Apps, then CI Runners Shared Pool',
              'Tick "Also delete my data" in the uninstall dialog',
            ],
            ['Debian, Ubuntu', '`sudo apt remove crsp`', '`sudo apt purge crsp`'],
            [
              'Fedora, RHEL',
              '`sudo rpm -e crsp`',
              '`crsp uninstall --delete-data` before you remove the package',
            ],
            ['macOS', '`sudo crsp-uninstall`', '`sudo crsp-uninstall --delete-data`'],
          ],
        },
        {
          kind: 'p',
          text: 'Your data is the config file, the database, the audit log, the backups and the certificate authority. Delete my data also removes the logs, caches, runner images, containers and the `crsp` WSL distribution, and lists them first.',
        },
        {
          kind: 'p',
          text: 'Every removal is logged, in the data folder and in the system log. To take one machine out of the pool instead, remove it in the console: see [Machines](/docs/features/machines).',
        },
      ],
    },
  ],
  next: [
    { label: 'Settings to look at first', href: '/docs/guides/settings' },
    { label: 'Questions and fixes', href: '/docs/reference/faq' },
  ],
};

const decisions: DocPage = {
  path: '/docs/reference/decisions',
  group: 'reference',
  title: 'Why it is built this way',
  lead: 'The choices that shape what you install and run, each with its reason. The first one is the reason the product exists.',
  status: 'available',
  sections: [
    {
      id: 'shared-pool',
      title: 'One pool, shared by every repository',
      blocks: [
        {
          kind: 'p',
          text: 'GitHub runners are registered one at a time, for one repository or one organisation. The pool turns that around: machines join once, repositories are turned on, and the pool makes the runners each repository needs on the machines that fit. You never pick a repository for a runner; the pool places each job by labels, free slots and warm caches. One queue per machine serves every repository, with fair share and a priority per repository.',
        },
      ],
    },
    {
      id: 'one-program',
      title: 'One program for every part',
      blocks: [
        {
          kind: 'p',
          text: 'The Controller, the agent, the console, the tray and the CLI are one program, `crsp`, written in Go, with its database (SQLite) and the console inside it. Install is one download, it builds for Windows, macOS and Linux on x64 and arm64, and the agent stays small next to your own work.',
        },
      ],
    },
    {
      id: 'own-app',
      title: 'Your own GitHub App, never a personal token',
      blocks: [
        {
          kind: 'p',
          text: 'Each Controller registers its own GitHub App in the setup wizard. A shared App would need its private key inside a program anyone can download, and personal tokens are long-lived and broad. Your App asks for six permissions, and sign-in acts as you, so you see only what GitHub lets you see.',
        },
      ],
    },
    {
      id: 'one-time-runners',
      title: 'A runner for one job, with a one-time token',
      blocks: [
        {
          kind: 'p',
          text: 'Where a machine can start a fresh environment quickly, a runner is made for one job with a just-in-time token and removed after it. The token reaches the runner on standard input only, never a file or a command line. Persistent runners remain an option for machines that cannot.',
        },
      ],
    },
    {
      id: 'isolation',
      title: 'Isolation chosen per machine',
      blocks: [
        {
          kind: 'p',
          text: 'Machines differ, so each backend (container, VM, persistent runner) sits behind one interface, and each machine uses the best one it supports. No backend runs a privileged container or hands a job the Docker socket. The console says which isolation each runner has.',
        },
      ],
    },
    {
      id: 'dial-out',
      title: 'Machines dial out',
      blocks: [
        {
          kind: 'p',
          text: 'Each agent opens one TLS connection out to the Controller and keeps it. No machine opens a port, which is safer and simpler behind home and office firewalls. A machine proves its own key on every connection, and removing the machine revokes the key.',
        },
      ],
    },
    {
      id: 'never-cut',
      title: 'Never cut a running job',
      blocks: [
        {
          kind: 'p',
          text: 'Anything that restarts runners, such as an update or a new limit, waits for the machine to be idle and checks again right before the restart. A wait past the drain timeout only warns. A job that took an hour is worth more than an update now.',
        },
      ],
    },
    {
      id: 'budget',
      title: 'A load budget, so your desktop stays a desktop',
      blocks: [
        {
          kind: 'p',
          text: 'The pool runs on computers people also use. It keeps each machine at or below 85% memory and 60% CPU by default, measured over the whole machine, and the tray pauses it when you need everything.',
        },
      ],
    },
    {
      id: 'opt-in-cost',
      title: 'Anything that can cost money is opt-in',
      blocks: [
        {
          kind: 'p',
          text: 'The pool exists to save money. Jobs wait for your machines by default, which is free. Hosted runners are a fallback you turn on per repository, with a yes and a cap.',
        },
      ],
    },
    {
      id: 'variables',
      title: 'Workflows read a variable, not labels',
      blocks: [
        {
          kind: 'p',
          text: 'A project label on a runner breaks when the runner is replaced, and jobs then wait forever. So labels stay generic, the pool writes the `CRSP_RUNS_ON_*` variables, and it checks every `runs-on` line against the labels that exist.',
        },
      ],
    },
    {
      id: 'unsigned',
      title: 'Checked releases before signed ones',
      blocks: [
        {
          kind: 'p',
          text: 'There is no code-signing certificate yet. Every release has a SHA-256 for each file, a build attestation that names the workflow and commit, and two SBOMs. The install script and the updater refuse a file that fails either check. Signing is ready to switch on when a certificate exists.',
        },
      ],
    },
    {
      id: 'local',
      title: 'Everything stays with you',
      blocks: [
        {
          kind: 'p',
          text: 'No telemetry, no analytics, no hosted error tracker. Logs stay on your machines. Secrets stay in the system secret store and never reach the database, a log or a backup.',
        },
      ],
    },
  ],
  next: [
    { label: 'Questions and fixes', href: '/docs/reference/faq' },
  ],
};

const faq: DocPage = {
  path: '/docs/reference/faq',
  group: 'reference',
  title: 'Questions and fixes',
  lead: 'The questions people ask first, and what to check when something does not work.',
  status: 'available',
  sections: [
    {
      id: 'why',
      title: 'GitHub already has self-hosted runners. Why this?',
      blocks: [
        {
          kind: 'p',
          text: 'GitHub gives you the runner program. You still register each runner, look after its account and its updates, and decide which repository or organisation it serves. The pool does that work and adds what a single runner does not have.',
        },
        {
          kind: 'list',
          items: [
            'One pool for every repository. A machine joins the pool once; every repository you turn on shares it.',
            'On a personal account, runners belong to one repository each. The pool registers them on every repository you turn on, on the same machines, so you never do it by hand.',
            'In an organisation, the pool uses a runner group of its own that only the repositories you turned on can use.',
            'Runners are made and removed for you, with a one-time token per job, as a clean container per job where the machine supports it.',
            'Each machine has one queue across all repositories, with slots and a load budget, so jobs from many repositories never overload it.',
            'Fair share between repositories, a priority per repository and a limit on parallel jobs.',
            'Caches, git history and job images kept on your network for every repository.',
            'A console, a doctor, notifications, and a hosted fallback with a cap for when your machines are off.',
          ],
        },
      ],
    },
    {
      id: 'free',
      title: 'Is it really free?',
      blocks: [
        {
          kind: 'p',
          text: 'Yes. There is no fee and there are no minutes to buy. You pay for the power and hardware of your own machines. Minutes you choose to send to hosted runners are billed by GitHub, up to the cap you set.',
        },
      ],
    },
    {
      id: 'workflows',
      title: 'Do my workflows change?',
      blocks: [
        {
          kind: 'p',
          text: 'One line per job: `runs-on` reads a variable that the pool sets. Actions, caches, secrets and matrix builds work as before. See [Use the pool from a workflow](/docs/guides/workflows).',
        },
      ],
    },
    {
      id: 'off',
      title: 'What happens when my machines are off?',
      blocks: [
        {
          kind: 'p',
          text: 'You choose per repository. Jobs wait in GitHub’s queue for a machine, which is free, or fall back to GitHub-hosted runners up to a cap in minutes. See [Where jobs run](/docs/guides/where-jobs-run).',
        },
      ],
    },
    {
      id: 'controller-down',
      title: 'What if the Controller stops?',
      blocks: [
        {
          kind: 'p',
          text: 'Jobs that are running keep running. When a starting job cannot reach the Controller, the machine decides on its own load only and logs it, so an outage never stalls CI. The service restarts after a crash, and daily backups let you restore it on another computer.',
        },
      ],
    },
    {
      id: 'desktop',
      title: 'Can I still use my computer while it runs jobs?',
      blocks: [
        {
          kind: 'p',
          text: 'Yes. The load budget keeps each machine at or below 85% memory and 60% CPU by default. The tray icon pauses the machine when you need all of it; a paused machine finishes its running jobs and takes no new ones.',
        },
      ],
    },
    {
      id: 'network',
      title: 'Does my code leave my network?',
      blocks: [
        {
          kind: 'p',
          text: 'Not for jobs on your machines: the runner gets your code from GitHub and builds it on your computer. A job you send to a hosted runner runs on GitHub’s machine, as any hosted job does. The console shows where each repository’s jobs go.',
        },
      ],
    },
    {
      id: 'diy',
      title: 'How is it different from a self-hosted runner I register myself?',
      blocks: [
        {
          kind: 'p',
          text: 'A runner you register by hand is one runner on one machine, for the repository or organisation you registered it with, under an account you set up. The pool shares every machine with every repository you turn on, and makes, isolates, updates and removes the runners for you. It also brings caches, job images, the load budget and the doctor. See the first question on this page.',
        },
      ],
    },
    {
      id: 'team',
      title: 'Can other people use the console?',
      blocks: [
        {
          kind: 'p',
          text: 'Yes. The owner adds GitHub users by login, as admin or viewer. A viewer sees every screen and changes nothing. An admin changes the pool, machines and runners, but not users. Turning a repository on also needs the admin role on it in GitHub.',
        },
      ],
    },
    {
      id: 'org',
      title: 'Does it work with an organisation?',
      blocks: [
        {
          kind: 'p',
          text: 'Yes. Install the App on the organisation. An owner of the organisation can turn the pool on for it: runners then register in the organisation, in a runner group of the pool that only the repositories you turned on can use.',
        },
      ],
    },
    {
      id: 'fix-waiting',
      title: 'A job waits and never starts',
      blocks: [
        {
          kind: 'list',
          items: [
            'Check that the repository is on in the console, and that its page says jobs go to your machines.',
            'Check that a machine of that system is online, not paused, and has a free slot.',
            'Check that the variable exists on the repository. It is set only while the repository has a runner for that system.',
            'Check the `runs-on` line: the console reports labels that no runner has.',
            'Run the [doctor](/docs/features/doctor): it names the problem and the fix.',
          ],
        },
      ],
    },
    {
      id: 'fix-join',
      title: 'A machine does not join',
      blocks: [
        {
          kind: 'list',
          items: [
            'The code works once and expires after 15 minutes. Press Add machine for a new one; a new code makes the old one invalid.',
            'The machine stops if the Controller certificate does not match the fingerprint in the command. Copy the command again from the console.',
            'The machine must reach the Controller on port 8461.',
          ],
        },
      ],
    },
    {
      id: 'fix-signin',
      title: 'Sign-in or the certificate fails',
      blocks: [
        {
          kind: 'list',
          items: [
            'The browser warns about the certificate: download the CA from the console and trust it on that computer.',
            'The page says you are not allowed: ask the owner to add your GitHub login.',
            '`crsp login` says Device Flow is off: turn on Enable Device Flow in your GitHub App’s settings, then run it again.',
          ],
        },
      ],
    },
    {
      id: 'fix-update',
      title: 'An update was refused',
      blocks: [
        {
          kind: 'p',
          text: 'The download failed its SHA-256 or attestation check, so nothing was installed and the old version keeps running. Settings, Updates says which check failed. If you think a release was changed, report it in private on GitHub: [Report a vulnerability](https://github.com/luis-mc/ci-runners-shared-pool/security/advisories/new).',
        },
      ],
    },
  ],
  next: [
    { label: 'Quickstart', href: '/docs/start/quickstart' },
    { label: 'Doctor', href: '/docs/features/doctor' },
  ],
};

export const pages: SitePages = {
  ui: {
    docs: 'Docs',
    onThisPage: 'On this page',
    nextSteps: 'Next',
    status: { available: 'Available', partly: 'Partly available', planned: 'Planned' },
    groups: {
      start: 'Start',
      guides: 'Guides',
      features: 'Features',
      reference: 'Reference',
    },
    breadcrumbHome: 'Home',
    notFoundTitle: 'Page not found',
    notFoundText: 'This page is gone or never existed.',
    notFoundAction: 'Go to the docs',
    filterDocs: 'Filter the docs',
    filterEmpty: 'No page matches',
    file: 'File',
    system: 'System',
    cpu: 'CPU',
    format: 'Format',
    size: 'Size',
    sha256: 'SHA-256',
    yourSystem: 'For your system',
    otherSystems: 'All systems',
    installer: 'Installer',
    archive: 'Archive',
  },

  download: {
    path: '/download',
    title: 'Download the Controller',
    lead: 'Install the Controller on one computer that stays on. Machines join later from the console, so this is the only file you download.',
    sections: [
      {
        id: 'script',
        title: 'Or install with one command',
        blocks: [
          {
            kind: 'p',
            text: 'The script picks the right file for your system, checks it and installs it.',
          },
          { kind: 'commands', commands: installScript },
        ],
      },
      {
        id: 'check',
        title: 'Check the file',
        blocks: [
          {
            kind: 'p',
            text: 'Download `SHA256SUMS` from the same release and put it next to the file. Every line you check must say `OK`. If one does not, do not install the file.',
          },
          { kind: 'commands', commands: checksum },
        ],
      },
      {
        id: 'attestation',
        title: 'Check who built it',
        blocks: [
          {
            kind: 'p',
            text: 'The build attestation proves the file was built by this repository’s release workflow, from a named commit. It needs the GitHub CLI.',
          },
          { kind: 'commands', commands: attestation },
          {
            kind: 'p',
            text: 'It prints `Verification succeeded` with the workflow and the commit. Check `SHA256SUMS` and the SBOMs the same way. A file with no valid attestation: do not install it.',
          },
        ],
      },
      {
        id: 'sbom',
        title: 'What is inside',
        blocks: [
          {
            kind: 'p',
            text: 'Two SBOMs in SPDX 2.3 JSON list the parts: `crsp-sbom-go.spdx.json` for the Go modules in the program, `crsp-sbom-web.spdx.json` for the npm packages of the console. Feed them to a scanner.',
          },
          { kind: 'commands', commands: sbom },
        ],
      },
      {
        id: 'unsigned',
        title: 'Not signed yet',
        blocks: [
          unsignedNote,
          {
            kind: 'p',
            text: 'The checksum and the attestation take the place of a signature until one exists. The install script and the updater run both checks for you and refuse a file that fails either.',
          },
        ],
      },
      {
        id: 'after',
        title: 'After the download',
        blocks: [
          {
            kind: 'p',
            text: 'Install the file, open the console and connect GitHub. The [quickstart](/docs/start/quickstart) takes you to your first job, and the [install guide](/docs/guides/install) has the details for each system.',
          },
        ],
      },
      {
        id: 'not-here',
        title: 'Not on this page',
        blocks: [
          {
            kind: 'p',
            text: 'The agent for your other machines. In the console, press Add machine and run the command it shows: it fetches the agent from your Controller and checks it first. The agent files are on the release page as `CrspAgent-<version>-<os>-<arch>`, but you do not need to download them by hand.',
          },
        ],
      },
    ],
    older: {
      title: '',
      text: '',
      link: { label: 'All releases on GitHub', href: `${REPO}/releases` },
    },
    next: [
      { label: 'Quickstart', href: '/docs/start/quickstart' },
      { label: 'Install guide', href: '/docs/guides/install' },
    ],
  },

  docsIndex: {
    path: '/docs',
    title: 'Docs',
    lead: 'Start with the quickstart: your first job on your own machine in about ten minutes. The guides cover each step in depth, and the feature pages say what each part does.',
  },

  docs: [
    quickstart,
    product,
    requirements,
    install,
    workflows,
    whereJobsRun,
    settings,
    updateUninstall,
    decisions,
    faq,
  ],
};
