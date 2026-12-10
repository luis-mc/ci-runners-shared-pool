// LOOK120: the visual page of the bulletin layout: its pool map (CRSP536), the seven gates a job passes and the two
// trees with a wire from each running job to its slot, drawn by the layout's own BulletinPoolMap on the shared
// PoolTree. It reads the console-shaped pool (`data`) unchanged.
import { BulletinPoolMap } from './pool/BulletinPoolMap';
import type { VisualProps } from '../visuals';

export function Visual({ data, view, jobPath, machinePath }: VisualProps) {
  // CRSP770: a page that picks the Map (`view` set) gets the map without its own Map / Tree / Table switch.
  return (
    <BulletinPoolMap
      data={data}
      fixedMap={view === 'map'}
      jobPath={jobPath}
      machinePath={machinePath}
    />
  );
}
