// LOOK430 (owner D771, LOOK454): what crsp found on the machine, read only: the version of WSL 2 and Docker, how jobs run on this
// machine, and the state of Hyper-V. How Windows or macOS jobs run is said once, by the Overview, so the list leaves it out.
import { FactGrid, Pane } from '@crsp/ui';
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

function valueOf(b: Backend): string {
  if (b.name === 'hyperv' && !b.usable) return W.hypervOff;
  if (b.name === 'hyperv')
    return b.allowed ? W.hypervOn(b.version) : W.installedUnused(b.version);
  if (!b.usable) return b.present ? (b.reason ?? W.notInstalled) : W.notInstalled;
  if (!b.allowed) return W.installedUnused(b.version);
  return b.version ? W.version(b.version) : W.notInstalled;
}

export function MachineFound({ m }: { m: Machine }) {
  const items = m.backends
    .filter((b) => b.name !== 'persistent')
    .map((b) => ({ name: NAME[b.name] ?? b.name, value: valueOf(b) }));
  if (items.length === 0) return null;
  return (
    <Pane title={W.foundTitle} id="found">
      <FactGrid dense items={items} />
    </Pane>
  );
}
