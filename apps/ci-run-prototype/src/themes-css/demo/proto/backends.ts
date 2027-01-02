// LOOK388 (owner D689): the places each demo machine can run jobs, as the agent would report them (`Machine.backends`) and the
// ones the owner allowed (`settings.allowed_backends`). Only what the machine's own system can have is listed (no KVM on a
// Windows PC, no Tart on a PC), and only the places the runner model keeps (no KVM or Firecracker: Linux jobs run in fresh
// containers, D87). Each place says whether it is installed and usable, its version, or the plain reason it cannot be used.
import type { Schemas } from './build';

type Name = Schemas['BackendName'];
type Backend = Schemas['Machine']['backends'][number];

const ok = (name: Name, version: string, allowed = true): [Backend, boolean] => [
  { name, present: true, usable: true, allowed, version },
  allowed,
];
const no = (name: Name, reason: string, present = false): [Backend, boolean] => [
  { name, present, usable: false, allowed: false, reason },
  false,
];
const kept = (): [Backend, boolean] => [
  { name: 'persistent', present: true, usable: true, allowed: true },
  true,
];

const SETS: Record<string, [Backend, boolean][]> = {
  // Windows 11 PC, the controller: Linux jobs in Docker inside WSL 2, kept Windows runners; Hyper-V is off.
  gameroompc: [
    ok('wsl2', '2.4.8'),
    ok('docker', '27.1'),
    kept(),
    no('hyperv', 'Hyper-V is not turned on in Windows features.', true),
  ],
  // Mac mini: kept macOS runners on the machine itself, and Tart VMs.
  macmini: [kept(), ok('tart', '2.20')],
  // Linux server: Docker runs the Linux jobs; Podman is installed but not turned on; nerdctl is not installed.
  linuxsrv: [
    ok('docker', '27.1'),
    ok('podman', '5.2', false),
    no('nerdctl', 'nerdctl is not installed.'),
    ok('kvm', '/dev/kvm', false),
  ],
  // Windows build box: native kept Windows runners; no WSL 2 or Docker, so no Linux jobs here.
  winbuild: [
    no('wsl2', 'WSL 2 is not installed.'),
    no('docker', 'Docker is not installed.'),
    kept(),
    ok('hyperv', '10.0', false),
  ],
  // LOOK461 (D822): Windows 11 with WSL 2 installed but not ready (virtualization is off), so no Linux containers yet.
  studiopc: [
    no(
      'wsl2',
      'WSL 2 is installed but not ready: virtualization is off in the BIOS.',
      true,
    ),
    no('docker', 'Docker needs WSL 2 to be ready.'),
    kept(),
  ],
  // LOOK461 (D822): Linux with Docker and KVM: Linux containers per job and Windows virtual machines.
  kvmhost: [
    ok('docker', '27.1.1'),
    ok('kvm', '/dev/kvm'),
    no('podman', 'Podman is not installed.'),
  ],
  // LOOK461 (D822): a Mac with Tart and Docker (colima): macOS VMs, one host runner and Linux containers.
  macstudio: [kept(), ok('tart', '2.20'), ok('docker', '27.1.1 (colima)')],
  // Raspberry Pi 5: arm64 Linux with no container engine turned on, so it keeps a Linux runner on the machine itself.
  rpi5: [no('docker', 'Docker is not installed.'), ok('podman', '5.4', false), kept()],
};

/** LOOK463 (D825, item 27): what the Get-ready wizard installed, kept for the tab (a reload keeps it), so Components and the wizard read one source. */
const KEY = 'crsp-demo-installed';
const VERSION: Partial<Record<Name, string>> = {
  wsl2: '2.4.8',
  docker: '27.1.1',
  hyperv: '10.0',
  tart: '2.20',
  kvm: '/dev/kvm',
};
export function installedNames(id: string): string[] {
  try {
    return (
      (JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, string[]>)[id] ??
      []
    );
  } catch {
    return [];
  }
}
export function setInstalled(id: string, names: string[]): void {
  try {
    const all = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<
      string,
      string[]
    >;
    all[id] = names;
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* no storage: the change lasts until the page reloads */
  }
}
/** The places of a machine before anything was installed here (without the wizard's changes). */
export const baseBackends = (id: string): Backend[] => (SETS[id] ?? []).map(([b]) => b);

export function backendsOf(id: string): { backends: Backend[]; allowed: Name[] } {
  const done = installedNames(id);
  const set = (SETS[id] ?? []).map(([b, a]): [Backend, boolean] =>
    done.includes(b.name)
      ? [
          {
            name: b.name,
            present: true,
            usable: true,
            allowed: a,
            version: VERSION[b.name] ?? '1.0',
          },
          a,
        ]
      : [b, a],
  );
  return {
    backends: set.map(([b, allowed]) => ({ ...b, allowed })),
    allowed: set.filter(([, a]) => a).map(([b]) => b.name),
  };
}

/** LOOK391: the places a machine that was just added can run jobs, after Get ready (see added.ts). */
export function setBackends(
  id: string,
  os: 'linux' | 'macos' | 'windows',
  o: { docker: boolean; kept?: boolean },
): void {
  const k = o.kept ? [kept()] : [];
  SETS[id] =
    os === 'windows'
      ? o.docker
        ? [ok('wsl2', '2.4.8'), ok('docker', '27.1.1')]
        : [
            no('wsl2', 'WSL 2 is not installed.'),
            no('docker', 'Docker is not installed.'),
          ]
      : os === 'macos'
        ? [kept(), ok('tart', '2.20')]
        : o.docker
          ? [ok('docker', '27.1.1'), ...k]
          : [no('docker', 'Docker is not installed.'), ...k];
}
