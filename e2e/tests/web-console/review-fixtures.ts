// Review fixtures: the endpoints the console calls that the base mock does not answer, with populated rows, so every
// screen shows data and not only its error state. `reviewApi(mock)` adds them; `installReview` also makes the live
// event stream connect (the catch-all route of Mock.install would answer /api/v1/events with 404).
import type { Page } from '@playwright/test';
import { overview, type Mock } from './fixtures';

const day = (d: number, hh: number, mm = 0) =>
  `2026-11-${String(d).padStart(2, '0')}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`;

const delivery = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  channel: 'Team chat',
  kind: 'webhook',
  target: 'hooks.example.com',
  status: 'delivered',
  attempt: 1,
  ...over,
});

const notice = (n: number, over: Record<string, unknown>) => ({
  id: `ntc_${n}`,
  flaps: 0,
  deliveries: [],
  ...over,
});

const notices = () => [
  notice(8, {
    type: 'machine.offline',
    subject_kind: 'machine',
    subject_id: 'm1',
    subject: 'build-1',
    state: 'firing',
    tone: 'problem',
    summary: 'build-1 stopped answering at 08:12 UTC.',
    link: '/pool/machines/m1',
    flaps: 2,
    at: day(28, 8, 12),
    deliveries: [
      delivery('dlv_8a', {
        status: 'failed',
        attempt: 4,
        last_error: 'hooks.example.com answered HTTP 503.',
      }),
      delivery('dlv_8b', {
        channel: 'My desktop',
        kind: 'desktop',
        target: 'octo',
      }),
    ],
  }),
  notice(7, {
    type: 'disk.low',
    subject_kind: 'machine',
    subject_id: 'm1',
    subject: 'build-1',
    state: 'firing',
    tone: 'needs_you',
    severity: 'warning',
    summary: 'The Docker volume of build-1 has 25% free and is filling in about 12 days.',
    link: '/pool/machines/m1',
    at: day(27, 16, 40),
    deliveries: [
      delivery('dlv_7a', {
        channel: 'Ops mail',
        kind: 'email',
        target: 'ops@example.com',
      }),
    ],
  }),
  notice(6, {
    type: 'job.waiting',
    subject_kind: 'job',
    subject_id: '1',
    subject: 'octo/app e2e',
    state: 'firing',
    tone: 'needs_you',
    summary: 'A job has waited 18 minutes for a free slot.',
    link: '/pool/jobs/1',
    at: day(26, 11, 5),
    deliveries: [
      delivery('dlv_6a', {
        status: 'queued',
        attempt: 2,
        next_try_at: day(29, 9, 0),
        last_error: 'Connection timed out.',
      }),
    ],
  }),
  notice(5, {
    type: 'update.available',
    subject: 'Version 1.5.0',
    state: 'firing',
    tone: 'note',
    summary: 'Version 1.5.0 is available. This pool runs 1.4.0.',
    link: '/settings/updates',
    at: day(25, 9, 30),
    deliveries: [],
  }),
  notice(4, {
    type: 'runner.outdated',
    subject_kind: 'runner',
    subject_id: 'r1',
    subject: 'crsp-linux-1',
    state: 'resolved',
    tone: 'done',
    summary: 'crsp-linux-1 updated its runner app to 2.330.0.',
    link: '/pool/runners/r1',
    at: day(23, 14, 20),
    deliveries: [
      delivery('dlv_4a', { channel: 'My desktop', kind: 'desktop', target: 'octo' }),
    ],
  }),
  notice(3, {
    type: 'doctor.finding',
    subject_kind: 'repository',
    subject_id: '1',
    subject: 'octo/app',
    state: 'firing',
    tone: 'note',
    severity: 'info',
    summary:
      'The e2e job could finish about 40 minutes sooner a week if it ran in shards.',
    link: '/pool/insights',
    at: day(21, 7, 45),
    deliveries: [
      delivery('dlv_3a', {
        status: 'held',
        channel: 'Ops mail',
        kind: 'email',
        target: 'ops@example.com',
      }),
    ],
  }),
  notice(2, {
    type: 'machine.offline',
    subject_kind: 'machine',
    subject_id: 'm1',
    subject: 'build-1',
    state: 'resolved',
    tone: 'done',
    summary: 'build-1 is back online after 2 h 30 min.',
    link: '/pool/machines/m1',
    at: day(18, 12, 30),
    deliveries: [
      delivery('dlv_2a'),
      delivery('dlv_2b', { channel: 'My desktop', kind: 'desktop', target: 'octo' }),
    ],
  }),
  notice(1, {
    type: 'disk.low',
    subject_kind: 'machine',
    subject_id: 'm1',
    subject: 'build-1',
    state: 'resolved',
    tone: 'done',
    severity: 'warning',
    summary: 'The system volume of build-1 is back above 30% free.',
    link: '/pool/machines/m1',
    at: day(15, 10, 0),
    deliveries: [],
  }),
];

const audit = () => {
  const rows: [string, string, string, string, string, string, string, string][] = [
    // at, actor, source, action, target_type, target_id, summary, result
    [
      day(28, 9, 15),
      'octo',
      'web',
      'machine.drain',
      'machine',
      'm1',
      'Stopped build-1 from taking jobs.',
      'done',
    ],
    [
      day(28, 8, 50),
      'octo',
      'web',
      'settings.update',
      'settings',
      'retention',
      'Changed job history to 90 days.',
      'done',
    ],
    [
      day(27, 17, 2),
      'view',
      'web',
      'settings.update',
      'settings',
      'backup',
      'A viewer cannot change settings.',
      'refused',
    ],
    [
      day(27, 11, 30),
      'system',
      'system',
      'backup.created',
      'backup',
      'bkp_3',
      'Nightly backup made.',
      'done',
    ],
    [
      day(26, 15, 44),
      'octo',
      'cli',
      'runner.register',
      'runner',
      'r1',
      'Registered crsp-linux-1.',
      'done',
    ],
    [
      day(25, 10, 5),
      'octo',
      'web',
      'repository.pool_on',
      'repository',
      'octo/app',
      'Turned the pool on.',
      'done',
    ],
    [
      day(24, 13, 21),
      'octo',
      'tray',
      'machine.resume',
      'machine',
      'm1',
      'Let build-1 take jobs again.',
      'done',
    ],
    [
      day(22, 9, 0),
      'agent',
      'agent',
      'machine.update',
      'machine',
      'm1',
      'Agent updated to 1.4.0.',
      'done',
    ],
    [
      day(20, 16, 10),
      'octo',
      'web',
      'variable.restored',
      'repository',
      'octo/app',
      'Restored a variable.',
      'done',
    ],
    [
      day(18, 12, 31),
      'system',
      'system',
      'machine.online',
      'machine',
      'm1',
      'build-1 came back online.',
      'done',
    ],
    [
      day(16, 8, 40),
      'octo',
      'api',
      'token.create',
      'token',
      'tok_2',
      'Made an API token.',
      'done',
    ],
    [
      day(14, 10, 0),
      'octo',
      'web',
      'user.add',
      'user',
      'view',
      'Added view as a viewer.',
      'done',
    ],
  ];
  return {
    items: rows.map(([at, actor, source, action, tt, ti, summary, result], i) => ({
      id: rows.length - i,
      at,
      actor,
      source,
      action,
      target_type: tt,
      target_id: ti,
      summary,
      result,
    })),
  };
};

const uptime = () => ({
  machine_id: 'm1',
  watched: true,
  since: day(1, 8),
  windows: [
    {
      window: '24h',
      covered_seconds: 86_400,
      online_seconds: 82_000,
      taking_seconds: 74_000,
      uptime_pct: 94.9,
      taking_pct: 85.6,
    },
    {
      window: '7d',
      covered_seconds: 604_800,
      online_seconds: 588_000,
      taking_seconds: 560_000,
      uptime_pct: 97.2,
      taking_pct: 92.6,
    },
    {
      window: '30d',
      covered_seconds: 2_332_800,
      online_seconds: 2_250_000,
      taking_seconds: 2_160_000,
      uptime_pct: 96.5,
      taking_pct: 92.6,
    },
  ],
  periods: [
    { started_at: day(28, 6, 0), offline: false, reason: 'on_battery' },
    {
      started_at: day(27, 8, 0),
      ended_at: day(28, 6, 0),
      offline: false,
      reason: 'taking_jobs',
    },
    {
      started_at: day(26, 9, 10),
      ended_at: day(27, 8, 0),
      offline: false,
      reason: 'paused',
    },
    {
      started_at: day(25, 3, 0),
      ended_at: day(25, 5, 30),
      offline: true,
      reason: 'heartbeat_lost',
    },
    {
      started_at: day(21, 10, 0),
      ended_at: day(21, 12, 30),
      offline: true,
      reason: 'heartbeat_lost',
    },
    {
      started_at: day(19, 6, 0),
      ended_at: day(19, 6, 20),
      offline: true,
      reason: 'restarting',
    },
  ],
});

const resources = () => ({
  samples: Array.from({ length: 12 }, (_, i) => ({
    at: new Date(Date.parse('2026-11-28T09:00:30Z') + i * 60_000).toISOString(),
    cpu_cores: Math.round((1 + Math.sin(i / 2) + i * 0.15) * 100) / 100,
    memory_bytes: (800 + i * 140) * 1_000_000,
    known: true,
  })),
  cpu_p95_cores: 2.7,
  cpu_peak_cores: 2.9,
  memory_p95_bytes: 2_300_000_000,
  memory_peak_bytes: 2_400_000_000,
  measured: {
    peak_cpu_cores: 2.9,
    peak_memory_bytes: 2_400_000_000,
    sample_count: 720,
    duration_seconds: 720,
    oom_killed: false,
    cut_short: false,
    good: true,
    source: 'cgroup',
    runner: 'crsp-linux-1',
    key: {
      runs: 14,
      cpu_p90_cores: 2.6,
      memory_p90_bytes: 2_200_000_000,
      measured: true,
    },
  },
});

const debugSession = {
  id: 'dbg_1',
  job_id: 1,
  repository: 'octo/app',
  machine_id: 'm1',
  runner_name: 'crsp-linux-1',
  backend: 'docker',
  isolation: 'container',
  os: 'linux',
  user: 'octo',
  reason: 'look at the disk after the cache step',
  source: 'web',
  state: 'ended',
  opened_at: day(27, 10, 0),
  ends_at: day(27, 10, 30),
  ended_at: day(27, 10, 22),
  end_reason: 'user',
  ended_by: 'octo',
  extended: false,
  recorded: true,
};

const poolCheck = () => ({
  known: true,
  ok: true,
  needs_shrink_confirm: false,
  nearest: [],
  total_gib: 32,
  used_outside_gib: 8,
  memory_budget_gib: 27.2,
  room_gib: 19.2,
  cpu_budget: 6,
  decided: 'fits',
  basis: 'measured',
  host_p95_gib: 7.4,
  host_span_hours: 168,
  measured_room_gib: 19.2,
  preset_room_gib: 19.2,
  safety_margin_gib: 2,
  current_memory_gib: 16,
  current_cpus: 4,
  recommended_half: { memory_gib: 16, cpus: 4 },
  recommended_three_quarters: { memory_gib: 24, cpus: 6 },
});

const rate = (os: string, size: string, per_minute: number) => ({ os, size, per_minute });

const metricsText = [
  'scrape_configs:',
  '  - job_name: crsp',
  '    metrics_path: /metrics',
  '    static_configs:',
  "      - targets: ['192.168.1.20:9464']",
  '',
].join('\n');

/** Adds the answers the base mock lacks. Every id is the one the base mock uses: machine m1, repository 1, job 1. */
export function reviewApi<M extends Mock>(mock: M): M {
  const secretSet = true; // only the flags: no secret text is in this file
  mock
    // CRSP747: the Settings rows read the CLI tokens and the job timers (defaults); unanswered they were 404s.
    .on('GET', '/api/v1/auth/cli/tokens', { items: [] })
    .on('GET', '/api/v1/timer-settings', {
      job_minutes: 30,
      run_minutes: 45,
      hold_minutes: 2,
      timeout_minutes: 60,
      queued_minutes: 720,
      startup_minutes: 2,
      enforce: true,
      grace_seconds: 30,
      extend_minutes: 15,
    })
    .on('GET', '/api/v1/pool/name', {
      name: 'crsp',
      source: 'stored',
      env_override: false,
    })
    .on('GET', '/api/v1/github/app-health', {
      gone: false,
      checked_at: day(28, 9, 0),
      device_flow_off: false,
    })
    .on('GET', '/api/v1/runner-classes', {
      preset: 'standard',
      presets: ['standard', 'compact', 'memory-heavy', 'custom'],
      classes: [
        { class: 'small', cpus: 2, memory_gib: 4 },
        { class: 'medium', cpus: 4, memory_gib: 8 },
        { class: 'large', cpus: 8, memory_gib: 16 },
        { class: 'xl', cpus: 16, memory_gib: 32 },
      ],
      hints: ['Most of your jobs fit the medium class.'],
      unheld: [],
      reserve_after_passes: 3,
      reserve_after_minutes: 10,
    })
    .on('GET', '/api/v1/github/installations', {
      items: [
        {
          id: 1,
          account_login: 'octo',
          account_type: 'User',
          suspended: false,
          repository_selection: 'selected',
        },
        {
          id: 20,
          account_login: 'acme',
          account_type: 'Organization',
          suspended: false,
          repository_selection: 'all',
        },
      ],
      stale: { stale: false },
    })
    .on('GET', '/api/v1/machines/:id/uptime', uptime())
    .on('POST', '/api/v1/machines/:id/pool-size-check', poolCheck())
    .on('GET', '/api/v1/listener-gate', {
      enforce: true,
      wake_every_days: 7,
      runners: [
        {
          runner_name: 'crsp-linux-1',
          machine_id: 'm1',
          os: 'linux',
          text: 'Listening for jobs.',
          listener_on: true,
          job_ids: [1],
          last_wake: day(26, 6, 0),
          next_wake: '2026-12-03T06:00:00Z',
        },
        {
          runner_name: 'crsp-win-1',
          machine_id: 'm2',
          os: 'windows',
          text: 'Asleep until a job is queued for it.',
          listener_on: false,
          last_wake: day(24, 6, 0),
          next_wake: '2026-12-01T06:00:00Z',
          queue_text: 'No job is queued for it.',
        },
      ],
    })
    .on('GET', '/api/v1/jobs/:id/resources', resources())
    .on('GET', '/api/v1/jobs/:id/debug', {
      job_id: 1,
      allowed: true,
      warnings: ['The shell runs as the job user on the machine.'],
      sees: "Can see this job's files and its running processes' output, not its secrets.",
      repository_enabled: true,
      limit_min: 30,
      idle_min: 10,
      sessions: [debugSession],
    })
    .on('GET', '/api/v1/notices', { items: notices() })
    .on('GET', '/api/v1/agent-installers', {
      version: '1.4.0',
      have_sums: true,
      from_release: false,
      installers: [
        ['crsp-agent_1.4.0_linux_amd64.tar.gz', 'linux', 'amd64', 'tar.gz', true, 'a'],
        ['crsp-agent_1.4.0_linux_arm64.tar.gz', 'linux', 'arm64', 'tar.gz', true, 'b'],
        ['crsp-agent_1.4.0_windows_amd64.msi', 'windows', 'amd64', 'msi', true, 'c'],
        ['crsp-agent_1.4.0_macos_arm64.pkg', 'macos', 'arm64', 'pkg', false, 'd'],
      ].map(([name, os, arch, format, stored, ch]) => ({
        name,
        os,
        arch,
        format,
        sha256: String(ch).repeat(64),
        stored,
      })),
    })
    .on('GET', '/api/v1/savings/rates', {
      source_url: 'https://docs.github.com/en/billing/reference/actions-runner-pricing',
      copied_on: '2026-11-15',
      changed: false,
      rates: [
        rate('linux', 'standard', 0.006),
        rate('linux', 'arm', 0.005),
        rate('linux', 'large', 0.012),
        rate('windows', 'standard', 0.01),
        rate('windows', 'large', 0.022),
        rate('macos', 'standard', 0.062),
        rate('macos', 'large', 0.077),
      ],
      machine_sizes: { 'build-1': 'standard' },
    })
    .on('GET', '/api/v1/settings', {
      retention_job_history_days: 90,
      retention_logs_days: 30,
      retention_logs_mib_per_machine: 2048,
      retention_audit_days: 365,
      retention_load_raw_hours: 48,
      backup_time_local: '03:00',
      backup_keep_days: 14,
      max_event_streams: 20,
      fallback_grace_minutes: 10,
      insights_keep_ci_data: true,
      insights_ci_data_days: 60,
      insights_ci_data_mib_per_repository: 512,
      insights_test_results_days: 30,
      insights_resource_samples_days: 30,
      insights_hold_cap_seconds: 600,
      insights_guardrail_artifact: 'ci-guardrails',
      insights_update_period: 'every_nth_run',
      insights_update_every_n_runs: 5,
      overflow_label: 'ubuntu-latest',
      overflow_targets: [
        {
          kind: 'github_hosted',
          enabled: true,
          label: 'ubuntu-latest',
          cap_minutes: 600,
          total_cap_minutes: 3000,
          budget_usd: 20,
          price_usd_per_minute: 0.006,
          systems: ['linux', 'windows'],
        },
        { kind: 'aws_ec2', enabled: false },
      ],
      overflow_usage: [
        { kind: 'github_hosted', used_minutes: 215, used_usd: 1.29, priced: true },
        { kind: 'aws_ec2', used_minutes: 0, priced: false },
      ],
      auto_update: true,
    })
    .on('GET', '/api/v1/notification-channels', {
      items: [
        {
          id: 'chn_1',
          kind: 'email',
          name: 'Ops mail',
          scope: 'pool',
          enabled: true,
          events: ['machine.offline', 'disk.low', 'update.available'],
          min_severity: 'warning',
          address: 'ops@example.com',
          secret_set: false,
          smtp: {
            host: 'smtp.example.com',
            port: 587,
            username: 'crsp',
            from: 'crsp@example.com',
            has_password: secretSet,
          },
          last_test_at: day(27, 9, 0),
          last_test_ok: true,
        },
        {
          id: 'chn_2',
          kind: 'webhook',
          name: 'Team chat',
          scope: 'pool',
          enabled: true,
          events: ['machine.offline', 'job.waiting', 'doctor.finding'],
          min_severity: 'info',
          url: 'https://hooks.example.com/crsp',
          secret_set: secretSet,
          last_test_at: day(26, 14, 0),
          last_test_ok: false,
        },
      ],
    })
    .on('GET', '/api/v1/settings/listen-address', {
      running: '192.168.1.20:8460',
      stored: '192.168.1.20:8460',
      from_env: false,
      candidates: [
        {
          id: 'pc',
          label: "This PC's network address",
          address: '192.168.1.20:8460',
          who: 'Runners and machines on your network, and containers on this PC.',
          recommended: true,
        },
        {
          id: 'docker',
          label: 'Docker and WSL on this PC only',
          address: '172.28.0.1:8460',
          who: 'Containers and WSL on this PC. No other machine.',
        },
        {
          id: 'other',
          label: 'Another address',
          who: 'Whoever can reach the address you type. It must be an address of this PC.',
        },
      ],
    })
    .on('GET', '/api/v1/settings/metrics', {
      enabled: true,
      port: 9464,
      expose: true,
      key_required: true,
      push_enabled: true,
      push_endpoint: 'https://metrics.example.com/api/v1/push',
      push_seconds: 60,
      key_made: true,
      running: true,
      address: '192.168.1.20:9464',
      pushing: true,
      last_push_at: day(28, 9, 59),
      scrape_config: metricsText,
    })
    .on('GET', '/api/v1/backups', {
      items: [
        ['bkp_3', day(28, 3), 4_450_000, 'good', 'ok'],
        ['bkp_2', day(27, 3), 4_380_000, 'good', 'ok'],
        ['bkp_1', day(26, 3), 4_200_000, 'good', 'ok'],
      ].map(([id, created_at, size_bytes, state, check_result]) => ({
        id,
        file: `crsp-${String(created_at).slice(0, 10)}.db`,
        created_at,
        size_bytes,
        schema_version: 42,
        state,
        check_result,
      })),
      last_drill: {
        id: 'drl_1',
        backup_id: 'bkp_2',
        started_at: day(27, 4),
        finished_at: day(27, 4, 3),
        state: 'passed',
        detail: 'Restored bkp_2 into a scratch database and read it back.',
      },
    })
    .on('GET', '/api/v1/audit', audit());
  return mock;
}

/** Installs the mock, then the event stream again after the catch-all, so the live stream connects. */
export async function installReview(page: Page, mock: Mock): Promise<void> {
  await mock.install(page);
  // A fulfilled route ends the stream at once, so the console reconnects and says "updates paused". The review
  // keeps the stream open: a stand-in EventSource opens, sends the snapshot and stays open (live updates).
  const data = JSON.stringify({
    id: '1',
    type: 'snapshot',
    at: '2026-11-14T10:00:00Z',
    snapshot: overview(),
  });
  await page.addInitScript((snapshot) => {
    type Fn = (e: { data: string; lastEventId?: string }) => void;
    class OpenStream {
      onopen: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onmessage: Fn | null = null;
      readyState = 0;
      private fns: Record<string, Fn[]> = {};
      constructor(readonly url: string) {
        setTimeout(() => {
          this.readyState = 1;
          this.onopen?.({});
          for (const fn of this.fns.snapshot ?? [])
            fn({ data: snapshot, lastEventId: '1' });
        }, 0);
      }
      addEventListener(type: string, fn: Fn): void {
        (this.fns[type] ??= []).push(fn);
      }
      removeEventListener(): void {}
      close(): void {
        this.readyState = 2;
      }
    }
    (window as unknown as { EventSource: unknown }).EventSource = OpenStream;
  }, data);
}
