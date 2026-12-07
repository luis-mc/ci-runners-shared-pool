// LOOK120: Radar's visual: the radar map of the Overview workspace (`layouts/radar/Workspace`, OrbitMap with its
// Map / Tree / Table switch, the gate strip and the details pane), fed by the simulated pool through the console's own
// orbit model (`buildOrbit`). Its Open button goes to the console addresses, which the prototype sends to its screens.
import { useMemo } from 'react';
import { buildOrbit } from '../../../../packages/ui/src/layouts/radar/orbitData';
import { Workspace } from '../../../../packages/ui/src/layouts/radar/Workspace';
import type { LayoutVisual, VisualProps } from './types';

function RadarVisual({ data, view }: VisualProps) {
  const model = useMemo(() => buildOrbit(data), [data]);
  const n = model.machines.length;
  return (
    <Workspace
      model={model}
      product="crsp"
      centre={`${n} ${n === 1 ? 'machine' : 'machines'}`}
      view={view === 'tree' ? 'tree' : view === 'table' ? 'table' : 'map'}
    />
  );
}

export const visual: LayoutVisual = {
  name: 'Radar',
  path: 'radar',
  views: [
    { value: 'visual', label: 'Radar' },
    { value: 'tree', label: 'Tree' },
    { value: 'table', label: 'Table' },
  ],
  lead: 'The pool as a radar: machines and their slots on the inner ring, repositories on the rim, a waiting job on the ring of the gate that stops it. Pick a node, then Open.',
  Component: RadarVisual,
};
