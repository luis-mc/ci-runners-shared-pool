// The way into "Get this machine ready" from the machine's own page (CRSP711, DEP13). When a backend the machine's
// runners need, or any backend that runs Linux, is missing, not running or not usable, a Needs you note says what
// and its button opens the wizard; Continue leads back here. Nothing is shown when all is usable.
import { useClient, unwrap, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { ReadyDoor } from '../dependencies/ReadyDoor';
import type { RunnerKind, RunnerOS } from '../dependencies/plan';

type Machine = Schemas['Machine'];
type Runner = Pick<Schemas['Runner'], 'backend' | 'os' | 'kind'>;

/** The backends that run Linux jobs in a container or a distro. */
const LINUX_BACKENDS: readonly string[] = ['docker', 'podman', 'nerdctl', 'wsl2'];

const BACKEND_WORDS: Record<string, string> = {
  docker: 'Docker',
  podman: 'Podman',
  nerdctl: 'nerdctl',
  wsl2: 'WSL2',
  hyperv: 'Hyper-V',
  kvm: 'KVM',
  tart: 'Tart',
  firecracker: 'Firecracker',
};

export interface ReadyNeed {
  words: string;
  os: RunnerOS;
  kind: RunnerKind;
}

/** What the machine lacks, or `undefined` when nothing is missing. `runners` are the runners of this machine. */
export function readyNeed(
  m: Pick<Machine, 'name' | 'online' | 'backends'>,
  runners: readonly Runner[],
): ReadyNeed | undefined {
  if (!m.online) return undefined;
  const state = (name: string) => m.backends.find((b) => b.name === name);
  const usable = (name: string) => state(name)?.usable === true;
  // The backends the runners need that do not answer (a runner on the machine itself needs none).
  const needed = runners.filter((r) => r.backend !== 'persistent' && !usable(r.backend));
  const names = new Set(needed.map((r) => r.backend));
  // No backend that runs Linux answers: name each one the machine reports, else say no engine answers.
  const noLinux = !LINUX_BACKENDS.some(usable);
  if (noLinux)
    for (const b of m.backends) if (LINUX_BACKENDS.includes(b.name)) names.add(b.name);
  if (names.size === 0 && !noLinux) return undefined;
  // LOOK368 (D88, D89): a Windows or macOS machine without Docker runs its own system's jobs on kept runners; it is
  // ready. Only a Linux machine, or a runner that needs an engine, asks for one.
  if (names.size === 0 && 'os' in m && m.os !== 'linux') return undefined;
  const first = needed[0];
  const os: RunnerOS = first ? first.os : 'linux';
  const kind: RunnerKind = first ? first.kind : 'ephemeral';
  if (names.size === 0) {
    return {
      words: `No container engine answers on ${m.name}. Linux runners need one.`,
      os,
      kind,
    };
  }
  // In the order the machine lists its backends, the others after.
  const order = (n: string) => {
    const i = m.backends.findIndex((b) => b.name === n);
    return i < 0 ? m.backends.length : i;
  };
  const parts = [...names]
    .sort((a, b) => order(a) - order(b))
    .map((n) => {
      const word = BACKEND_WORDS[n] ?? n;
      return state(n)?.present === true ? `${word} is not running` : `${word} is missing`;
    });
  return {
    words: `${m.name} is not ready to run its runners: ${parts.join(', ')}.`,
    os,
    kind,
  };
}

export function MachineReady({ m }: { m: Machine }) {
  const client = useClient();
  const { result } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/runners', {
          params: { query: { machine_id: m.id } },
          signal,
        }),
      ),
    [m.id],
  );
  if (result.state !== 'ready') return null;
  const need = readyNeed(
    m,
    result.data.items.filter((r) => r.machine_id === m.id),
  );
  if (!need) return null;
  return (
    <ReadyDoor
      machine={m}
      os={need.os}
      kind={need.kind}
      back={`/pool/machines/${m.id}`}
      words={need.words}
    />
  );
}
