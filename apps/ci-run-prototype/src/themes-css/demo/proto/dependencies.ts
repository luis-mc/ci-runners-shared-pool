// LOOK463 (owner D825, item 27): the fake controller side of "Get this machine ready". The check reads the SAME places the Components tab
// reads (`Machine.backends`, backends.ts), so the wizard offers exactly what is missing. A job runs by the clock (download, install,
// verify, done) and is kept in the tab's storage, so a reload during Installing shows the same job. When it is done the places it
// installed are usable (Components shows them as installed). Prototype only.
import type { Mock } from '../fixtures';
import { baseBackends, installedNames, setInstalled } from './backends';

type P = Record<string, string>;

interface Part {
  id: string;
  backend: string;
  name: string;
  why: string;
  source: string;
  version: string;
  download: number;
  disk: number;
  minutes: number;
  restart: boolean;
  undo: string;
  steps: string[];
}

/** The real clock: the demo clock (clock.ts) may stand still or run fast, and a job runs by real seconds. */
const nowMs = (): number => Math.round(performance.timeOrigin + performance.now());
const MB = 1_000_000;
const PARTS = (windows: boolean): Record<string, Part> => ({
  wsl2: {
    id: 'wsl2',
    backend: 'wsl2',
    name: 'WSL 2',
    why: 'Linux containers on Windows run in WSL 2.',
    source: 'Microsoft (Windows Update)',
    version: '2.4.8',
    download: 140 * MB,
    disk: 1_200 * MB,
    minutes: 4,
    restart: true,
    undo: 'Remove WSL 2 in Windows features.',
    steps: ['wsl --install --no-distribution'],
  },
  docker: {
    id: windows ? 'docker-in-wsl2' : 'docker-engine',
    backend: 'docker',
    name: windows ? 'Docker in WSL 2' : 'Docker engine',
    why: 'Linux jobs run in a container, and containers need Docker.',
    source: 'docker.com',
    version: '27.1.1',
    download: 85 * MB,
    disk: 700 * MB,
    minutes: 6,
    restart: false,
    undo: 'Remove Docker in Apps.',
    steps: ['curl -fsSL https://get.docker.com | sh'],
  },
  hyperv: {
    id: 'hyperv',
    backend: 'hyperv',
    name: 'Hyper-V',
    why: 'Windows virtual machines need Hyper-V.',
    source: 'A Windows feature (nothing to download)',
    version: '10.0',
    download: 0,
    disk: 250 * MB,
    minutes: 2,
    restart: true,
    undo: 'Turn off in Windows features.',
    steps: ['Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All'],
  },
  kvm: {
    id: 'kvm',
    backend: 'kvm',
    name: 'KVM',
    why: 'Windows virtual machines need KVM.',
    source: 'The Linux kernel (a module)',
    version: '/dev/kvm',
    download: 0,
    disk: 20 * MB,
    minutes: 1,
    restart: false,
    undo: 'Remove the kvm module.',
    steps: ['sudo modprobe kvm'],
  },
  tart: {
    id: 'tart',
    backend: 'tart',
    name: 'Tart',
    why: 'macOS virtual machines need Tart.',
    source: 'github.com/cirruslabs/tart',
    version: '2.20',
    download: 45 * MB,
    disk: 180 * MB,
    minutes: 3,
    restart: false,
    undo: 'brew uninstall tart',
    steps: ['brew install cirruslabs/cli/tart'],
  },
});

interface Job {
  id: string;
  machine_id: string;
  items: string[];
  started: number;
  /** The clock time (ms) the job ended early, with how. */
  ended?: { at: number; how: 'stopped' | 'undone' };
}

const JOBS = 'crsp-demo-dep-jobs';
const readJobs = (): Record<string, Job> => {
  try {
    return JSON.parse(sessionStorage.getItem(JOBS) ?? '{}') as Record<string, Job>;
  } catch {
    return {};
  }
};
const saveJob = (j: Job): void => {
  try {
    const all = readJobs();
    all[j.machine_id] = j;
    sessionStorage.setItem(JOBS, JSON.stringify(all));
  } catch {
    /* kept in memory only */
  }
};

/** What this machine lacks, from the same places Components lists. */
function missingOf(id: string) {
  const set = baseBackends(id);
  const windows = set.some((b) => b.name === 'wsl2' || b.name === 'hyperv');
  const parts = PARTS(windows);
  const done = installedNames(id);
  const miss = set.filter((b) => !b.usable && !done.includes(b.name) && parts[b.name]);
  return { windows, parts, miss };
}

const SEC = 1000;
const T_DOWNLOAD = 4 * SEC;
const T_INSTALL = 8 * SEC;
const T_VERIFY = 10 * SEC;

function jobView(j: Job, name: string) {
  const { parts } = missingOf(j.machine_id);
  const used = j.items
    .map((i) => Object.values(parts).find((p) => p.id === i)!)
    .filter(Boolean);
  const now = nowMs();
  const t = j.ended ? j.ended.at - j.started : now - j.started;
  const machine = { name, role: 'controller', os: 'windows' };
  const event = (sec: number) => {
    const at = sec * SEC;
    const phaseIndex = at < T_DOWNLOAD ? 0 : at < T_INSTALL ? 1 : 2;
    const pct =
      phaseIndex === 0
        ? Math.round((at / T_DOWNLOAD) * 100)
        : phaseIndex === 1
          ? Math.round(((at - T_DOWNLOAD) / (T_INSTALL - T_DOWNLOAD)) * 100)
          : Math.round(((at - T_INSTALL) / (T_VERIFY - T_INSTALL)) * 100);
    const total = used.reduce((s, p) => s + p.download, 0);
    return {
      job_id: j.id,
      phase: ['Downloading', 'Installing', 'Verifying'][phaseIndex]!,
      phase_index: phaseIndex,
      phase_count: 3,
      phase_weight: [3, 4, 1][phaseIndex]!,
      pct: Math.min(100, pct),
      ...(phaseIndex === 0 && total > 0
        ? { bytes: Math.round((total * Math.min(100, pct)) / 100), total }
        : {}),
      machine,
      stream: 'status' as const,
      line: `${['Downloading', 'Installing', 'Verifying'][phaseIndex]} ${used.map((p) => p.name).join(' and ')}`,
      ts: j.started + at,
    };
  };
  const secs = Math.min(Math.floor(t / SEC), 10);
  const log = Array.from({ length: secs + 1 }, (_, s) => event(s));
  const finished = !j.ended && t >= T_VERIFY;
  const state = j.ended
    ? j.ended.how
    : finished
      ? 'done'
      : t >= T_INSTALL
        ? 'verifying'
        : 'installing';
  if (finished)
    setInstalled(j.machine_id, [
      ...new Set([...installedNames(j.machine_id), ...used.map((p) => p.backend)]),
    ]);
  return {
    id: j.id,
    machine_id: j.machine_id,
    state,
    choice_id: 'missing',
    item_ids: j.items,
    runner_os: 'windows',
    runner_kind: 'ephemeral',
    created_at: new Date(j.started).toISOString(),
    updated_at: new Date(j.started + t).toISOString(),
    last: log[log.length - 1],
    added:
      state === 'done' || state === 'verifying'
        ? used.map((p) => ({
            item_id: p.id,
            kind: 'package',
            ref: p.source,
            version: p.version,
          }))
        : [],
    log,
    ...(state === 'done'
      ? {
          engine_version:
            used.find((p) => p.backend === 'docker')?.version ?? 'Not reported',
        }
      : {}),
    manual_steps: used.flatMap((p) => p.steps),
  };
}

export function installDependencies(mock: Mock, nameOf: (id: string) => string): void {
  const idOf = (p: P) => decodeURIComponent(p.id ?? '');
  mock
    .on('POST', '/api/v1/machines/:id/dependencies/check', (_c: unknown, p: P) => {
      const id = idOf(p);
      const { windows, parts, miss } = missingOf(id);
      const names = miss.map((b) => parts[b.name]!);
      const bios = miss.find((b) => (b.reason ?? '').includes('virtualization'));
      return {
        machine_id: id,
        ready: names.length === 0,
        os: windows ? 'windows' : 'linux',
        admin: true,
        disk_free_bytes: 212_000_000_000,
        virtualization_off: Boolean(bios),
        ...(bios
          ? {
              blocked_reason:
                'Virtualization is off in the BIOS. Turn it on there, then press Try again.',
            }
          : {}),
        items: names.map((x) => ({
          id: x.id,
          name: x.name,
          state: 'missing',
          why: x.why,
        })),
        choices:
          names.length === 0
            ? []
            : [
                {
                  id: 'missing',
                  title: names.map((x) => x.name).join(' and '),
                  item_ids: names.map((x) => x.id),
                  recommended: true,
                  facts: names.map((x) => ({
                    name: x.name,
                    version: x.version,
                    source: x.source,
                    download_bytes: x.download,
                    disk_bytes: x.disk,
                    typical_minutes: x.minutes,
                    needs_admin: true,
                    restart_likely: x.restart,
                    undo: x.undo,
                  })),
                  requires_licence_tick: false,
                  manual_steps: names.flatMap((x) => x.steps),
                },
              ],
      };
    })
    .on('GET', '/api/v1/machines/:id/dependencies/jobs', (_c: unknown, p: P) => {
      const j = readJobs()[idOf(p)];
      return j ? [jobView(j, nameOf(idOf(p)))] : [];
    })
    .on('POST', '/api/v1/machines/:id/dependencies/jobs', (_c: unknown, p: P) => {
      const id = idOf(p);
      const { miss, parts } = missingOf(id);
      const j: Job = {
        id: `dep-${id}-${nowMs()}`,
        machine_id: id,
        items: miss.map((b) => parts[b.name]!.id),
        started: nowMs(),
      };
      saveJob(j);
      return jobView(j, nameOf(id));
    })
    .on('GET', '/api/v1/machines/:id/dependencies/jobs/:jobId', (_c: unknown, p: P) => {
      const j = readJobs()[idOf(p)];
      return j
        ? jobView(j, nameOf(idOf(p)))
        : { status: 404, error: { code: 'not_found', message: 'No such job' } };
    })
    .on(
      'POST',
      '/api/v1/machines/:id/dependencies/jobs/:jobId/stop',
      (_c: unknown, p: P) => {
        const j = readJobs()[idOf(p)];
        if (!j)
          return { status: 404, error: { code: 'not_found', message: 'No such job' } };
        j.ended = { at: nowMs(), how: 'stopped' };
        saveJob(j);
        return {};
      },
    )
    .on(
      'POST',
      '/api/v1/machines/:id/dependencies/jobs/:jobId/undo',
      (_c: unknown, p: P) => {
        const id = idOf(p);
        const j = readJobs()[id];
        if (!j)
          return { status: 404, error: { code: 'not_found', message: 'No such job' } };
        const { parts } = missingOf(id);
        const gone = j.items.map(
          (i) => Object.values(parts).find((x) => x.id === i)?.backend,
        );
        setInstalled(
          id,
          installedNames(id).filter((n) => !gone.includes(n)),
        );
        j.ended = { at: nowMs(), how: 'undone' };
        saveJob(j);
        return jobView(j, nameOf(id));
      },
    )
    .on('POST', '/api/v1/machines/:id/dependencies/jobs/:jobId/restart-host', () => ({}));
}
