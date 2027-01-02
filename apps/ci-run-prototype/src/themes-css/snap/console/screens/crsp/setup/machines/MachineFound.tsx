// LOOK413 (owner D771): what crsp found on the machine, read only. The old "How jobs run" check boxes looked editable but were facts:
// the version of WSL 2 and Docker, how Windows jobs run on this machine, and the state of Hyper-V. Hyper-V off says crsp turns it on by
// itself when Windows VM jobs start (one restart; operations D276). Shared parts only.
import { FactGrid, Pane } from '@snap/ui';
import type { Schemas } from '../../../../api/api';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';

type Machine = Schemas['Machine'];
type Backend = Machine['backends'][number];

const NAME: Record<string, string> = {
  wsl2: W.foundWsl,
  docker: W.foundDocker,
  podman: W.foundPodman,
  nerdctl: W.foundNerdctl,
  tart: W.foundTart,
  hyperv: W.foundHyperV,
};

function valueOf(m: Machine, b: Backend): string {
  if (b.name === 'persistent')
    return m.os === 'windows'
      ? W.windowsOnMachine
      : m.os === 'macos'
        ? W.macOnMachine
        : W.linuxOnMachine;
  if (b.name === 'hyperv' && !b.usable) return W.hypervOff;
  if (b.name === 'hyperv')
    return b.allowed ? W.hypervOn(b.version) : W.installedUnused(b.version);
  if (!b.usable) return b.present ? (b.reason ?? W.notInstalled) : W.notInstalled;
  if (!b.allowed) return W.installedUnused(b.version);
  return b.version ? W.version(b.version) : W.notInstalled;
}

export function MachineFound({ m }: { m: Machine }) {
  // LOOK454: how Windows or macOS jobs run on the machine is said once, by the Jobs lines of the Overview.
  const items = m.backends
    .filter((b) => b.name !== 'persistent')
    .map((b) => ({
      name:
        b.name === 'persistent'
          ? m.os === 'windows'
            ? W.foundWindows
            : m.os === 'macos'
              ? W.foundMac
              : W.foundLinux
          : (NAME[b.name] ?? b.name),
      value: valueOf(m, b),
    }));
  if (items.length === 0) return null;
  return (
    <Pane title={W.foundTitle} id="found">
      <FactGrid dense items={items} />
    </Pane>
  );
}
