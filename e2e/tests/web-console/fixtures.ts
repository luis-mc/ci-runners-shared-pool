// A mocked controller API for the console e2e specs. No spec calls the real GitHub API or the real controller API:
// every /api/ request is answered here (CRSP24).
import type { Page, Route } from '@playwright/test';
import { registryApi } from './registry-fixtures';

/** LOOK88: the layout the guards start with (E2E_LAYOUT) and the look name a saved record of that layout holds. */
const LAYOUT = process.env.E2E_LAYOUT ?? 'current';
const LOOK_THEME = LAYOUT === 'bulletin' ? { theme: 'bulletin-default' } : {};

export interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
}

type Handler = (call: Call, params: Record<string, string>) => unknown;

export const owner = {
  id: 1,
  login: 'octo',
  role: 'owner',
  added_at: '2026-11-01T10:00:00Z',
};
export const viewer = {
  id: 2,
  login: 'view',
  role: 'viewer',
  added_at: '2026-11-02T10:00:00Z',
};

export const machine = (over: Record<string, unknown> = {}) => ({
  id: 'm1',
  name: 'build-1',
  os: 'linux',
  arch: 'x64',
  state: 'active',
  online: true,
  taking: { taking_jobs: true },
  is_controller: false,
  backends: [
    { name: 'docker', present: true, usable: true, allowed: true, version: '27' },
  ],
  settings: {
    budget_memory_pct: 80,
    budget_cpu_pct: 80,
    job_slots: 4,
    light_slots: 2,
    heavy_slots: 2,
    allowed_backends: ['docker'],
    drain_timeout_minutes: 30,
    windows_symlink_right: false,
  },
  load: {
    memory_pct: 40,
    cpu_pct: 20,
    memory_known: true,
    cpu_known: true,
    sampled_at: '2026-11-14T10:00:00Z',
    stale: false,
  },
  slots_used: 1,
  last_seen_at: '2026-11-14T10:00:00Z',
  running_jobs: [
    {
      id: 9,
      repository: 'octo/app',
      run_id: 1,
      run_attempt: 1,
      github_job_id: 1,
      job_name: 'e2e',
      labels: [],
      state: 'running',
    },
  ],
  ...over,
});

/** A machine the owner stopped from the console: the one computed state says stopped (OPS29). */
export const stoppedMachine = (over: Record<string, unknown> = {}) =>
  machine({
    state: 'drained',
    accepting: false,
    pause_reason: 'paused',
    taking: { taking_jobs: false, reason: 'stopped' },
    ...over,
  });

/** A machine whose agent needs recovery (operations R5.44, web-console R5.33). */
export const needingRecovery = (over: Record<string, unknown> = {}) =>
  machine({
    recovery: {
      state: 'needs_recovery',
      reason: 'old_protocol',
      has: '0.1.0',
      needs: '0.3.0',
      since: '2026-11-14T08:00:00Z',
      armed: false,
    },
    ...over,
  });

export const repository = (over: Record<string, unknown> = {}) => ({
  id: 7,
  full_name: 'octo/app',
  owner: 'octo',
  name: 'app',
  installation_id: 1,
  visibility: 'private',
  pool_on: false,
  user_is_github_admin: true,
  user_admin_known: true,
  variables: [],
  policy: {
    priority: 10,
    max_parallel_jobs: 2,
    allow_fork_pull_requests: false,
    labels: ['self-hosted'],
    runner_groups: [],
  },
  ...over,
});

export const runner = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  name: 'crsp-linux-1',
  machine_id: 'm1',
  machine_name: 'build-1',
  os: 'linux',
  arch: 'x64',
  kind: 'persistent',
  backend: 'persistent',
  isolation: 'persistent',
  labels: ['self-hosted'],
  scope: { kind: 'repository', repository_id: 7 },
  state: 'idle',
  managed: true,
  keeps_state: true,
  ...over,
});

// LOOK509 (CRSP837): the ten GitHub registrations of the prototype world, on five repositories. Most belong to a
// pool slot, three belong to a slot that is gone (the fix is Remove registration), two were made by hand.
export const registration = (over: Record<string, unknown> = {}) => ({
  id: 'reg-1',
  name: 'gameroompc-win-moobable-1',
  repository: 'luis-mc/moobable',
  machine_id: 'm1',
  machine_name: 'GameRoomPC',
  os: 'windows',
  state: 'online',
  labels: ['self-hosted', 'windows', 'x64'],
  last_job: 'moobable CI / build, 12 min ago',
  slot_id: 'r1',
  made_by_crsp: true,
  ...over,
});

const goneWhy = (machine: string) =>
  `Its pool slot on ${machine} was removed, so nothing runs this registration.`;

export const registrations = () => [
  registration(),
  registration({
    id: 'reg-2',
    name: 'gameroompc-win-moobable-2',
    state: 'busy',
    slot_id: 'r2',
    last_job: 'moobable CI / test, running now',
  }),
  registration({
    id: 'reg-3',
    name: 'macmini-host-moobable',
    machine_id: 'm2',
    machine_name: 'Mac mini',
    os: 'macos',
    slot_id: 'r3',
    labels: ['self-hosted', 'macos', 'arm64', 'host'],
    last_job: 'moobable CI / ios, 1 h ago',
  }),
  registration({
    id: 'reg-4',
    name: 'winbuild-org-signing',
    repository: undefined,
    machine_id: 'm3',
    machine_name: 'Windows build box',
    slot_id: undefined,
    made_by_crsp: false,
    why: 'Made by hand on GitHub. crsp cannot start or clean it.',
    labels: ['self-hosted', 'windows', 'x64', 'signing'],
    last_job: 'dev-standards / sign, yesterday',
  }),
  registration({
    id: 'reg-5',
    name: 'linuxsrv-old-pool',
    repository: 'luis-mc/ci-runners-shared-pool',
    machine_id: 'm4',
    machine_name: 'Linux server',
    os: 'linux',
    state: 'offline',
    slot_id: undefined,
    labels: ['self-hosted', 'linux', 'x64'],
    last_job: 'ci-runners-shared-pool CI / go, 9 days ago',
    why: goneWhy('Linux server'),
    fix: 'remove_registration',
  }),
  registration({
    id: 'reg-6',
    name: 'macmini-tart-comics',
    repository: 'luis-mc/comics-organizer',
    machine_id: 'm2',
    machine_name: 'Mac mini',
    os: 'macos',
    slot_id: 'r4',
    labels: ['self-hosted', 'macos', 'arm64', 'tart'],
    last_job: 'comics-organizer CI / mac, 40 min ago',
  }),
  registration({
    id: 'reg-7',
    name: 'winbuild-comics-old',
    repository: 'luis-mc/comics-organizer',
    machine_id: 'm3',
    machine_name: 'Windows build box',
    state: 'offline',
    slot_id: undefined,
    last_job: 'comics-organizer CI / win, 6 days ago',
    why: goneWhy('Windows build box'),
    fix: 'remove_registration',
  }),
  registration({
    id: 'reg-8',
    name: 'rpi5-host-home',
    repository: 'luis-mc/home-automation',
    machine_id: 'm5',
    machine_name: 'Raspberry Pi 5',
    os: 'linux',
    slot_id: 'r5',
    labels: ['self-hosted', 'linux', 'arm64', 'rpi'],
    last_job: 'home-automation CI / lint, 3 h ago',
  }),
  registration({
    id: 'reg-9',
    name: 'rpi5-by-hand-home',
    repository: 'luis-mc/home-automation',
    machine_id: 'm5',
    machine_name: 'Raspberry Pi 5',
    os: 'linux',
    state: 'offline',
    slot_id: undefined,
    made_by_crsp: false,
    labels: ['self-hosted', 'linux', 'arm64'],
    last_job: 'home-automation CI / deploy, 12 days ago',
    why: 'Made by hand on GitHub. It is offline, and crsp cannot start or clean it.',
  }),
  registration({
    id: 'reg-10',
    name: 'studiopc-finance-old',
    repository: 'luis-mc/personal-finances-management',
    machine_id: 'm6',
    machine_name: 'Studio PC',
    state: 'offline',
    slot_id: undefined,
    last_job: 'personal-finances-management CI / test, 20 days ago',
    why: goneWhy('Studio PC'),
    fix: 'remove_registration',
  }),
];

export const cache = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  kind: 'tool_cache',
  machine_id: 'm1',
  runner_id: 'r1',
  runner_name: 'crsp-linux-1',
  size_bytes: 3_200_000_000,
  cap_bytes: 10_000_000_000,
  entry_count: 42,
  state: 'ready',
  ...over,
});

export const overview = (machines: unknown[] = [machine()]) => ({
  machines,
  queued_count: 2,
  running: [],
  last_event_id: '1',
});

/** The slot timeline (LOOK58): two slots of build-1, a finished job, a running job and a forecast job. */
export const timeline = () => {
  const now = Date.now();
  const at = (min: number) => new Date(now + min * 60_000).toISOString();
  return {
    now: at(0),
    from: at(-360),
    to: at(90),
    more_before: true,
    rows: [
      {
        key: 'm1:1',
        machine_id: 'm1',
        machine_name: 'build-1',
        slot: 1,
        label: 'build-1 slot 1',
      },
      {
        key: 'm1:2',
        machine_id: 'm1',
        machine_name: 'build-1',
        slot: 2,
        label: 'build-1 slot 2',
      },
    ],
    bars: [
      {
        id: 'b1',
        job_id: 11,
        row_id: 'm1:1',
        state: 'done',
        label: 'unit tests',
        repository: 'acme/app',
        start: at(-120),
        end: at(-60),
        detail: 'finished',
      },
      {
        id: 'b2',
        job_id: 12,
        row_id: 'm1:1',
        state: 'running',
        label: 'build',
        repository: 'acme/app',
        start: at(-20),
        detail: 'running',
      },
      {
        id: 'b3',
        job_id: 13,
        row_id: 'm1:2',
        state: 'forecast',
        label: 'deploy',
        repository: 'acme/app',
        start: at(10),
        end: at(60),
        end_lo: at(50),
        end_hi: at(70),
        detail: 'starts in about 10 min',
      },
      {
        id: 'b4',
        job_id: 14,
        row_id: 'm1:2',
        state: 'reserved',
        label: 'e2e',
        repository: 'acme/app',
        start: at(-90),
        end: at(-10),
        detail: 'reserved: waits for room in the pool',
      },
    ],
  };
};

/** The jobs model of machine m1 (LOOK475, D718, D721): a Linux machine with Docker, one job running, one waiting for room. */
export const jobsModel = (over: Record<string, unknown> = {}) => ({
  machine_id: 'm1',
  systems: [{ os: 'linux', how: 'container' }],
  budget: {
    cpus: 6,
    memory_gb: 12,
    total_cpus: 8,
    total_memory_gb: 16,
    basis: 'measured',
  },
  limits: { linux: 3 },
  now: { linux: { jobs: 1, cpus: 2, gb: 4 } },
  waiting: [{ os: 'linux', jobs: 1, cpus: 4, gb: 8 }],
  slots: 3,
  capacity: { cpus: { used: 2, free: 4 }, memory_gb: { used: 4, free: 8 } },
  docker: true,
  linux_containers: true,
  recycle: { jobs: 100, days: 7 },
  ...over,
});

/** The health a machine reports (LOOK58c, machines R5.72 to R5.79): everything known, or a Windows machine that could not say. */
export const machineHealth = (over: Record<string, unknown> = {}) => ({
  machine_id: 'm1',
  reported: true,
  received_at: '2026-11-22T10:00:00Z',
  stale: false,
  boot: { uptime_seconds: 270_000, last_boot_at: '2026-11-19T06:00:00Z' },
  volumes: [
    {
      role: 'system',
      path: '/',
      total_bytes: 500_000_000_000,
      free_bytes: 200_000_000_000,
      free_pct: 40,
      days_until_full: 12,
    },
    {
      role: 'docker',
      path: '/var/lib/docker',
      total_bytes: 200_000_000_000,
      free_bytes: 50_000_000_000,
      free_pct: 25,
      days_note: 'free space is not falling',
    },
  ],
  swap: { total_bytes: 8_000_000_000, used_bytes: 1_000_000_000 },
  oom: { total_kills: 0 },
  connectivity: {
    rtt_ms: 12,
    clock_skew_seconds: 1.5,
    reconnects_24h: 0,
    github: { reachable: true, latency_ms: 80 },
    dns: { ok: true },
  },
  versions: {
    agent: '1.4.0',
    controller: '1.4.0',
    runner_app: '2.330.0',
    docker: '27.1',
  },
  updates: { restart_pending: false },
  power: { on_battery: false, sleep_enabled: false },
  docker_use: { images_bytes: 20_000_000_000, build_cache_bytes: 5_000_000_000 },
  thermal: { max_temp_celsius: 61.5, throttled: false },
  load: { load1: 1.2, load5: 0.9, load15: 0.7 },
  ...over,
});

const statsSet = () => ({
  counts: {
    succeeded: 18,
    failed: 2,
    cancelled: 1,
    timed_out: 1,
    over_memory: 1,
    stopped: 1,
    other: 0,
    total: 24,
  },
  avg_run_seconds: 252,
  avg_queue_wait_seconds: 40,
  busy_seconds: 6000,
  busy_pct: 35,
  last_failure: {
    job_id: 77,
    repository: 'octo/app',
    job: 'build',
    run_id: 9,
    class: 'failed',
    at: '2026-11-14T08:00:00Z',
  },
  top_failing: [
    {
      repository: 'octo/app',
      job: 'build',
      failures: 3,
      last_at: '2026-11-14T08:00:00Z',
    },
  ],
});

export const machineStats = (window = '24h') => ({
  window,
  from: '2026-11-13T10:00:00Z',
  to: '2026-11-14T10:00:00Z',
  machine: statsSet(),
  runners: [{ runner_id: 'r1', runner_name: 'crsp-linux-1', stats: statsSet() }],
});

export class Mock {
  readonly calls: Call[] = [];
  private handlers: { method: string; parts: string[]; fn: Handler }[] = [];

  on(method: string, path: string, reply: unknown): this {
    // CRSP558 made Bulletin the default layout; a spec that sets only a mode or a theme in the saved look still
    // means the console it was written for (Terminal, `current`), so the saved look names its layout.
    if (
      method === 'GET' &&
      path === '/api/v1/me/preferences' &&
      reply !== null &&
      typeof reply === 'object' &&
      !('layout' in reply)
    ) {
      // A reply that carries only the old mode-as-theme field is read as the mode alone (the layout would be lost).
      const old = reply as { theme?: unknown; mode?: unknown };
      reply =
        old.mode === undefined &&
        (old.theme === 'system' || old.theme === 'dark' || old.theme === 'light')
          ? { layout: LAYOUT, ...reply, ...LOOK_THEME, mode: old.theme }
          : { layout: LAYOUT, ...reply };
    }
    this.handlers.unshift({
      method,
      parts: path.split('/'),
      fn: typeof reply === 'function' ? (reply as Handler) : () => reply,
    });
    return this;
  }

  count(method: string, path: string): number {
    return this.calls.filter((c) => c.method === method && c.path === path).length;
  }

  async install(page: Page): Promise<void> {
    // CRSP723: the mocked service reports 1.4.0 and the e2e build is stamped with its own version, so the first route
    // change reloads the page once, and that reload destroys whatever a spec was reading or waiting for. Every tab here
    // has already had that reload; a spec that is about the reload clears the item itself.
    await page.addInitScript(() =>
      window.sessionStorage.setItem('crsp-version-reload', '1.4.0'),
    );
    // CRSP800: a fulfilled stream ends at once, so the console says "Live updates paused" (a note above the page). Only
    // the first connect gets the snapshot; each reconnect gets an error at once, so the note stays up from the first
    // end of the stream. Answering every reconnect with a snapshot made the note leave and come back (live, then
    // paused) every second or two, and each move of 70 px shifted the page under a measure.
    let connects = 0;
    await page.route('**/api/v1/events', (route) =>
      ++connects > 1
        ? route.fulfill({ status: 503, body: '' })
        : route.fulfill({
            status: 200,
            headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' },
            body: `event: snapshot\nid: 1\ndata: ${JSON.stringify({ id: '1', type: 'snapshot', at: '2026-11-14T10:00:00Z', snapshot: overview() })}\n\n`,
          }),
    );
    await page.route('**/api/v1/**', (route) => this.answer(route));
    // The lifecycle endpoints (/api/v1/update/*): idle and current, until a spec routes its own. Routes run last-added first, so this goes after the catch-all.
    await page.route(
      /\/api\/v1\/update\/(status|history|fleet|policy|install)$/,
      (route) => {
        const path = new URL(route.request().url()).pathname;
        if (route.request().method() !== 'GET') return route.fulfill({ json: {} });
        if (path.endsWith('/status'))
          return route.fulfill({
            json: {
              state: 'up_to_date',
              current: '1.4.0',
              available: null,
              required: false,
              policy: 'automatic_when_idle',
              window: null,
              next_check_at: null,
              failures: null,
              waiting_for_jobs: false,
            },
          });
        return route.fulfill({ json: [] });
      },
    );
  }

  private async answer(route: Route): Promise<void> {
    const req = route.request();
    const url = new URL(req.url());
    const text = req.postData();
    const call: Call = {
      method: req.method(),
      path: url.pathname,
      query: url.searchParams,
      // A file sent as octet-stream stays the text it is; everything else is JSON.
      body: !text
        ? undefined
        : (req.headers()['content-type'] ?? '').startsWith('application/octet-stream')
          ? text
          : (JSON.parse(text) as unknown),
    };
    this.calls.push(call);
    const parts = url.pathname.split('/');
    for (const h of this.handlers) {
      if (h.method !== call.method || h.parts.length !== parts.length) continue;
      const params: Record<string, string> = {};
      const ok = h.parts.every((p, i) => {
        if (p.startsWith(':')) {
          params[p.slice(1)] = parts[i] ?? '';
          return true;
        }
        return p === parts[i];
      });
      if (!ok) continue;
      const out = await h.fn(call, params);
      if (out === undefined) return route.fulfill({ status: 204 });
      if (out && typeof out === 'object' && 'status' in out && 'error' in out)
        return route.fulfill({
          status: (out as { status: number }).status,
          json: { error: (out as { error: unknown }).error },
        });
      return route.fulfill({ status: 200, json: out });
    }
    // A save of the look with no handler of its own answers with the saved record and the change merged in, as the
    // controller does (a browser holding the old look keys sends them once).
    if (call.method === 'PUT' && call.path === '/api/v1/me/preferences') {
      const saved = this.handlers.find(
        (h) => h.method === 'GET' && h.parts.join('/') === '/api/v1/me/preferences',
      );
      const record = saved ? ((await saved.fn(call, {})) as object) : {};
      return route.fulfill({
        status: 200,
        json: { ...record, ...((call.body as object | undefined) ?? {}) },
      });
    }
    return route.fulfill({
      status: 404,
      json: {
        error: { code: 'not_found', message: `No mock for ${call.method} ${call.path}` },
      },
    });
  }
}

export const failure = (
  status: number,
  code: string,
  message: string,
  details: unknown[] = [],
) => ({
  status,
  error: { code, message, details },
});

/** The one image the console fixtures show: not built yet, a repository needs a layer it lacks. */
export const image = () => ({
  id: 'img_m1_linux',
  machine_id: 'm1',
  os: 'linux',
  base: 'ubuntu-24.04',
  base_tools: [
    { name: 'Ubuntu', version: '24.04' },
    { name: 'git' },
    { name: 'curl' },
    { name: 'python3' },
    { name: 'jq' },
    { name: 'zip' },
    { name: 'node', version: '26' },
    { name: 'pnpm' },
  ],
  extra_packages: [{ repository: 'octo/app', packages: ['libssl-dev'] }],
  layers: [
    {
      id: 'playwright',
      name: 'Browsers for Playwright',
      enabled: false,
      size_bytes: 0,
      adds: [{ name: 'chromium' }, { name: 'firefox' }, { name: 'webkit' }],
      purpose: 'your tests drive a browser',
      needed_by: { count: 1, repositories: ['octo/app'], failing: 1 },
    },
    {
      id: 'kvm',
      name: 'KVM virtual machines',
      enabled: true,
      size_bytes: 0,
      adds: [{ name: 'qemu-system-x86_64' }, { name: 'qemu-img' }],
      purpose: 'your jobs boot a virtual machine with qemu',
      needed_by: { count: 0, repositories: [], failing: 0 },
    },
  ],
  size_bytes: 0,
  newest: true,
  state: 'not_built',
});

/** The routes every signed-in screen needs. */
/** The guided dependency setup (dependency-setup spec): a Windows PC with no WSL2 and no Docker, one recommended choice. */
function dependencyCheck(): unknown {
  const facts = (name: string) => ({
    name,
    version: '2.0',
    source: 'download.docker.com',
    download_bytes: 120_000_000,
    disk_bytes: 900_000_000,
    typical_minutes: 5,
    needs_admin: true,
    restart_likely: name === 'WSL2',
    undo: `Remove ${name} from Apps.`,
  });
  return {
    machine_id: 'm1',
    ready: false,
    os: 'windows',
    admin: true,
    disk_free_bytes: 50_000_000_000,
    virtualization_off: false,
    items: [
      {
        id: 'wsl2',
        name: 'WSL2',
        state: 'missing',
        why: 'Containers on Windows run in WSL2.',
      },
      {
        id: 'docker-in-wsl2',
        name: 'Docker',
        state: 'missing',
        why: 'Linux runners run in a container, and containers need Docker.',
      },
    ],
    choices: [
      {
        id: 'wsl-docker',
        title: 'Docker in WSL2',
        item_ids: ['wsl2', 'docker-in-wsl2'],
        recommended: true,
        facts: [facts('WSL2'), facts('Docker')],
        requires_licence_tick: false,
        manual_steps: ['wsl --install --no-distribution'],
      },
    ],
  };
}

export function signedIn(user: unknown = owner): Mock {
  return registryApi(signedInBase(user));
}

function signedInBase(user: unknown): Mock {
  return (
    new Mock()
      .on('GET', '/api/v1/me', {
        user,
        csrf: 'tok',
        github_signin: { state: 'active', expires_at: '2026-11-17T18:30:00Z' },
      })
      .on('GET', '/api/v1/me/preferences', {
        layout: 'current',
        theme: 'default',
        mode: 'dark',
        textSize: 100,
        graphs: 'blocks',
      })
      .on('GET', '/api/v1/overview', overview())
      .on('GET', '/api/v1/update', {
        current_version: '1.4.0',
        latest_version: '1.4.0',
        update_available: false,
        state: 'idle',
        auto_update: false,
        running_jobs: [],
        drain_timeout_minutes: 60,
      })
      .on('GET', '/api/v1/setup', {
        has_app: true,
        has_owner: true,
        setup_link_redeemed: true,
        steps: {
          connect_github: 'done',
          first_machine: 'done',
          first_repository: 'done',
        },
      })
      // CRSP636: the audit log page (LOOK131) is a list of sentences, so a screen that opens it has one change to show.
      .on('GET', '/api/v1/audit', {
        items: [
          {
            id: 1,
            at: '2026-11-14T10:00:00Z',
            actor: 'octo',
            source: 'web',
            kind: 'person',
            action: 'machine.drain',
            target_type: 'machine',
            target_id: 'm1',
            summary: 'drained build-1',
            sentence: 'octo drained build-1',
            result: 'done',
          },
        ],
      })
      .on('GET', '/api/v1/settings/pool', {
        budget_memory_pct: 80,
        budget_cpu_pct: 80,
        size_slots_from_machine: true,
        default_job_slots: 2,
        drain_timeout_minutes: 30,
      })
      // CRSP738: Pool configuration (RELEASE-129) reads the pool name; every signed-in screen answers it as first setup left it.
      .on('GET', '/api/v1/pool/name', {
        name: 'crsp-home',
        source: 'default',
        env_override: false,
      })
      .on('GET', '/api/v1/settings/queue', {
        order: ['priority', 'event_class', 'fair_share', 'queued_at'],
        fair_share: true,
        no_runner_wait_minutes: 2,
      })
      .on('GET', '/api/v1/settings/public-repositories', {
        enabled: false,
        public_on_pool: 0,
      })
      .on('GET', '/api/v1/app/webhook', { state: 'off' })
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/machines/:id', machine())
      .on('POST', '/api/v1/machines/:id/dependencies/check', dependencyCheck())
      .on('GET', '/api/v1/machines/:id/dependencies/jobs', [])
      .on('GET', '/api/v1/timeline', timeline())
      .on('GET', '/api/v1/machines/:id/health', machineHealth())
      .on('GET', '/api/v1/machines/:id/jobs-model', jobsModel())
      .on('GET', '/api/v1/machines/:id/job-stats', (c: { query: URLSearchParams }) =>
        machineStats(c.query.get('window') ?? '24h'),
      )
      .on('GET', '/api/v1/repositories/:id', repository())
      .on('GET', '/api/v1/repositories/:id/needs', {
        repository_id: 7,
        full_name: 'octo/app',
        status: 'ready',
        scanned_at: '2026-11-14T09:00:00Z',
        items: [],
      })
      .on('GET', '/api/v1/repositories/:id/image-profile', {
        chosen: '',
        profile: {
          id: 'base',
          title: 'Base',
          kind: 'standard',
          layers: [],
          // IMG: the contract's ImageProfile now requires toolchains; layersLine reads it.
          toolchains: [],
          services: [],
          repositories: [],
        },
        choices: [
          {
            id: 'base',
            title: 'Base',
            kind: 'standard',
            layers: [],
            toolchains: [],
            services: [],
            repositories: [],
          },
          {
            id: 'rust-cross',
            title: 'Rust and cross builds',
            kind: 'standard',
            layers: [{ id: 'llvm', name: 'LLVM cross-compiler', purpose: 'clang-cl' }],
            toolchains: [],
            services: [
              { name: 'postgres', image: 'postgres:16' },
              { name: 'redis', image: 'redis:7' },
            ],
            repositories: [],
          },
        ],
      })
      .on('GET', '/api/v1/job-sizes', {
        repository: 'octo/app',
        file_error: '',
        items: [
          ['build', 'normal', 'default', ''],
          ['integration-tests-with-a-long-name', 'heavy', 'override', 'heavy'],
          ['lint', 'light', 'measured', ''],
          ['e2e', 'heavy', 'scan', ''],
        ].map(([job, cls, source, over]) => ({
          repository: 'octo/app',
          job,
          class: cls,
          source,
          weight: { cpu: 2, memory: 4 },
          confidence: source === 'scan' ? 'low' : undefined,
          reasons: [],
          services: [],
          override_console: over,
          override_file: job === 'lint' ? 'light' : '',
          reset_note:
            job === 'e2e'
              ? 'The test count moved more than twice, so the size went back to the scan guess.'
              : '',
          copy_line: `${job}: ${cls}`,
        })),
        cost_table: [
          {
            kind: 'framework',
            key: 'playwright',
            class: 'heavy',
            cpu: 4,
            gib: 8,
            assumption: true,
          },
        ],
      })
      .on('GET', '/api/v1/runners', { items: [runner()] })
      .on('GET', '/api/v1/runner-registrations', { items: registrations() })
      .on('POST', '/api/v1/runner-registrations/:id/remove', { id: 'reg-5' })
      .on('GET', '/api/v1/insights/waits', {
        days: 7,
        group: 'label',
        hold_cap_seconds: 120,
        rows: [
          ['crsp-e2e-7f3a', 240, 660],
          ['crsp-build-c4a7', 540, 1320],
          ['crsp-small-4c1d', 0, 120],
        ].map(([key, p50, p90]) => ({
          key,
          jobs: 12,
          wait: { total_seconds: 3600, p50_seconds: p50, p90_seconds: p90, known: 12 },
          hold: { total_seconds: 0, known: 0 },
          run: { total_seconds: 0, known: 0 },
        })),
      })
      .on('GET', '/api/v1/savings', {
        range: 'today',
        from: '2026-11-25T00:00:00Z',
        to: '2026-11-25T15:00:00Z',
        total: { key: 'all', jobs: 4, minutes: 15, money: 0.12, public_minutes: 5 },
        by_repository: [
          { key: 'octo/app', jobs: 3, minutes: 10, money: 0.12, public_minutes: 0 },
          { key: 'octo/public', jobs: 1, minutes: 5, money: 0, public_minutes: 5 },
        ],
        by_os: [{ key: 'linux', jobs: 4, minutes: 15, money: 0.12, public_minutes: 5 }],
        by_machine: [
          { key: 'standard', jobs: 4, minutes: 15, money: 0.12, public_minutes: 5 },
        ],
        not_priced: 0,
        note: 'Estimate. Jobs of public repositories count their minutes but save no money.',
        source_url: 'https://docs.github.com/en/billing/reference/actions-runner-pricing',
        copied_on: '2026-11-15',
        rates_changed: false,
      })
      .on('GET', '/api/v1/runners/:id', runner())
      .on('GET', '/api/v1/images', { items: [image()] })
      .on('GET', '/api/v1/images/:id', image())
      .on('GET', '/api/v1/caches', { items: [cache()] })
      .on('GET', '/api/v1/caches/hub', {
        settings: {
          actions_cache: true,
          git_mirror: true,
          registry_mirror: false,
          package_proxy: false,
          budget_gib: 60,
          git_refresh_minutes: 15,
          warmth_hours: 24,
        },
        budget_bytes: 60 * 1024 ** 3,
        used_bytes: 14 * 1024 ** 3,
        hits: 87,
        misses: 13,
        served_bytes: 0,
        warm_machines: 1,
        cards: [],
        repos: [],
      })
      .on('GET', '/api/v1/dependencies/store', {
        items: [
          {
            id: 'docker-desktop-windows',
            name: 'Docker Desktop',
            kind: 'installer',
            os: 'windows',
            version: 'pinned-per-release',
            source: 'desktop.docker.com',
            state: 'missing',
            pinned: true,
            can_fetch: true,
          },
          {
            id: 'runner-linux-x64',
            name: 'GitHub Actions runner',
            kind: 'runner',
            os: 'linux',
            arch: 'x64',
            version: '2.330.0',
            source: 'github.com',
            state: 'ready',
            origin: 'fetched',
            pinned: true,
            can_fetch: true,
            stored_bytes: 200000000,
            fetched_at: '2026-11-14T10:00:00Z',
          },
        ],
      })
      .on('GET', '/api/v1/github/org-pools', {
        items: [
          {
            installation_id: 20,
            organization: 'acme',
            is_organization: true,
            eligible: true,
            enabled: false,
            group_name: 'crsp-home',
            repositories: [],
          },
        ],
      })
      .on('GET', '/api/v1/github/repositories', {
        items: [repository()],
        stale: { stale: false },
      })
      .on('GET', '/api/v1/auth/tray-links', {
        items: [
          { id: 'bGluaw', account: 'DESKTOP\\octo', login: 'octo', user_id: 1 },
          { id: 'bGluazI', account: 'DESKTOP\\alice', login: 'alice', user_id: 3 },
        ],
      })
      .on('GET', '/api/v1/auth/tray-link', { account: 'DESKTOP\\octo', login: 'octo' })
      // D163: the Sign-in section of Settings, Access (defaults: 12 hours idle, 7 days maximum).
      .on('GET', '/api/v1/settings/sign-in', {
        idle_minutes: 720,
        max_age_minutes: 10080,
        idle_min_minutes: 15,
        idle_max_minutes: 43200,
        max_age_min_minutes: 60,
        max_age_max_minutes: 129600,
        default_idle_minutes: 720,
        default_max_age_minutes: 10080,
      })
      .on('GET', '/api/v1/users', {
        items: [
          owner,
          {
            id: 3,
            login: 'alice',
            role: 'admin',
            added_by: 'octo',
            added_at: '2026-11-03T09:00:00Z',
          },
        ],
      })
  );
}

/** Repositories while "Enable for public repositories" is off: private, public, and a public one still on the pool (a Problem). */
export function publicRows() {
  const base = {
    installation_id: 1,
    user_is_github_admin: true,
    user_admin_known: true,
    variables: [],
    policy: {
      priority: 10,
      max_parallel_jobs: 2,
      allow_fork_pull_requests: false,
      labels: ['self-hosted'],
      runner_groups: [],
    },
  };
  return {
    items: [
      {
        ...base,
        id: 1,
        full_name: 'octo/app',
        owner: 'octo',
        name: 'app',
        visibility: 'private',
        pool_on: true,
      },
      {
        ...base,
        id: 2,
        full_name: 'octo/site',
        owner: 'octo',
        name: 'site',
        visibility: 'public',
        pool_on: false,
      },
      {
        ...base,
        id: 3,
        full_name: 'octo/docs',
        owner: 'octo',
        name: 'docs',
        visibility: 'public',
        pool_on: true,
        problem: {
          code: 'public_pool_on_while_off',
          text: 'This public repository uses the pool while public repositories are off.',
          actions: [
            { id: 'turn_on_public_repositories', label: 'Turn on public repositories' },
            { id: 'turn_off_pool', label: 'Turn off the pool' },
          ],
        },
      },
    ],
    stale: { stale: false },
  };
}

/**
 * The jobs numbers of Analytics > Insights, shaped like the LOOK54 prototype (LOOK66): 4 jobs waiting, a slow end of 8
 * minutes, 93% passed, and three busy repositories. `route` adds them to a mock.
 */
export const insightsJobs = <M extends { on: (m: string, p: string, r: unknown) => M }>(
  mock: M,
): M => {
  const day = (back: number, jobs: number, failed: number, waitP90: number) => ({
    day: new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10),
    jobs,
    failed,
    wait_p50: 60,
    wait_p90: waitP90,
    run_p50: 300,
    run_p90: 600,
  });
  const group = (name: string, done: number) => ({
    name,
    filter: `repository=${name}`,
    done,
    running: 0,
    queued: 0,
    failed: 0,
    wait_p50: 60,
    wait_p90: 300,
    run_p50: 300,
    run_p90: 600,
    trend: [],
  });
  return mock
    .on('GET', '/api/v1/jobs/stats', {
      days: [
        ...[13, 12, 11, 10, 9, 8, 7].map((b) => day(b, 5, 1, 600)),
        ...[6, 5, 4, 3, 2, 1, 0].map((b) =>
          day(b, 6, b === 3 ? 1 : 0, b % 2 ? 480 : 420),
        ),
      ],
      hours: [],
      forecast_points: [],
    })
    .on('GET', '/api/v1/jobs', { items: [], total: 4 })
    .on('GET', '/api/v1/jobs/groups', {
      items: [group('octo/app', 78), group('octo/desktop', 34), group('octo/docs', 6)],
    });
};

/** A pane of the console starts folded (prototype Pane fold); open every fold so a spec can reach what is inside. */
export async function openFolds(page: import('@playwright/test').Page): Promise<void> {
  await page.locator('details').first().waitFor({ state: 'attached' });
  await page.waitForLoadState('networkidle');
  await page.evaluate(() =>
    document.querySelectorAll('details').forEach((d) => (d.open = true)),
  );
}

/**
 * What Turn on's one Review and one Done read (LOOK441: D651, D779, D781, D800, D805): the pool-review of a repository, the pull
 * request it opened, the test jobs and the doctor findings. A spec adds its own route after it to change one answer.
 */
export function poolOnRoutes<M extends Mock>(mock: M, fullName = 'octo/app'): M {
  return mock
    .on(
      'GET',
      '/api/v1/repositories/:id/pool-review',
      (c: Call, p: Record<string, string>) => ({
        repository_id: Number(p.id),
        full_name: fullName,
        visibility: 'private',
        items: [
          {
            id: 'linux',
            kind: 'linux',
            jobs: 3,
            os: 'linux',
            machine: { id: 'm1', name: 'build-1' },
            ready: true,
          },
        ],
        choices: {},
        pull_request: { lines: 2 },
      }),
    )
    .on(
      'GET',
      '/api/v1/repositories/:id/switch-pr',
      (c: Call, p: Record<string, string>) => ({
        repository_id: Number(p.id),
        state: 'open',
        number: 11,
        html_url: ['https:', '', 'github.com', 'octo', 'app', 'pull', '11'].join('/'),
      }),
    )
    .on('GET', '/api/v1/test-jobs', { items: [] })
    .on('GET', '/api/v1/doctor/findings', { items: [] });
}
