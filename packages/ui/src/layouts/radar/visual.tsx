// LOOK120: Radar's visual: the radar map of the Overview workspace (`layouts/radar/Workspace`, OrbitMap with its
// Map / Tree / Table switch, the gate strip and the details pane), fed by the simulated pool through the console's own
// orbit model (`buildOrbit`). Its Open button goes to the console addresses, which the prototype sends to its screens.
import { useMemo } from 'react';
import { buildOrbit } from './orbitData';
import { Workspace } from './Workspace';
import type { VisualProps } from '../visuals';

export function Visual({ data }: VisualProps) {
  const model = useMemo(() => buildOrbit(data), [data]);
  const n = model.machines.length;
  return (
    <Workspace
      model={model}
      product="crsp"
      centre={`${n} ${n === 1 ? 'machine' : 'machines'}`}
    />
  );
}

