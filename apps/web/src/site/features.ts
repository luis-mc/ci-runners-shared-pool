// One doc page per feature. Owned by the feature-pages builder (CRSP429 round 2).
import type { DocPage } from './types.ts';

export const featurePages: DocPage[] = [
  {
    path: '/docs/features/machines',
    group: 'features',
    title: 'Machines',
    lead: 'A machine joins the pool, not a repository. Every repository you turn on shares it, you set how much of it the pool may use, and the pool never cuts a running job.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'With plain self-hosted runners, each machine is registered to one repository or organisation. Here a machine joins the pool once, and every repository you turn on uses it. The console shows one install command with a one-time join code. You run it on the computer. The machine gets its own key, keeps one outbound TLS link to the controller, and reports what it is and how loaded it is.',
          },
          {
            kind: 'list',
            items: [
              'Joins with one command, a downloaded installer, or an SSH join started from the console.',
              'Reports its system, CPU, memory, disk, GPU and which isolation backends it can use.',
              'Reports its load every 15 seconds and keeps itself inside the load budget you set.',
              'Opens no listening port: the machine only dials out.',
              'Runs as a service that starts at boot and restarts after a crash.',
            ],
          },
          {
            kind: 'p',
            text: 'The controller’s own computer joins as a machine too, without a code, and follows the same rules as every other machine.',
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Press Add machine',
                text: 'The console shows one command per system. It carries the controller address, port 8461, the certificate fingerprint and a one-time join code.',
              },
              {
                title: 'Run the command on the machine',
                text: 'The agent checks the controller certificate against the fingerprint in the command and stops if they differ. One step needs admin rights: it lists what it does and asks first.',
                commands: [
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
                ],
              },
              {
                title: 'Watch it join',
                text: 'The wizard shows three steps live: waiting for the code, connected, and ready once the first heartbeat arrives.',
              },
              {
                title: 'Set the machine up',
                text: 'Set the load budget, the job slots and the backends it may use. Changes to the budget, the slots and the windows apply to the next job.',
              },
            ],
          },
          {
            kind: 'p',
            text: 'Other ways to join: choose "I have SSH" (Linux, macOS or Windows with the OpenSSH server) and give the host, user and an SSH key file, or download a `.cmd` (Windows), `.sh` (Linux) or `.command` (macOS) installer that holds the same details and a one-time code.',
          },
          {
            kind: 'commands',
            commands: [
              {
                os: 'linux',
                label: 'Linux',
                prompt: '$',
                lines: [
                  'crsp machine list',
                  'crsp machine add',
                  'crsp machine drain build-01',
                  'crsp machine resume build-01',
                  'crsp machine remove build-01',
                ],
              },
            ],
          },
          {
            kind: 'p',
            text: 'Settings, drain, resume and removal need the admin or owner role. Viewers see machines and load only.',
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'table',
            caption: 'Settings of each machine, with defaults and ranges',
            head: ['Setting', 'Default', 'Range'],
            rows: [
              ['Load budget, memory', '85%', '10 to 95%'],
              ['Load budget, CPU', '60%', '10 to 95%'],
              ['Job slots', '2', '0 to 64'],
              [
                'Allowed backends',
                'Persistent runner only',
                'Any backend the machine can use',
              ],
              ['Cache size cap', '20 GiB', '1 GiB to the free disk'],
              ['Time to finish running jobs', '60 minutes', '5 minutes to 24 hours'],
              ['Mode', 'Automatic', 'Automatic, always, paused'],
              ['Pause on battery', 'On', 'On or off'],
              ['CPU cap for runners', '100%', '25, 50, 75 or 100%'],
              ['Maintenance windows', 'None', 'Weekly windows, local time'],
            ],
          },
          {
            kind: 'facts',
            rows: [
              { name: 'Agent link port', value: '8461 (gRPC over TLS)' },
              {
                name: 'Join code',
                value: 'Works once, expires after 15 minutes (24 hours at most)',
              },
              {
                name: 'Load sample',
                value: 'Every 2 seconds; the median of the last 5 decides',
              },
              {
                name: 'Heartbeat',
                value: 'Every 10 seconds; offline after 30 seconds without one',
              },
              {
                name: 'Reconnect',
                value: '1 s, doubling to 60 s, with up to 20% jitter',
              },
              {
                name: 'Settings reach the machine',
                value: 'Within 5 seconds while it is online',
              },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'A change that restarts runners (an update, a new backend, an image rebuild) drains the machine first: no new jobs, running jobs finish. The console names each job it waits for.',
              'When the drain time passes, nothing is stopped. The pool keeps waiting, warns once, and you may wait longer or cancel the change.',
              'The pool only holds new jobs. It never kills, suspends or slows a process to meet the budget.',
              'If the link drops, running jobs keep running and the machine keeps enforcing its last settings. It takes no new job from the controller until it reconnects.',
              'If the load cannot be read, the machine takes no new job until it can, and the console says why.',
              'In Automatic mode a machine on battery takes no new jobs. A desktop, or a battery state that cannot be read, counts as mains.',
              'The CPU cap works on Windows and Linux. On macOS the console says it is not supported yet.',
              'Removing a machine names what goes (its runners, images, caches, settings and key) and asks first. Its key stops working at once, and it can join again only with a new code.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'Scheduling agent updates and image rebuilds into a maintenance window, a limit of two macOS virtual machines at once on a Mac, an uninstall command that reverses the install step, and applying a changed pool default to machines that already joined are not built yet. Quiet hours were dropped.',
          },
        ],
      },
    ],
    next: [
      { label: 'Runners and isolation', href: '/docs/features/runners' },
      { label: 'Scheduling and the load budget', href: '/docs/features/scheduling' },
      { label: 'Install the controller', href: '/docs/guides/install' },
    ],
  },
  {
    path: '/docs/features/runners',
    group: 'features',
    title: 'Runners and isolation',
    lead: 'The pool creates runners on your machines, watches them and removes them, so you never register one by hand. A job runs on a persistent runner or in a clean container; a virtual machine per job is planned.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'A runner is a GitHub Actions self-hosted runner that the pool creates on one of your machines. You do not fetch runner tokens or register anything by hand, and a container runner gives each job a clean start. The pool registers each runner, keeps its state, updates it and removes it.',
          },
          {
            kind: 'list',
            items: [
              'Persistent runners on Windows, Linux and macOS. Each runs as a service under its own non-admin account.',
              'Containers on Linux and WSL2: rootless Podman, or Docker when Podman is not there. Each runner takes one job with a just-in-time configuration and is cleaned up after it.',
              'One record per runner: name, machine, system, kind, isolation, labels, version, state and current job.',
              'The console, the CLI and the API name each runner’s isolation. A persistent runner is marked as one that keeps state between jobs.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Open Runners and choose Create',
                text: 'Pick the system and the kind (persistent or ephemeral). The console lists only machines that can take it, and says why the others cannot.',
              },
              {
                title: 'Review the plan',
                text: 'Review shows the account, its rights, the folder, the service, the labels and the runner version. Nothing has changed on the machine yet.',
              },
              {
                title: 'Apply',
                text: 'The agent runs the plan. The setup log streams to the console, with tokens and passwords replaced by `***`.',
              },
              {
                title: 'Point a workflow at it',
                text: 'Jobs reach your runners through the variables the pool sets on each repository you turn on: `CRSP_RUNS_ON_LINUX`, `CRSP_RUNS_ON_WINDOWS` and `CRSP_RUNS_ON_MACOS`. See [Workflows](/docs/guides/workflows).',
              },
            ],
          },
          {
            kind: 'p',
            text: 'Removing a runner lists what goes (its GitHub registration, the service, the account and the folder) and asks first. A busy runner drains: it takes no new job and goes when its job ends.',
          },
          {
            kind: 'p',
            text: 'The agent also finds runners that are already on a machine from the system service list. When a repository has a hand-made runner for the same system, the plan can remove it, but only after the new runner is online.',
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              {
                name: 'Runner states',
                value:
                  'creating, idle, busy, draining, updating, offline, failed, removing',
              },
              {
                name: 'Labels',
                value:
                  '`self-hosted`, the system, the architecture, `docker`, `kvm`, `gpu` and the pool name. A capability label is added only after the agent has checked it works',
              },
              {
                name: 'Runner version',
                value:
                  'One version pinned per system and architecture, with its SHA-256. A download that does not match is deleted and refused',
              },
              {
                name: 'Tool and Rust cache quotas',
                value:
                  '20 GiB and 40 GiB per persistent runner (set in the configuration)',
              },
              {
                name: 'Backend choice',
                value: 'The best allowed backend for the system, unless you choose',
              },
              { name: 'Backend detection', value: 'At start and every 10 minutes' },
              { name: 'Images kept', value: 'The newest 3 per system (a setting)' },
            ],
          },
          {
            kind: 'table',
            caption: 'What a job in a pool container can and cannot reach',
            head: ['Area', 'A job can', 'A job cannot'],
            rows: [
              [
                'Privileges',
                'Run as a non-root user',
                'Become root, gain a capability, turn off seccomp, use the container engine socket',
              ],
              [
                'Files',
                'Write its own work folders; use the cache folders you turned on',
                'Write anywhere else in the image (the root file system is read-only)',
              ],
              [
                'Devices',
                'Use `/dev/kvm` when the machine allows it for that runner',
                'Use any other device or the GPU',
              ],
              [
                'Network',
                'Open outgoing connections on the engine’s default bridge',
                'Join the host network or another container’s network',
              ],
              [
                'Other jobs',
                'Share the container with other jobs of the same repository',
                'See the container of another repository',
              ],
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'A persistent runner keeps its files between jobs. Use a container when a job must start clean.',
              'A service on the host’s loopback address stays reachable from a container unless the machine’s firewall blocks it.',
              'Jobs of one repository share one pool container. Set the pool size to one when they must not share.',
              'A rebuilt image takes effect only when the runner is idle. The old image keeps serving jobs while the new one builds.',
              'If the pool’s `crsp` hooks are missing or broken, the job still runs and prints a `::warning title=crsp::` line saying what failed.',
              'Each container starts with all capabilities dropped, `no-new-privileges`, a read-only root, the default seccomp profile and no privileged mode.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'A fresh virtual machine per job on Windows (Hyper-V) and Linux (KVM), macOS virtual machines on Apple silicon (at most two at once) and microVMs with snapshots (Firecracker or Cloud Hypervisor) are not built. The macOS part has been tested only with fakes and has never run on a real Mac.',
          },
        ],
      },
    ],
    next: [
      { label: 'Machines', href: '/docs/features/machines' },
      { label: 'Caches', href: '/docs/features/caches' },
      { label: 'Where jobs run', href: '/docs/guides/where-jobs-run' },
    ],
  },
  {
    path: '/docs/features/scheduling',
    group: 'features',
    title: 'Scheduling and the load budget',
    lead: 'Each machine has one queue for every repository, a fixed number of slots and a load budget. A job starts when it is first in line, a slot is free and the machine is under budget, so runners from different repositories never pile onto one computer.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'Several runners from several repositories can ask to start a job on the same computer at the same moment. Without one queue they overload it. The pool puts every job that wants a machine into that machine’s queue and lets it start only when three things are true.',
          },
          {
            kind: 'list',
            items: [
              'It is first in line.',
              'A slot is free.',
              'The machine is under its load budget: by default at or below 85% memory and 60% CPU in total.',
            ],
          },
          {
            kind: 'p',
            text: 'When the job ends, its slot is freed. Slots and queue tickets left behind by dead jobs, lost machines or cancelled runs are found and freed.',
          },
          {
            kind: 'p',
            text: 'The order of service is: repository priority, then event class (a ready pull request or a run on the default branch before anything else), then fair share, then time queued. Fair share gives the next turn to the repository with the fewest jobs running in the pool. You can change the order in Settings, Budgets.',
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Set each machine’s budget and slots',
                text: 'Open the machine in the console and set the memory and CPU budget and the job slots. See [Machines](/docs/features/machines).',
              },
              {
                title: 'Set repository priority and parallel limits',
                text: 'A repository can have a priority and a limit on how many jobs it runs in the pool at once. A repository at its limit is passed over, and keeps its place in the queue.',
              },
              {
                title: 'Mark light and heavy jobs',
                text: 'Light jobs (by default `smoke`, `prune`, `cleanup` and a few others) take a light slot at once when the load is under budget. Heavy jobs take a heavy slot first, then go through the normal queue.',
              },
              {
                title: 'Read why a job waits',
                text: 'The console shows every queued or held job with the first reason in words, for example "memory 91% > 85%", a drained machine, or no machine with the labels it asks for.',
              },
            ],
          },
          {
            kind: 'p',
            text: 'A repository may lower the load budget for its own jobs, never raise it above the machine’s.',
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              {
                name: 'Load budget',
                value: '85% memory, 60% CPU (10 to 95% per machine)',
              },
              { name: 'Job slots', value: '2 per machine' },
              { name: 'Light slots', value: '1' },
              { name: 'Heavy slots', value: '1 (0 means no heavy limit)' },
              { name: 'Slot maximum age', value: '120 minutes' },
              { name: 'Longest wait for a slot', value: '2 minutes, never more' },
              { name: 'Gate poll', value: 'Every 15 seconds' },
              { name: 'On timeout', value: '`fail` (or `run`)' },
              {
                name: 'No-runner alert',
                value: 'After 2 minutes without a runner for the labels (1 to 60)',
              },
            ],
          },
          {
            kind: 'table',
            caption: 'Job timers',
            head: ['Timer', 'What it does'],
            rows: [
              [
                'Job timer, 30 minutes by default',
                'Starts at the job’s first real step. When it runs out, the console counts down 30 seconds, then stops that job’s runner. A repository can set its own per job in `.crsp.yml`.',
              ],
              [
                'Run timer, 45 minutes by default',
                'Cancels the whole run after the same 30 second grace. If both run out together, only the run is cancelled.',
              ],
              ['Extend', 'Adds 10 minutes once per job during the grace.'],
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'The scheduler only holds new jobs. It never kills, suspends or slows a process to meet the budget.',
              'If the load cannot be measured, the gate holds the job. A job that waits longer than the maximum wait fails by default; set the timeout action to `run` to let it start instead.',
              'Job timers start in observe mode: they show what would be stopped but stop nothing until you turn on Enforce. A job that ends during the grace is not stopped.',
              'A job’s size comes from, in order: a console override, a `.crsp.yml` override, a measured size (after 5 runs), a scan of your workflow and test files, then the job name, then a default of 1 CPU and 1 GiB.',
              'A runner takes a job only when it fits the runner’s size class and the pool has the free CPU and memory for it. Otherwise the job waits and the console names the figures.',
              'Dead holders are freed: a slot whose job is gone is found on the next poll.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'Choosing among several machines by most free slots, then most room under the budget, then warm caches, and the check that a job’s labels match a machine, are not built for several machines. Maintenance windows (no new job during a window) are planned. The queued timer (an alert after 12 hours in GitHub’s queue) and the start-up timer (a runner that has not started its job after 2 minutes is removed and the job admitted again) are defined but not yet wired in. The queue and the wake-up of waiting jobs on one machine are built.',
          },
        ],
      },
    ],
    next: [
      { label: 'Machines', href: '/docs/features/machines' },
      { label: 'GitHub integration', href: '/docs/features/github-integration' },
      { label: 'Where jobs run', href: '/docs/guides/where-jobs-run' },
    ],
  },
  {
    path: '/docs/features/github-integration',
    group: 'features',
    title: 'GitHub integration',
    lead: 'One GitHub App of your own serves every repository you turn on. The pool creates and removes the runners, keeps the workflow variables correct and signs people in with GitHub. Nothing is shared with anyone else.',
    status: 'available',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'A first-run wizard creates a GitHub App that belongs to you, for a personal account or an organisation. The App’s private key, client secret and webhook secret stay in the operating system’s secret store on the controller. There is no shared app and no shared secret.',
          },
          {
            kind: 'list',
            items: [
              'People sign in to the console with GitHub. The first person to sign in becomes the owner.',
              'The owner lets other GitHub users in as admin or viewer. Anyone not on the list cannot sign in.',
              'One App serves every repository you turn on. The pool registers and removes the runners, so you never create a runner token by hand.',
              'The console lists the App’s installations and the repositories you can administer. An admin turns the pool on or off per repository, and per organisation.',
              'The pool fetches a short-lived token for each runner it registers or removes. It never stores or logs one.',
              'It keeps three repository variables correct and checks every workflow file for `runs-on` problems.',
            ],
          },
          {
            kind: 'table',
            caption: 'Roles',
            head: ['Role', 'Can'],
            rows: [
              ['Viewer', 'Read every screen, change nothing'],
              ['Admin', 'Change the pool, policy, machines and runners, but not users'],
              ['Owner', 'Everything, including users. There is exactly one owner'],
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Run the first-run wizard',
                text: 'The controller prints a one-time setup code at start. Enter it, choose the console address and let the wizard register the GitHub App. Accept the permissions it lists.',
              },
              {
                title: 'Sign in',
                text: 'Sign in with GitHub in the console. In a terminal, `crsp login` shows a code and a URL (GitHub’s device flow) and gives the CLI its own token.',
              },
              {
                title: 'Turn a repository on',
                text: 'Turning it on needs the admin role in the pool and the GitHub admin permission on that repository. The pool writes its variables and may register runners for it.',
              },
              {
                title: 'Read the variables in the workflow',
                text: 'Change `runs-on` to read the variable for the system. An unset variable means GitHub-hosted.',
                commands: [
                  {
                    os: 'linux',
                    label: 'Linux',
                    prompt: '',
                    lines: ['runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}'],
                  },
                  {
                    os: 'macos',
                    label: 'macOS',
                    prompt: '',
                    lines: ['runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_MACOS) }}'],
                  },
                  {
                    os: 'windows',
                    label: 'Windows',
                    prompt: '',
                    lines: ['runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_WINDOWS) }}'],
                  },
                ],
              },
            ],
          },
          {
            kind: 'p',
            text: 'For repositories you own, the console can preview the workflow change as a diff and open one pull request per repository, only when you ask for it. Nothing else opens that pull request.',
          },
          {
            kind: 'table',
            caption: 'Permissions the GitHub App asks for, and no others',
            head: ['Permission', 'Access', 'Why'],
            rows: [
              [
                'Administration',
                'Read and write',
                'Create and remove runners on a repository',
              ],
              ['Actions', 'Read', 'See queued and running jobs'],
              [
                'Variables',
                'Read and write',
                'Set `CRSP_RUNS_ON_*` on repositories you turn on',
              ],
              ['Contents', 'Read', 'Read workflow files for the checks'],
              ['Metadata', 'Read', 'List repositories'],
              [
                'Self-hosted runners (organisation)',
                'Read and write',
                'Create and remove runners in an organisation',
              ],
            ],
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              { name: 'Console port', value: '8460 (HTTPS)' },
              {
                name: 'Sign-in state and codes',
                value: 'Single use, expire after 10 minutes',
              },
              {
                name: 'CLI token',
                value:
                  'Carries your role, expires after 30 days, can be revoked in Settings',
              },
              {
                name: 'Web session',
                value: 'Lasts until you sign out or the owner removes you',
              },
              {
                name: 'Per-repository policy',
                value:
                  'Maximum parallel jobs (default 2), priority, fork pull requests (default off)',
              },
              {
                name: 'Installation changes',
                value: 'Followed by webhook when on, and by a check every 10 minutes',
              },
              {
                name: 'Workflow check',
                value: 'On turn-on, on a policy change and every hour',
              },
              { name: 'Labels per runner', value: 'At most 100, GitHub’s limit' },
            ],
          },
          {
            kind: 'table',
            caption:
              'Cloud overflow targets, set in Settings, Repositories, Cloud overflow',
            head: ['Setting', 'Meaning'],
            rows: [
              ['Order', 'An ordered list of targets. A target appears at most once'],
              [
                'GitHub-hosted runners',
                'Available. Uses `ubuntu-latest`, `windows-latest` and `macos-latest` unless you give a label',
              ],
              ['Minutes cap per repository', 'Per month; 0 or empty means no cap'],
              ['Minutes cap in total', 'Per month across all repositories'],
              ['Budget in US dollars', 'Per month across all repositories'],
              ['Systems', 'Linux, Windows, macOS; empty means all'],
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'A controller that is local only registers its App without webhooks. Demand then comes from polling GitHub every 30 to 60 seconds, with conditional reads that do not count against the rate limit.',
              'Fork pull requests never run on the pool for a public repository unless the policy allows them.',
              'Turning the pool off for a repository names the variables it would delete and deletes them only after a yes. Workflows that read them will fail to start, so change the workflow first.',
              'Turning the pool off never cuts a running job. Its runners go after their jobs end.',
              'A runner label that is not generic is refused. Jobs reach runners through the variables, never through a project name.',
              'If GitHub says the App or its key is gone, GitHub work stops, the console says so and offers the wizard again. Running jobs are not touched.',
              'You can rotate the App’s private key from Settings or with `crsp app rotate-key --file PATH`. The old key is replaced only after the new one works.',
              'The pool checks the permissions GitHub granted at start and after each installation change, and names a missing one.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'AWS EC2 runners as a cloud overflow target are planned: the route and the caps exist, but the pool does not start the machines itself yet. See [AWS overflow](/docs/features/aws-overflow). Importing an App key from a file is not built.',
          },
        ],
      },
    ],
    next: [
      { label: 'Where jobs run', href: '/docs/guides/where-jobs-run' },
      { label: 'Workflows', href: '/docs/guides/workflows' },
      { label: 'Web console', href: '/docs/features/web-console' },
    ],
  },
  {
    path: '/docs/features/operations',
    group: 'features',
    title: 'Install, update and backup',
    lead: 'One command per system installs the pool as a service. It updates itself after checking the download, backs itself up every day and can export its whole setup to a file.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'list',
            items: [
              'Installs the controller or an agent as a service that starts at boot and restarts after a crash: a Windows service, a systemd unit or a macOS LaunchDaemon.',
              'Reads one config file, `config.toml`, checked against one schema. A `CRSP_*` environment variable overrides the matching key.',
              'Updates the controller, the agents and the tray from GitHub Releases, after a check of the SHA-256 and the build provenance, and waits for running jobs first.',
              'Keeps the GitHub runner version pinned and moves it forward before GitHub stops accepting the old one.',
              'Backs up the database and config every day, with a restore command and a restore drill.',
              'Exports the whole setup to one file, shows a plan of each change, and applies exactly that plan.',
              'Uninstalls by naming what it removes, and keeps your data unless you ask.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Install',
                text: 'Use the installer for your system (`.msi`, `.pkg`, `.deb`, `.rpm`) from the [download page](/download), or the archive and this command. Admin rights are needed in this one step only.',
                commands: [
                  {
                    os: 'linux',
                    label: 'Linux',
                    prompt: '$',
                    lines: ['sudo crsp install --mode controller'],
                  },
                  {
                    os: 'macos',
                    label: 'macOS',
                    prompt: '$',
                    lines: ['sudo crsp install --mode controller'],
                  },
                  {
                    os: 'windows',
                    label: 'Windows',
                    prompt: 'PS>',
                    lines: ['crsp.exe install --mode controller'],
                  },
                ],
              },
              {
                title: 'Open the first-run link',
                text: 'On first start the controller makes its TLS certificate, opens ports 8460 and 8461 and prints a one-time link to the setup wizard. The tray opens it for you.',
              },
              {
                title: 'Choose how updates run',
                text: 'With "ask" (the policy default), nothing installs until you say yes in the tray or the console. The question names the version and the jobs it waits for. You can also turn automatic updates on.',
              },
              {
                title: 'Check the backups',
                text: 'A backup runs every day at 03:00 local time. You can run one at any time, restore from a file, and try a restore without touching the live pool.',
                commands: [
                  {
                    os: 'linux',
                    label: 'Linux',
                    prompt: '$',
                    lines: [
                      'crsp backup',
                      'crsp backup list',
                      'crsp backup drill',
                      'crsp restore FILE',
                    ],
                  },
                ],
              },
              {
                title: 'Export, review and apply the setup',
                text: 'The plan lists each add, change and remove by name and ends with "Nothing has changed." Apply refuses if the pool changed since the plan.',
                commands: [
                  {
                    os: 'linux',
                    label: 'Linux',
                    prompt: '$',
                    lines: [
                      'crsp config export --out pool.toml',
                      'crsp config plan pool.toml',
                      'crsp config apply pool.toml',
                    ],
                  },
                ],
              },
            ],
          },
          {
            kind: 'p',
            text: 'To check the config file, run `crsp config check`. It prints every problem at once and exits with an error code when it finds any.',
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'table',
            caption: 'Data folder and config file per system',
            head: ['System', 'Data folder', 'Config file'],
            rows: [
              ['Windows', '`%ProgramData%\\crsp`', '`%ProgramData%\\crsp\\config.toml`'],
              ['Linux', '`/var/lib/crsp`', '`/etc/crsp/config.toml`'],
              [
                'macOS',
                '`/Library/Application Support/crsp`',
                '`/Library/Application Support/crsp/config.toml`',
              ],
            ],
          },
          {
            kind: 'facts',
            rows: [
              {
                name: 'Update check',
                value: 'Every 6 hours, on the `stable` channel by default (or `edge`)',
              },
              {
                name: 'Healthy after an update',
                value: 'Within 60 seconds, or the old build and the backup come back',
              },
              {
                name: 'Agent updates',
                value: 'One machine at a time, after the controller',
              },
              {
                name: 'Backup',
                value:
                  'Daily at 03:00 local time, kept 14 days, the newest good one never deleted',
              },
              {
                name: 'Restore drill warning',
                value: 'When no drill has passed in 90 days',
              },
              {
                name: 'Runner pin',
                value: 'Moved within 7 days of a new GitHub runner release',
              },
              {
                name: 'Recovery goal',
                value: 'Lose at most 24 hours of data and be back within 1 hour',
              },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'An update drains the machine first. It waits for running jobs and never stops one. An automatic update that cannot drain in time postpones itself and tries again at the next check.',
              'A download whose checksum or build provenance does not match is refused, and the running build stays.',
              'An update that fails its health check is rolled back, marked bad and not offered again until a newer one appears.',
              'A build with an older database schema than yours is refused. Migrations only go forward.',
              'Backups hold no secrets. After a restore on a new computer, the doctor lists the secrets you must add again, such as the GitHub App private key.',
              'The config check refuses unknown keys, wrong types, values out of range, placeholders such as `changeme`, and any key that holds a secret. The service does not start with a refused config.',
              '`crsp uninstall` lists what it removes and keeps, asks first and keeps your data. `--delete-data` also removes settings, database, logs, caches and runner images.',
              'The installers are not signed yet. Check the SHA-256 or the attestation of each download.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'The one-line install scripts (`install.sh` and `install.ps1`) as release assets, signed installers, an optional second folder for backups, users and roles and the update settings inside the config file, and an automatic update inside a maintenance window are not built. macOS has been compiled and unit tested only, not run on a real Mac.',
          },
        ],
      },
    ],
    next: [
      { label: 'Command line', href: '/docs/features/cli' },
      { label: 'Doctor', href: '/docs/features/doctor' },
      { label: 'Install guide', href: '/docs/guides/install' },
    ],
  },
  {
    path: '/docs/features/cli',
    group: 'features',
    title: 'Command line',
    lead: 'The `crsp` program runs the controller, the agent and the tray, and is also a command line that can do what the console does. It suits headless machines and scripts.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'The command line talks to the controller through the same API as the web console, so there are no hidden paths. It prints plain tables for people and JSON for scripts.',
          },
          {
            kind: 'list',
            items: [
              'Sign in, switch between controllers and turn repositories on and off.',
              'Add, drain, resume and remove machines. Add, start and remove runners.',
              'List the queue and history of jobs, and watch jobs live.',
              'Run the doctor, back up and restore, update, uninstall, and export or import the whole setup.',
              'Print a completion script for bash, zsh, fish or PowerShell.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Sign in',
                text: 'The command shows the controller certificate’s fingerprint and asks for a yes the first time, then pins it. It prints a code and a link for GitHub’s device flow, and saves a token for you.',
                commands: [
                  {
                    os: 'linux',
                    label: 'Linux',
                    prompt: '$',
                    lines: ['crsp login https://pool.lan:8460'],
                  },
                ],
              },
              {
                title: 'Look around',
                text: 'List repositories, machines and jobs. Add `--json` for scripts.',
                commands: [
                  {
                    os: 'linux',
                    label: 'Linux',
                    prompt: '$',
                    lines: [
                      'crsp repo list',
                      'crsp machine list',
                      'crsp job list',
                      'crsp job watch',
                    ],
                  },
                ],
              },
              {
                title: 'Make changes',
                text: 'A command that removes, disables, restores, applies or restarts prints what goes and asks for a yes. `--yes` skips the question but still prints the list.',
                commands: [
                  {
                    os: 'linux',
                    label: 'Linux',
                    prompt: '$',
                    lines: [
                      'crsp repo enable acme/api',
                      'crsp machine add',
                      'crsp machine drain build-01',
                      'crsp doctor',
                    ],
                  },
                ],
              },
              {
                title: 'Do host maintenance without cutting a job',
                text: '`machine maintain` drains the machine, waits for running jobs, runs one command on it and lifts the hold, even if the command fails.',
                commands: [
                  {
                    os: 'linux',
                    label: 'Linux',
                    prompt: '$',
                    lines: ['crsp machine maintain build-01 -- COMMAND [ARG...]'],
                  },
                ],
              },
            ],
          },
          {
            kind: 'table',
            caption: 'The main commands',
            head: ['Command', 'What it does'],
            rows: [
              [
                '`login`, `logout`, `open`',
                'Sign in, forget the token, print a one-time console link that works once and expires after 60 seconds',
              ],
              ['`context list|use|remove`', 'Choose between controllers'],
              ['`repo list|enable|disable|policy`', 'Repositories and their pool policy'],
              [
                '`machine list|add|drain|resume|remove|maintain`',
                'Machines, with load and slots',
              ],
              ['`runner list|add|remove|start`', 'Runners on machines'],
              ['`job list|watch`, `history`', 'Queue, live view and finished jobs'],
              ['`doctor`', 'Every check with its fix'],
              ['`config export|plan|apply`', 'The whole setup as one file'],
              [
                '`backup`, `restore`, `update`, `uninstall`',
                'Operate the controller or this machine',
              ],
              ['`completion bash|zsh|fish|powershell`', 'A shell completion script'],
            ],
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'table',
            caption: 'Exit codes',
            head: ['Code', 'Meaning'],
            rows: [
              ['0', 'Done'],
              ['1', 'The operation failed'],
              ['2', 'Usage error: unknown command or flag, or a bad value'],
              ['3', 'Not signed in, token expired, or role too low'],
              ['4', 'Not found'],
              ['5', 'Not confirmed: no yes was given, nothing changed'],
              [
                '6',
                'The controller could not be reached, or its certificate did not match',
              ],
              ['7', 'Conflict: the state changed since it was read, nothing changed'],
              ['8', '`doctor` found a problem, or a config plan has changes'],
            ],
          },
          {
            kind: 'facts',
            rows: [
              {
                name: 'Choosing a controller',
                value: '`--context NAME`, then `CRSP_CONTEXT`, then the current context',
              },
              {
                name: 'Output',
                value:
                  'Tables on stdout, messages and questions on stderr; `--json` prints one JSON document',
              },
              {
                name: 'Colour',
                value: 'Off when not a terminal, with `NO_COLOR`, or with `--no-color`',
              },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'A refused command never exits 0. It says what it did not do and uses the code that says why.',
              'Without `--yes` and without a terminal, a command that needs a yes changes nothing and exits 5.',
              'Drain, maintain and remove never cut a running job. There is no flag to stop jobs.',
              'A later certificate with a different fingerprint is refused (exit 6).',
              '`config plan` exits 8 when the file has changes, so a script can test for drift. `config apply` plans first and applies exactly that plan.',
              'Roles apply as in the console: a viewer can list and watch but not change anything.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'Commands for users, settings, the audit log and log search have no command yet. `backup --out FILE` (downloading a backup) is not built: `backup` starts a backup on the controller and names its file. The CLI keeps its token in a file readable only by you until the Windows, macOS and Linux secret stores are wired in.',
          },
        ],
      },
    ],
    next: [
      { label: 'Machines', href: '/docs/features/machines' },
      { label: 'Install, update and backup', href: '/docs/features/operations' },
      { label: 'Doctor', href: '/docs/features/doctor' },
    ],
  },
  {
    path: '/docs/features/caches',
    group: 'features',
    title: 'Caches',
    lead: 'Caches are shared across all your repositories and machines. The pool keeps what jobs download again and again (Actions caches, git history, tools, packages and images) on your network, and the next job reads it from there.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'A job on a self-hosted runner otherwise fetches its caches and tools from the internet, which is slow on a home or office link and counts against GitHub’s cache quota. The pool keeps a local copy of each kind.',
          },
          {
            kind: 'list',
            items: [
              'An Actions cache server that `actions/cache` talks to unchanged. A workflow needs no change.',
              'A git mirror for each repository that has the pool on. Jobs fetch from it over the local network. Pushes still go to GitHub.',
              'A shared tool cache on each machine. A tool is used only when its SHA-256 matches its pin, and a download is checked before it is put in place.',
              'A package proxy for npm, PyPI, crates.io and apt, scoped per repository.',
              'A pull-through mirror for container images. See [Registry](/docs/features/registry).',
              'Per-runner caches with quotas, so one runner cannot fill a disk.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Open Images and caches',
                text: 'The Caches tab opens with the hub: hit rate, what each cache holds and what each machine holds.',
              },
              {
                title: 'Turn on what you want',
                text: 'Each cache is off until you turn it on: the Actions cache, the git mirror, the package proxy and the registry mirror. A change applies to runners started after it. A runner that needs a restart drains first.',
              },
              {
                title: 'Set the budget',
                text: 'All hub caches count against one budget for the pool. Over it, the least recently read entries go first.',
              },
              {
                title: 'Wipe what you do not need',
                text: 'You can wipe one entry, one repository’s entries, the whole Actions cache, one git mirror, one machine’s tool cache or the registry mirror. The console lists each item and its size and asks for a yes. A viewer cannot wipe.',
              },
            ],
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              { name: 'Hub budget', value: '60 GiB for the pool (1 to 4096 GiB)' },
              {
                name: 'Git mirror refresh',
                value: 'On a push, and at least every 15 minutes (1 to 1440)',
              },
              {
                name: 'Warmth',
                value:
                  'Falls to 0 after 24 hours without a job of that repository on that machine',
              },
              {
                name: 'Actions cache entries',
                value:
                  'Evicted after 7 days unread (configurable), or oldest read first when the cap is passed',
              },
              { name: 'Unfinished upload', value: 'Deleted after 1 hour' },
              {
                name: 'Tool cache cap',
                value: '20 GiB per machine; least recently used first',
              },
              {
                name: 'Per-runner quotas',
                value: 'Tool cache 20 GiB, Rust build cache 40 GiB',
              },
              {
                name: 'Disk guard',
                value: 'New jobs wait while the cache volume has under 10% free',
              },
              {
                name: 'Machine cache budget',
                value: '150 GiB for all runner caches on a machine',
              },
              {
                name: 'Size alert',
                value: 'A warning when one cache file or folder passes 20 GiB',
              },
            ],
          },
          {
            kind: 'p',
            text: 'The package proxy answers only to private, link-local or loopback addresses and only with the token of its repository. The apt proxy serves five hosts: `archive.ubuntu.com`, `security.ubuntu.com`, `ports.ubuntu.com`, `deb.debian.org` and the Debian security host.',
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'An entry is never overwritten. When two jobs create the same entry at once, exactly one gets an upload address.',
              'A restore looks at the job’s own branch first, then the pull request’s base, then the default branch. It never returns an entry of another repository.',
              'A fork pull request cannot write to the cache. The job goes on, and the cache step reports that the write was denied.',
              'Calls to GitHub’s results service that are not the cache, such as artifacts, pass through unchanged.',
              'If the git mirror cannot refresh, the job fetches from GitHub directly.',
              'A wipe waits for the running jobs that use what it deletes, names them, and never cuts one. A restore of a wiped entry is a miss, not an error.',
              'A cache that cannot be written falls back to a private per-user cache with one warning.',
              'Every wipe and cap change is written to the audit log.',
              'Docker’s disk on Windows can be compacted when a machine is idle: it drains the machine first and notifies the repositories that use it.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'The cache server’s listener on the local network for the real `actions/cache` client, the git mirror refresh on push, the git URL rewrite when a runner starts, and the scheduler using warmth to prefer a warm machine are not built yet. Sharing caches between pools, and cache machines outside your network, are not planned. macOS has been compiled and unit tested only.',
          },
        ],
      },
    ],
    next: [
      { label: 'Registry', href: '/docs/features/registry' },
      { label: 'Runners and isolation', href: '/docs/features/runners' },
      { label: 'Dependency setup', href: '/docs/features/dependency-setup' },
    ],
  },
  {
    path: '/docs/features/registry',
    group: 'features',
    title: 'Image registry',
    lead: 'The pool builds each job image once for all your repositories and keeps it inside the controller. The next machine that needs the same image pulls it in minutes instead of building it for 15 to 36.',
    status: 'available',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'Without a registry, every machine builds its own job image, and two machines with the same stack build the same image twice. The registry keeps every built image once. The first machine that needs an image builds it and pushes it. The controller checks it and offers it to the others.',
          },
          {
            kind: 'list',
            items: [
              'Images are named by a content key. The same profile, stack files, architecture, base and pinned versions give the same key, so a branch with the same stack files reuses the default branch’s image.',
              'Machines pull by digest and refuse a mismatch.',
              'A pull-through mirror keeps upstream base images (Docker Hub, `ghcr.io`, `mcr.microsoft.com`, `quay.io` by default) on your network.',
              'Each image records its builds, pulls, layers and which repositories use it, so cleanup never deletes an image in use.',
              'Each new image is scanned for a bill of materials and known vulnerabilities by an idle Linux machine. A scan never blocks a pull.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Do nothing to start',
                text: 'When a job needs an image, the machine asks the controller first. It builds locally only when the registry does not have it.',
              },
              {
                title: 'Open the registry screens',
                text: 'The console shows what the registry holds, what it saved in the last 7 days (pulls, builds avoided, time saved) and what may go.',
              },
              {
                title: 'Set the budgets',
                text: 'There is one budget for standard images and one for custom images. Their sum cannot pass half the free disk of the registry folder’s volume.',
              },
              {
                title: 'Replace or roll back an image',
                text: 'A replace plan starts as a draft ("Nothing has changed yet."). Start moves each repository to the new image and asks machines to pull it. Roll back while the old image is still kept.',
              },
              {
                title: 'Clean up',
                text: 'A cleanup runs every Sunday at 03:00 local time, or when you press Clean up now. The registry goes read-only for pushes while it runs. Pulls keep working.',
              },
            ],
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              { name: 'Standard images budget', value: '40 GB (decimal)' },
              { name: 'Custom images budget', value: '30 GB (decimal)' },
              { name: 'Unused image', value: 'Recommended for deletion after 30 days' },
              {
                name: 'Keep an old image',
                value: '7 days after a replace, so you can roll back',
              },
              {
                name: 'Branch variant',
                value:
                  'Goes 7 days after its branch merged or was deleted, or 14 days unused',
              },
              {
                name: 'Staged or refused images',
                value: 'Removed at the next cleanup when older than 1 day',
              },
              {
                name: 'Registry token',
                value:
                  'Lasts 10 minutes; a machine may push only to its own staging name',
              },
              { name: 'Mirror tag re-check', value: '60 minutes by default' },
              { name: 'Pull records', value: 'Kept 30 days; daily totals 180 days' },
              {
                name: 'Image labels',
                value: 'Every image carries its profile, key, base and revision',
              },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'The registry is never public. It listens only on your private network address and refuses requests without a token. People use the console, never the registry address.',
              'It sends no telemetry, metrics or notifications anywhere.',
              'If the controller does not answer, the job waits and says so in its log. It does not build locally in that case.',
              'A push never delays the job that started it: the job starts on its local image at once and the push runs in the background.',
              'A pull that fails its digest check falls back to a local build and says so.',
              'crsp deletes alone only what you have already decided: replaced images after their rollback days, old branch variants and unreferenced layers. Everything else is a recommendation that waits for your yes.',
              'An image that a running job uses cannot be deleted, even after a yes.',
              'Tags are immutable: a second push to an existing tag is refused.',
              'If a mirror is over its budget it answers 503 and engines pull from upstream. It never evicts by itself: you wipe it.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'Re-checking a mirrored tag at the interval you set is built only in part: the setting is saved and sets the content lifetime, but the re-check itself is not complete.',
          },
        ],
      },
    ],
    next: [
      { label: 'Caches', href: '/docs/features/caches' },
      { label: 'Runners and isolation', href: '/docs/features/runners' },
      { label: 'Dependency setup', href: '/docs/features/dependency-setup' },
    ],
  },
  {
    path: '/docs/features/ci-run-insights',
    group: 'features',
    title: 'CI run insights',
    lead: 'The pool sees every job it runs and shows where the time of a run really goes: waiting, holding and running. It ranks what to fix next and says how.',
    status: 'available',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'Waiting usually costs more than testing. Jobs wait for a runner, hold a slot while a runner starts, and run for commits that a newer push already replaced. The pool measures this for every repository it watches, including jobs that other runners ran, and turns it into one list of things to do.',
          },
          {
            kind: 'list',
            items: [
              'Splits each job into wait (queued until it has a slot), hold (slot taken until the job starts) and run.',
              'Sizes the pool from measured demand and estimates the wait after adding one to four slots.',
              'Samples CPU and memory per job, so slot sizes come from real use.',
              'Finds superseded runs, duplicate runs on one commit, jobs that ran on after the first failure, and short jobs that wait long.',
              'Checks workflow files, reads test reports and finds slow, flaky, duplicated and assertion-free tests.',
              'Shows where each repository stands on the test guardrails, and writes a weekly digest to a local file.',
            ],
          },
          {
            kind: 'p',
            text: 'Every finding has a title in plain words, the fix in plain words, the evidence and an estimate of the minutes a week it would save. Findings are ranked by those minutes in one "Do next" list across repositories.',
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Open the insights screens',
                text: 'The Charts area shows the Do next list. Each screen shows the findings that belong to it. The Overview shows only a count and a link.',
              },
              {
                title: 'Read a finding',
                text: 'A finding names what is wrong, the fix, the evidence and the estimated minutes saved. If the fix is in a workflow file, it says what to change there.',
              },
              {
                title: 'Act on a setup finding',
                text: 'A finding that changes the pool, such as the slots of a machine, a repository’s parallel limit or a light slot for short jobs, offers an action: a plan you review, the work, then Done. Nothing starts by itself.',
              },
              {
                title: 'Hide one you have decided to keep',
                text: 'An admin can hide an open finding. It comes back after 7 days if it is still true.',
              },
            ],
          },
          {
            kind: 'p',
            text: 'Test reports are read in these formats: JUnit XML (also cargo nextest and pytest), Playwright JSON, vitest JSON, `go test -json`, cargo libtest JSON and dotnet TRX. A run has to upload its report as an artifact for the pool to read it.',
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              {
                name: 'Analysis window',
                value: 'Last 7 days; 14 days for flaky tests; 28 days for trends',
              },
              { name: 'Passes', value: 'After each CI run and on a 15 minute timer' },
              { name: 'Keep CI data', value: 'On by default, 30 days (7 to 365)' },
              { name: 'Size cap per repository', value: '1024 MiB (64 to 20480)' },
              { name: 'Parsed test results', value: 'Kept 90 days (14 to 400)' },
              { name: 'Resource samples', value: 'Kept 7 days (1 to 30)' },
              {
                name: 'Hold flag',
                value:
                  'A hold over 2 minutes is flagged with its reason (30 to 900 seconds)',
              },
              {
                name: 'Pool size finding',
                value:
                  'When the p95 wait is over 2 minutes and one more slot would cut it by at least 30%',
              },
              {
                name: 'Test limits for slow tests',
                value: 'Unit 10 s, integration 60 s, end-to-end 2 minutes',
              },
              {
                name: 'Weekly digest',
                value:
                  'Every Monday at 08:00 (Europe/Lisbon), top 3 findings, a local file that is never sent',
              },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'Insights never change the pool by themselves. A finding that changes the setup is an action you review and start.',
              'Logs and reports pass through the redactor before they are stored. Secrets, environment values, actor emails and commit messages are never stored.',
              'Everything stays on your machines, in the controller’s data folder.',
              'Minutes saved are an estimate, rounded to whole minutes and labelled as one.',
              'A finding is resolved when its condition no longer appears over a full window. Nothing closes one by hand.',
              'Static scanning of test source is out of scope: a test counts as having no assertions only when its report format says so.',
              'The Job page shows who ran a job (your runner, another runner or a hosted one), its steps, and re-reads a job that looks stale, so a finished job does not stay "queued".',
              'The digest is a draft. Nothing sends it.',
            ],
          },
        ],
      },
    ],
    next: [
      { label: 'Scheduling and the load budget', href: '/docs/features/scheduling' },
      { label: 'Observability', href: '/docs/features/observability' },
      { label: 'Doctor', href: '/docs/features/doctor' },
    ],
  },
  {
    path: '/docs/features/observability',
    group: 'features',
    title: 'Observability',
    lead: 'See what the pool is doing right now, what it did, and who changed it: a live queue and load view, a job history, minutes saved, an audit log and an optional metrics export.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'list',
            items: [
              'A live view of every queued job, every running job and every machine’s memory, CPU and slots, pushed to the console as it changes.',
              'Every queued job carries one reason for waiting: no free slot, load over budget, no online runner with the labels, repository parallel limit, machine drained, load not measured, or unknown.',
              'A job history with one row per job attempt: where it ran, how long it waited, how long it ran and how it ended.',
              'A forecast of how long a job or run will take, from the last 30 successful runs of the same job.',
              'Minutes and money saved against GitHub-hosted runners.',
              'An append-only audit log of every change, written in the same transaction as the change.',
              'Searchable runner setup logs and agent logs, structured log files and crash files.',
            ],
          },
          {
            kind: 'p',
            text: 'Nothing is sent anywhere else. Jobs, logs and audit rows stay in the controller’s own databases.',
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Watch the pool',
                text: 'The Overview and the running-jobs strip read one live stream. A console that reconnects gets what it missed, or a fresh snapshot.',
              },
              {
                title: 'Look back',
                text: 'The Jobs screens list runs and jobs, newest first, filtered by repository, machine, backend and result. Export the filtered list to CSV. In a terminal, run `crsp history --json`.',
              },
              {
                title: 'Read the savings',
                text: 'Analytics, Savings shows minutes and money saved today, over 7 days, over 30 days or over a range you choose, by repository, system and machine.',
              },
              {
                title: 'Check who changed what',
                text: 'Settings, Audit log lists changes newest first and filters by who, action, target and time. In a terminal, run `crsp audit --json`.',
              },
              {
                title: 'Turn on the metrics export if you want one',
                text: 'In Settings, turn on the Prometheus page, the OpenTelemetry push, or both. Both carry the same metrics. The console gives a ready `prometheus.yml` block.',
              },
            ],
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              { name: 'Load sample', value: 'Every 2 seconds on each machine' },
              { name: 'Job rows', value: 'Kept 90 days' },
              { name: 'Step rows', value: 'Kept 30 days' },
              { name: 'Daily summaries', value: 'Kept 400 days' },
              {
                name: 'Forecast',
                value:
                  'The last 30 successful attempts of the job, no older than 90 days, with at least 5 samples',
              },
              {
                name: 'Metrics export',
                value:
                  'Off by default. Prometheus page on `127.0.0.1`, port 9464 unless changed',
              },
              {
                name: 'OpenTelemetry push',
                value: 'Every 60 seconds by default (10 to 3600)',
              },
              { name: 'Retention job', value: 'Runs every hour' },
            ],
          },
          {
            kind: 'p',
            text: 'Minutes saved counts each job’s run time rounded up to the next whole minute, the way GitHub bills hosted jobs. Money saved is those minutes times the rate of the matching hosted runner. You can change every rate in Settings and reset them to the shipped table. Jobs in public repositories count their minutes but save no money, because hosted runners are free there.',
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'A duration is never negative. A missing or impossible time shows as unknown, never as 0.',
              'A finished history row never changes and is never fetched again from GitHub.',
              'If the audit row cannot be written, the change is rolled back and refused.',
              'Each audit row stores the hash of the row before it, and the doctor checks the chain and names the first broken row.',
              'No screen, command or API edits or deletes an audit row. Only the retention job removes old ones, and it writes its own audit row.',
              'An agent that cannot reach the controller buffers its log lines on disk and sends them when it reconnects. When the buffer is full, the oldest go first and one line says how many.',
              'A crash writes a crash file with the version, system and stack. The next start shows one notice and hands it to the doctor.',
              'The Prometheus page serves only `/metrics`, never the console or the API. A key, if you ask for one, lives in the operating system’s secret store and is shown once.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'Running one workflow on the pool and on a hosted runner side by side, the fallback reason next to each hosted-fallback run, the commit view screen, and a command for the savings report are not built. The stale marker on job lists is not filled in yet.',
          },
        ],
      },
    ],
    next: [
      { label: 'CI run insights', href: '/docs/features/ci-run-insights' },
      { label: 'Doctor', href: '/docs/features/doctor' },
      { label: 'Web console', href: '/docs/features/web-console' },
    ],
  },
  {
    path: '/docs/features/doctor',
    group: 'features',
    title: 'Doctor',
    lead: 'The doctor checks that the whole pool is healthy and gives the steps to fix each problem. It only reads. It never changes anything.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'A self-hosted pool fails in quiet ways. A machine goes offline, a runner loses a label, a hook points at the wrong file, a repository variable is unset. Jobs then queue for ever, or run on hosted runners and use minutes. The doctor looks for these.',
          },
          {
            kind: 'list',
            items: [
              'Machines: agent online, fresh load figures, load within budget, free disk, container engine.',
              'Runners: registered on GitHub and online, service running, job hooks present and usable, one listener per runner, leftovers that no controller owns.',
              'The GitHub App: installed, not suspended, every permission granted, an installation token can be made, the rate limit not nearly used.',
              'Repository variables: `CRSP_RUNS_ON_*` set and equal to what the pool would write.',
              'Workflows: every job’s `runs-on`, and checks for timeouts, retries, matrix axes, step order, caches and slow tests on pull requests.',
              'Caches, tools and the hosted fallback.',
            ],
          },
          {
            kind: 'p',
            text: 'Each problem is a finding with a severity, a detail and a fix: words, and a command or a console link where one exists.',
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Run it from the console',
                text: 'Open the Doctor screen and start a run. Findings appear live and can be filtered by severity, group and machine.',
              },
              {
                title: 'Or run it from a terminal',
                text: 'The command prints the findings worst first, one block per finding with its fix. Narrow it by machine, repository or check.',
                commands: [
                  {
                    os: 'linux',
                    label: 'Linux',
                    prompt: '$',
                    lines: [
                      'crsp doctor',
                      'crsp doctor --machine build-01',
                      'crsp doctor --repo acme/api',
                      'crsp doctor --json',
                    ],
                  },
                ],
              },
              {
                title: 'Follow the fix',
                text: 'Each finding says what to do. A check that needs admin rights on a machine says so and how to run it there.',
              },
            ],
          },
          {
            kind: 'table',
            caption: 'Severities, best to worst',
            head: ['Severity', 'Meaning'],
            rows: [
              ['ok', 'The check passed'],
              ['info', 'Something to know. No action needed'],
              ['skip', 'Not checked, with the reason'],
              ['warn', 'Needs attention'],
              ['fail', 'Broken'],
            ],
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              {
                name: 'Full run',
                value: 'Every 30 minutes, at start, and when an agent connects',
              },
              {
                name: 'Quick run',
                value:
                  'Every 60 seconds: machine online, fresh load, disk and runner registered',
              },
              {
                name: 'Concurrent runs',
                value: 'One per scope. A second request joins the running one',
              },
              {
                name: 'Restore drill warning',
                value: 'When no backup drill has passed in 90 days',
              },
              {
                name: 'Runner version pin',
                value: 'Warns when the pin is behind GitHub’s newest runner',
              },
              {
                name: 'Timers',
                value:
                  'Reports that job and run timers only observe until you turn on Enforce',
              },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'A check that cannot run (a timeout, an unreachable agent, GitHub down, missing rights) says "skip" with the reason. It never says "ok".',
              'A check that crashes is a `fail` that says so. The other checks still run.',
              'The doctor never writes to GitHub, a machine or a runner. A finding that can be fixed from the console, such as removing a runner leftover, asks for a yes first.',
              'When a runner folder is locked to the runner’s account, the checks that need it are skipped and say that an administrator must run them on that machine.',
              'A job waiting because no machine is up for its system is `info`, not a failure: waiting costs nothing. A repository whose jobs run on hosted runners through the fallback is a `warn`, because GitHub may bill those minutes.',
              'New findings feed [Notifications](/docs/features/notifications). A finding that stays the same sends nothing.',
              'The doctor does not check an unbuilt part of the product. Checks for a feature appear when the feature exists.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'Running the machine checks without the controller (`crsp doctor --local`), the backend isolation checks, the runner version check, and sending a notification for each opened or resolved finding are not built. Some checks are written and tested but not yet registered in the running controller, such as the container and virtual machine checks.',
          },
        ],
      },
    ],
    next: [
      { label: 'Notifications', href: '/docs/features/notifications' },
      { label: 'Observability', href: '/docs/features/observability' },
      { label: 'Command line', href: '/docs/features/cli' },
    ],
  },
  {
    path: '/docs/features/notifications',
    group: 'features',
    title: 'Notifications',
    lead: 'The pool tells you when something needs you: a machine offline, a job waiting too long, a disk nearly full, a problem found, an update ready. It tells you once per change, by signed webhook or email.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'A self-hosted pool fails quietly. A machine sleeps or a disk fills, and jobs queue for hours before anyone opens the console. Notifications reach you without it.',
          },
          {
            kind: 'list',
            items: [
              'Events: a machine went offline, a job has waited too long, a disk is nearly full, a runner version is old, the doctor found a problem, an update is available.',
              'Each event has a state, firing or resolved. Only a change of state makes a notice, so a fact that repeats makes nothing.',
              'Channels: a signed webhook to your own tools, or email. A desktop notice from the tray is planned.',
              'Each user picks the lowest severity they get for doctor findings.',
              'The console lists every notice of the last 30 days with its deliveries and results.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Open Settings, Notifications',
                text: 'Add a channel: your email address, or a webhook. Choose its events and its lowest severity. The default lowest severity is warning.',
              },
              {
                title: 'Press Send test',
                text: 'A test travels the real path, signing included, and is marked as a test in its body and headers. It answers with the result of the first try: delivered, or what failed and why. One test per channel every 10 seconds.',
              },
              {
                title: 'Set the thresholds',
                text: 'The owner and admins set the pool-wide thresholds: the offline grace time, how many minutes a waiting job may wait, and the disk percentage. Viewers cannot change them.',
              },
              {
                title: 'Check the notices list',
                text: 'The Notices page shows what was sent, to which channel, and whether it arrived.',
              },
            ],
          },
          {
            kind: 'p',
            text: 'A webhook is pool-wide. Only the owner and admins add, edit, remove or test one. Each webhook carries its own filter of event types and lowest severity.',
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              {
                name: 'Webhook address',
                value: 'HTTPS only. Redirects are never followed',
              },
              {
                name: 'Webhook body',
                value:
                  'JSON POST: schema version, event id, delivery id, type, subject, state, tone, time, a plain-English summary and a console link. No secret',
              },
              {
                name: 'Signature',
                value:
                  'HMAC-SHA256 over the timestamp and the body. The delivery id is the same on every retry',
              },
              {
                name: 'Webhook rate',
                value:
                  'At most 60 deliveries a minute. The rest wait in the queue; none are dropped',
              },
              {
                name: 'Personal channels',
                value:
                  'At most 20 notices an hour (up to 200); the rest become one summary',
              },
              {
                name: 'Grouping',
                value:
                  'Five or more notices of one type within 60 seconds are sent as one grouped notice',
              },
              {
                name: 'Flap window',
                value: '10 minutes: a key that fires again within it makes no new notice',
              },
              {
                name: 'Retries',
                value:
                  'After about 30 s, 2 min, 10 min, 30 min, 1 h and 2 h; a delivery times out after 10 s',
              },
              { name: 'History', value: '30 days' },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'A machine restarting for an update with a drain makes no notice, because a grace time applies before "offline" fires.',
              'Three failed deliveries in a row to one webhook raise a warning finding for that endpoint, and the console shows the endpoint as failing with its last error.',
              'A webhook secret is kept in the operating system’s secret store. It is write-only: you replace it by writing a new one.',
              'Your receiver should reject a timestamp older than 5 minutes.',
              'Email is sent from a background worker, never inside a request. A permanent error from the mail server is final. Anything else is retried.',
              'Every signed-in user sees every machine, so a notice about a machine is not hidden from anyone. Per-repository view rights are not in the console yet.',
              'A viewer does not see webhooks, because a webhook address can carry a token.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'Desktop notices from the tray (and a desktop Send test), email through a mail provider with bounce handling and address confirmation (email goes by plain SMTP today), per-event switches with defaults by role, a form for the thresholds, the `crsp notify` command and a Rotate action for webhook secrets are not built.',
          },
        ],
      },
    ],
    next: [
      { label: 'Doctor', href: '/docs/features/doctor' },
      { label: 'Tray', href: '/docs/features/tray' },
      { label: 'Observability', href: '/docs/features/observability' },
    ],
  },
  {
    path: '/docs/features/tray',
    group: 'features',
    title: 'Tray',
    lead: 'A small icon on each desktop machine shows what the pool is doing there, opens the console already signed in, and lets the person at the machine pause it.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'The controller and the agent run as background services, which cannot draw on the desktop. The tray is the part that does. It runs on Windows, macOS and Linux desktops, starts at login, and runs once per logon session.',
          },
          {
            kind: 'list',
            items: [
              'Shows the state of the local service in words, with the number of running jobs and runners. The icon is always the same disc; only its colour changes, and the words always say the state.',
              'Opens the console in your browser, signed in through a one-time link, so you do not type a URL or sign in again.',
              'Shows the version, whether it is up to date, and looks for updates.',
              'Sets this machine’s mode (Automatic or Always) and pauses it: for one hour, or until you resume.',
              'Restarts the service. When the service has stopped, it says so, shows the exit code and opens the log folder.',
              'Opens the pool’s GitHub page.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Find the icon',
                text: 'The installer on a desktop machine adds the tray to start at login. A headless Linux machine gets no tray.',
              },
              {
                title: 'Pick Open console',
                text: 'The console opens in your browser and signs you in. The first time, you sign in with GitHub once and the pool remembers which GitHub user belongs to this account on this machine.',
              },
              {
                title: 'Pause when you need the machine',
                text: 'Choose Pause, then "for 1 hour" or "until I resume". Running jobs finish. No new job starts here until the pause ends. Choose "Resume now" to end it.',
              },
              {
                title: 'Restart or update',
                text: 'Restart the service and any update that needs your yes open the console at a Review step. It names each job running on this machine and asks for the yes. Nothing happens without it.',
              },
            ],
          },
          {
            kind: 'commands',
            commands: [
              {
                os: 'linux',
                label: 'Linux',
                prompt: '$',
                lines: ['crsp open', 'crsp open --print'],
              },
            ],
          },
          {
            kind: 'p',
            text: 'On a headless Linux machine, or on a desktop with no tray area, `crsp open` prints the same one-time link. The link works once and expires after 60 seconds.',
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              {
                name: 'Status refresh',
                value:
                  'Every 5 seconds; the icon, tooltip and menu change within 10 seconds',
              },
              { name: 'Pause options', value: 'For 1 hour, or until you resume' },
              {
                name: 'Mode',
                value:
                  'Automatic or Always (the same setting as in the console and the CLI)',
              },
              {
                name: 'Autostart',
                value:
                  'A per-user entry: a Run key on Windows, a LaunchAgent on macOS, an autostart file on Linux',
              },
              {
                name: 'Local channel',
                value:
                  'A named pipe on Windows, a Unix socket on Linux and macOS. Only this machine can reach it',
              },
              {
                name: 'Updates',
                value:
                  'Automatic updates can be switched off in Settings, Updates, or with `crsp update auto on|off`',
              },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'Quit closes only the tray. It never stops the service or a job.',
              'The tray only notifies. It never shows a yes or no box of its own. Questions are asked in the console.',
              'A pause from the tray holds in every mode, also Always.',
              'The tray never talks to GitHub or opens a network port. It asks the local service.',
              'A restart or an update drains the machine first and never stops a running job. It checks once more that nothing runs right before it installs.',
              'On Windows an update waits while another installer is running.',
              'On Linux, stock GNOME has no tray area. The tray shows one notice that names `crsp open` and the AppIndicator extension, then exits.',
              'A second tray in the same session exits at once. A tray in another session, for example after fast user switching, runs on its own.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'Desktop notices from the tray (a machine offline, a job waiting, a disk nearly full) and a click that opens the console at that notice are not built. The console list of which GitHub user is bound to which machine account, with a Remove action, is not built either.',
          },
        ],
      },
    ],
    next: [
      { label: 'Machines', href: '/docs/features/machines' },
      { label: 'Notifications', href: '/docs/features/notifications' },
      { label: 'Install, update and backup', href: '/docs/features/operations' },
    ],
  },
  {
    path: '/docs/features/web-console',
    group: 'features',
    title: 'Web console',
    lead: 'The controller serves a keyboard-first console on your network. You set the pool up in it, watch jobs and machines live, and change anything, with a question first when something would be removed.',
    status: 'available',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'The console is the one place that shows what runs where, why a job waits and what to fix. It is served by the controller from the same binary as the API, and every screen reads one live event stream.',
          },
          {
            kind: 'table',
            caption: 'The areas of the console',
            head: ['Area', 'What it holds'],
            rows: [
              [
                'Overview',
                'The pool at a glance: running, starting, queued, and jobs with no runner that fits',
              ],
              [
                'Setup',
                'Configuration only: repositories, machines, runners, images and caches',
              ],
              [
                'Pool',
                'What runs now: live jobs, runs, machine health and a timeline per slot',
              ],
              ['Doctor', 'Findings with their fixes. It opens on what needs you'],
              ['Analytics', 'Suggestions, charts and savings'],
              [
                'Settings',
                'Users and roles, budgets, notifications, updates, appearance, retention, backups, audit log and config export',
              ],
              ['Help', 'Short sections on how the pool decides'],
            ],
          },
          {
            kind: 'list',
            items: [
              'A command palette (`Ctrl+K`, or `Cmd+K` on macOS) finds areas, items by name and commands, and lists only what your role allows.',
              'Keys for moving through lists: `/` to search, `j` and `k` or the arrow keys, `Enter`, and `?` for help. They do nothing while you type in a field.',
              'Twelve themes: six colour themes and six terminal palettes, each dark or light. The console keeps your choice.',
              'Roles: the owner does everything, admins change the pool, viewers read everything that holds no secret.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Open it',
                text: 'On the controller machine, open `http://127.0.0.1:8460`. From another machine, open `https://pool.lan:8460`. The tray’s Open item and `crsp open` give you a signed-in link.',
              },
              {
                title: 'Follow the first-run checklist',
                text: 'Connect GitHub (the wizard creates your own GitHub App), add the first machine, and turn the pool on for the first repository. A wizard opens only when the one before it is done, and the checklist stays on screen until all three are done.',
              },
              {
                title: 'Sign in with GitHub',
                text: 'The first person to sign in becomes the owner. Later users get in only when the owner has added their GitHub login.',
              },
              {
                title: 'Work from the Overview',
                text: 'A live stream keeps every screen current. If it drops, the console keeps the last data with its age, says "Live updates paused" and reconnects.',
              },
            ],
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              { name: 'Console port', value: '8460 (changeable in the config)' },
              {
                name: 'Loopback',
                value:
                  'Plain HTTP on 127.0.0.1 and ::1, so the default address needs no certificate warning',
              },
              {
                name: 'Other addresses',
                value: 'HTTPS, with a certificate the controller makes',
              },
              { name: 'Command palette', value: '`Ctrl+K` or `Cmd+K`' },
              {
                name: 'Done list',
                value: '25 rows at a time, up to 100 per page; history kept 90 days',
              },
              { name: 'Charts', value: 'Last 14 days, switchable to 7 or 30' },
              { name: 'Join code', value: 'One-time, 15 minutes' },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'Every destructive action (delete a runner, remove a machine, wipe a cache, turn the pool off, remove a user, a drain, a rebuild, an update) first shows a card that names each item that goes and each running job it waits for. Nothing changes until you say yes.',
              'Wizards show their real progress, can be stopped where the job can stop, and say at Done what was done and what is left. Reloading the page shows the stored outcome, not the plan.',
              'If your session ends, the console shows a dialog over the page and keeps your unsaved input. After you sign in again it returns to the same page.',
              'A GitHub user who is not on the user list sees a no-access page and receives no data.',
              'There is always exactly one owner. The owner cannot remove themselves or lose the role.',
              'While the service restarts, for example for an update, the console says "The service is restarting, back in a moment."',
              'The console loads nothing from other websites. Every date, number and size comes from one formatter.',
              'An edit screen warns you about unsaved changes before you leave.',
            ],
          },
        ],
      },
    ],
    next: [
      { label: 'GitHub integration', href: '/docs/features/github-integration' },
      { label: 'Observability', href: '/docs/features/observability' },
      { label: 'Command line', href: '/docs/features/cli' },
    ],
  },
  {
    path: '/docs/features/dependency-setup',
    group: 'features',
    title: 'Dependency setup',
    lead: 'When a machine lacks what a runner needs, such as a container engine, the console names what is missing, asks for your consent, installs it, checks it and gets the machine ready, without a terminal.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'The pool detects a missing container engine and, once an engine answers, makes the job images and the pool container by itself. This feature closes the gap before that point: getting the engine onto the machine.',
          },
          {
            kind: 'list',
            items: [
              'Detects by need. A Linux container runner needs a container engine. A Linux runner on a Windows machine needs WSL2 and then an engine. A Windows runner on Windows, or a macOS runner on macOS, needs nothing beyond the pool.',
              'Explains what is missing, why, what will be installed and how to undo it, before anything changes.',
              'Installs only pinned downloads, and checks their SHA-256 before running them. An unknown item is refused.',
              'Verifies the result, then prepares the base job image and the persistent pool container where they apply.',
              'Running it again on a machine that is already ready changes nothing.',
            ],
          },
          {
            kind: 'table',
            caption: 'What the pool can install, by system',
            head: ['System', 'Installs'],
            rows: [
              ['Windows', 'Docker in WSL2'],
              ['Linux', 'Docker Engine on Ubuntu, Debian, Fedora and the Red Hat family'],
              [
                'macOS',
                'Docker Desktop through Homebrew, after you tick its licence note',
              ],
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Open "Get this machine ready"',
                text: 'The wizard opens from Add runners, Add machine and Setup. Setup shows it for every online machine in the pool that has no container engine. An offline machine gets none.',
              },
              {
                title: 'Review',
                text: 'The Review step is your consent. Nothing runs without it, and the consent is written to the audit log. Docker Desktop is offered only with its licence note and a tick from you.',
              },
              {
                title: 'Watch it work',
                text: 'The wizard shows the real command lines, the download progress and the result.',
              },
              {
                title: 'Restart if asked',
                text: 'A restart is your choice. It asks first and is refused while a job runs. The job is stored and resumes when the agent is back.',
              },
            ],
          },
          {
            kind: 'p',
            text: 'For a controller with no internet access, the controller can keep the downloads itself. Fetch or import a file once and machines get it from the controller, with the same SHA-256 check.',
          },
          {
            kind: 'commands',
            commands: [
              {
                os: 'linux',
                label: 'Linux',
                prompt: '$',
                lines: [
                  'crsp dependencies',
                  'crsp dependencies fetch ID',
                  'crsp dependencies import ID FILE',
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              {
                name: 'Download store',
                value: 'The `dependencies/` folder in the controller’s data folder',
              },
              {
                name: 'Imported file',
                value: 'At most 2 GiB, checked against its SHA-256',
              },
              {
                name: 'Docker Desktop on a Mac',
                value: 'The wizard waits up to 4 minutes for the engine to answer',
              },
              { name: 'Role', value: 'Admins change the store. Viewers see state only' },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'A stopped Docker Desktop, or a stopped Docker in the pool’s WSL distribution, is started for you. No install and no licence tick are needed.',
              'On a Mac, you may have to approve one system prompt.',
              'Other Linux families, and a Mac without Homebrew, get manual steps ("Do it myself") instead of an install.',
              'The pool never accepts a licence for you, and it never changes a Docker Desktop setting that it does not own.',
              'Unofficial Docker packages that conflict are not removed. The install is refused and names them.',
              'The install steps were tested against fakes and in CI. They have not yet been run on real Windows, macOS and Linux machines, so check the result on your first machine.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned',
            text: 'Docker Desktop on Windows is not pinned in this release, so the wizard offers manual steps. Installs that use a package manager (Docker Engine by apt or dnf, Docker in WSL2, WSL2 itself) cannot yet take their files from the controller, so they need the machine’s own network. Offering the wizard right after a machine joins over SSH is not built.',
          },
        ],
      },
    ],
    next: [
      { label: 'Runners and isolation', href: '/docs/features/runners' },
      { label: 'Machines', href: '/docs/features/machines' },
      { label: 'Requirements', href: '/docs/guides/requirements' },
    ],
  },
  {
    path: '/docs/features/debug-access',
    group: 'features',
    title: 'Debug access',
    lead: 'Open a terminal in the browser inside a running job’s own container or virtual machine, to see what a failed job left behind. Nothing is open by default, and every session is recorded.',
    status: 'partly',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'p',
            text: 'A job sometimes fails only on the pool: a missing library, a wrong path, a full disk. Without a shell you read the log, edit the workflow, push and wait for a full run, again and again. A debug session lets an admin look inside the job instead.',
          },
          {
            kind: 'list',
            items: [
              'A terminal in the console, inside the job’s own environment, with the job’s files in front of you.',
              'Off for every repository until an admin or the owner switches it on for that repository.',
              'The shell never gets the job’s secrets, the runner credential, the agent’s key or any other job’s data.',
              'A session ends by itself at a time limit or when idle, and every session is written to the audit log with who, when and why.',
              'A failed job can be held for a few minutes so you can look at what it left behind.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How to use it',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Switch it on for a repository',
                text: 'An admin or the owner turns on Debug access in the repository’s settings. You can narrow it to the owner only, allow it on persistent runners, and turn on holding failed jobs.',
              },
              {
                title: 'Press Debug on the job',
                text: 'Do it on a running job, or on a failed job that was held. The console checks the switch, your role, whether the repository is public or the job comes from a fork, and whether the environment can be entered safely. The first failure stops it and says why.',
              },
              {
                title: 'Give a reason',
                text: 'Type a reason of 3 to 200 characters. It goes into the session record and the audit log.',
              },
              {
                title: 'Use the shell, then end it',
                text: 'Press End, or let it end by itself. The transcript is kept for 30 days for admins and the owner.',
              },
            ],
          },
          { kind: 'p', text: 'The same works from a terminal with `crsp debug`.' },
        ],
      },
      {
        id: 'settings',
        title: 'Settings and limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              {
                name: 'Default',
                value: 'Off for every repository, including new and restored ones',
              },
              {
                name: 'Who may open',
                value: 'The owner and admins who can see the repository',
              },
              {
                name: 'Session limit',
                value: '30 minutes by default, up to 120 per repository',
              },
              { name: 'Idle limit', value: '10 minutes by default (1 to 60)' },
              {
                name: 'Extension',
                value: 'Once, by 15 minutes, never past 120 minutes in all',
              },
              {
                name: 'Open sessions',
                value: 'At most 2 per user and 1 per job (setting, at most 2)',
              },
              {
                name: 'Hold failed jobs',
                value:
                  'Off by default; 0 to 30 minutes; at most 2 held environments per machine',
              },
              {
                name: 'Transcript',
                value: 'Kept 30 days, cleaned by the redactor before it is stored',
              },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'A session is refused on a public repository and on a job from a fork pull request.',
              'A session opens only into the environment of one job, never on the host. If a container is shared with another job of the same repository that is still running, it is refused and names the other job.',
              'A persistent runner keeps files between jobs. A session on one is refused unless the repository allows it, and the panel warns you first.',
              'The shell runs as a separate, non-admin identity. It can see the job’s files and its processes’ output, not its secrets. A step of the same job still holds its secrets in its own memory, so anyone with write access to the repository’s workflows can already read them.',
              'The agent ends a session at its limit even if the controller is gone.',
              'The owner has a kill switch that ends every open session and refuses new ones. An admin can end any single session.',
              'No port is opened on the host, and no SSH server or WinRM is needed.',
              'Opening a session notifies the owner and admins.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Planned: opening a session does not work yet',
            text: 'The policy, the limits, the audit rows, the repository settings, the API and the console card are built. No agent can enter a job’s environment yet, so every attempt to open a session is refused with "This machine cannot open debug sessions yet." and recorded. The terminal itself, the agent side for each system, holding failed jobs, the notifications and the `crsp debug` command are planned. The macOS rows have not run on a real Mac.',
          },
        ],
      },
    ],
    next: [
      { label: 'Runners and isolation', href: '/docs/features/runners' },
      { label: 'Observability', href: '/docs/features/observability' },
    ],
  },
  {
    path: '/docs/features/aws-overflow',
    group: 'features',
    title: 'AWS overflow',
    lead: 'Planned: when your machines are full or off, the pool starts a fresh runner in your own AWS account for one job, and makes sure it is gone afterwards, inside caps you set.',
    status: 'planned',
    sections: [
      {
        id: 'what',
        title: 'What it does',
        blocks: [
          {
            kind: 'note',
            tone: 'planned',
            title: 'Not built yet',
            text: 'This page describes what is planned. No part of it is built. Today, overflow goes to GitHub-hosted runners, with a cap in minutes.',
          },
          {
            kind: 'p',
            text: 'A queued job that no machine of yours can take within a grace time goes to your AWS account. The pool starts one EC2 instance for that one job, gives it a single-use GitHub runner configuration, and ends it after the job.',
          },
          {
            kind: 'list',
            items: [
              'The instance is in your own AWS account. The project has no AWS account and no server.',
              'No AWS access key is stored. The pool makes its own small certificate authority, you register it in AWS with one CloudFormation stack, and the pool trades signed requests for credentials that last 1 hour (AWS IAM Roles Anywhere).',
              'The AWS role can only start, stop and end instances that carry this controller’s tag, in the region and with the instance types you chose.',
              'It works from a Windows, Linux or macOS controller.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: 'How it is planned to work',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                title: 'Connect AWS, once',
                text: 'A wizard in the console writes a CloudFormation file with every value filled in. You upload it in the AWS console, tick AWS’s own IAM box and press Create stack. You paste one connection string back into the console.',
              },
              {
                title: 'Test the connection',
                text: 'Seven checks run in order, each with a plain-words result. An optional test job on AWS costs a few cents and says so first.',
              },
              {
                title: 'Choose a repository’s fallback',
                text: 'Pick "Run on crsp AWS runners" for a repository, in Settings, Repositories, Cloud overflow, beside the GitHub-hosted option.',
              },
              {
                title: 'Set the caps',
                text: 'Set how many runners may run at once, the longest job and a monthly limit in dollars.',
              },
            ],
          },
        ],
      },
      {
        id: 'settings',
        title: 'Planned limits',
        blocks: [
          {
            kind: 'facts',
            rows: [
              {
                name: 'Credentials',
                value:
                  'In memory only, 1 hour, fetched again about 5 minutes before they expire',
              },
              {
                name: 'One job, one instance',
                value:
                  'Each instance gets a single-use runner configuration and shuts down after its job',
              },
              {
                name: 'Pool caps first',
                value:
                  'Runners at once, the longest job and a monthly limit in money, checked before every launch',
              },
              {
                name: 'AWS Budget last',
                value:
                  'A monthly budget in your account filtered by the controller’s tag',
              },
              {
                name: 'Cleanup sweep',
                value:
                  'At start and every 5 minutes: ends tagged instances past their time or unknown to the pool',
              },
              {
                name: 'Network',
                value:
                  'One new VPC and subnet, and a security group with no inbound rule',
              },
              {
                name: 'Account ceiling',
                value:
                  'The page shows your region’s vCPU quota and refuses caps that cannot fit',
              },
            ],
          },
        ],
      },
      {
        id: 'good',
        title: 'Good to know',
        blocks: [
          {
            kind: 'list',
            items: [
              'The pool never holds an AWS credential stronger than its own role. You see AWS’s own list of what the stack will create.',
              'Disconnect stops new launches, deletes the keys and shows the one AWS link that deletes the stack.',
              'If a computer is lost, delete the stack or disable the trust anchor in AWS. Whoever holds the key gets only the tag-scoped role, within your caps.',
              'The runner configuration is handed to the instance in its user data. Anyone with the matching read right in your account can read it, which is accepted because it works for one job only.',
              'Where Roles Anywhere is blocked by an AWS Organizations policy, an access key option is planned, marked as less safe.',
              'Some AWS facts in the plan still have to be checked against AWS’s live pages before it is built.',
            ],
          },
          {
            kind: 'note',
            tone: 'planned',
            title: 'Where overflow works today',
            text: 'You can already send overflow to GitHub-hosted runners with a cap in minutes per repository, a total cap and a monthly budget in dollars. The route for `aws_ec2` exists, but the pool does not start machines in AWS yet. See [GitHub integration](/docs/features/github-integration) and [Where jobs run](/docs/guides/where-jobs-run).',
          },
        ],
      },
    ],
    next: [
      { label: 'Where jobs run', href: '/docs/guides/where-jobs-run' },
      { label: 'GitHub integration', href: '/docs/features/github-integration' },
    ],
  },
];
