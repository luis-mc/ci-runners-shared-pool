// LOOK388 (owner D689): where a machine's jobs run, grouped by the job system they serve, in the Settings tab. Under the
// runner model (RES24 plan, D87 to D89, D94, D650) only these places exist:
//   Linux jobs run in a fresh container: Docker, Podman or nerdctl (Windows: Docker in WSL 2); a machine with no container
//     engine keeps a Linux runner on the machine itself.
//   Windows jobs run on a kept runner on the machine itself, or in a Hyper-V VM (one kept warm, D94).
//   macOS jobs run on a kept runner on the machine itself, or in a Tart VM (one kept warm, D94).
// A machine shows only what its own system can have; a group the system cannot run is not shown. KVM and Firecracker are not
// places jobs run under this model (Linux jobs are containers, D87), so they are not choices here. One shared choice row per
// place, with its version or the plain reason it cannot be used.
import { Button, CheckRow, Message, Section, Stack, Text } from '@snap/ui';
import type { Schemas } from '../../api/api';
import { BACKEND_WORDS as W } from '../runnermodel/words';

type Machine = Schemas['Machine'];
type Name = Schemas['BackendName'];

interface Group {
  id: 'linux' | 'windows' | 'macos';
  title: string;
  places: readonly Name[];
}

/** The groups a machine of this system has, and the places of each. Nothing else is possible on that system. */
export function backendGroups(m: Machine, engineUsable: boolean): Group[] {
  if (m.os === 'linux')
    return [
      {
        id: 'linux',
        title: W.linuxTitle,
        places: engineUsable ? ['docker', 'podman', 'nerdctl'] : ['docker', 'podman', 'nerdctl', 'persistent'],
      },
    ];
  if (m.os === 'windows')
    return [
      { id: 'linux', title: W.linuxTitle, places: ['wsl2', 'docker'] },
      { id: 'windows', title: W.windowsTitle, places: ['persistent', 'hyperv'] },
    ];
  return [{ id: 'macos', title: W.macosTitle, places: ['persistent', 'tart'] }];
}

export function MachineBackends({
  m,
  allowed,
  onChange,
  admin,
  why,
}: {
  m: Machine;
  allowed: readonly string[];
  onChange: (next: string[]) => void;
  admin: boolean;
  why: string | undefined;
}) {
  const by = new Map(m.backends.map((b) => [b.name, b]));
  const engineUsable = ['docker', 'podman', 'nerdctl'].some(
    (n) => by.get(n as Name)?.usable && allowed.includes(n),
  );
  const groups = backendGroups(m, engineUsable)
    .map((g) => ({ ...g, places: g.places.filter((n) => by.has(n)) }))
    .filter((g) => g.places.length > 0);
  if (groups.length === 0) return null;
  // Only a group with no place turned on is asked about: a machine that already runs its Linux jobs in Docker is not nagged about Podman.
  const unticked = groups
    .filter((g) => !g.places.some((n) => by.get(n)?.usable && allowed.includes(n)))
    .flatMap((g) => g.places.filter((n) => by.get(n)?.usable && !allowed.includes(n)));
  const tick = (n: string, on: boolean) =>
    onChange(on ? [...allowed, n] : allowed.filter((x) => x !== n));
  return (
    <Section title={W.section}>
      <Stack>
        {unticked.length > 0 ? (
          <Message
            tone="needs-you"
            action={<Button onPress={() => onChange([...allowed, ...unticked])}>{W.tick(unticked.map((n) => (W.word[n] ?? n)))}</Button>}
          >
            {W.unticked(unticked.map((n) => (W.word[n] ?? n)))}
          </Message>
        ) : null}
        {groups.map((g) => (
          <Stack gap="tight" key={g.id}>
            <Text>
              <b>{g.title}</b>
            </Text>
            {(() => {
              const usable = g.places.filter((n) => by.get(n)?.usable);
              const used = usable.filter((n) => allowed.includes(n));
              return usable.length > 1 && used.length === 1 ? (
                <Text>{W.usesOne(W.word[used[0] as string] ?? (used[0] as string))}</Text>
              ) : null;
            })()}
            {g.places.map((n) => {
              const b = by.get(n);
              if (!b) return null;
              return (
                <CheckRow
                  key={`${g.id}-${n}`}
                  label={W.place(n, g.id)}
                  checked={allowed.includes(n)}
                  changed={allowed.includes(n) !== m.settings.allowed_backends.includes(n)}
                  onChange={(on) => tick(n, on)}
                  help={b.usable ? (b.version ? `Version ${b.version}` : '') : ''}
                  {...(!admin || !b.usable
                    ? { disabledReason: !admin ? why : (b.reason ?? W.notUsable) }
                    : {})}
                />
              );
            })}
          </Stack>
        ))}
      </Stack>
    </Section>
  );
}
