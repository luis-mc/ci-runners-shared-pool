// LOOK120: the visual page of the bulletin layout: its pool map (CRSP536), the seven gates a job passes and the two
// trees with a wire from each running job to its slot, drawn by the layout's own BulletinPoolMap on the shared
// PoolTree. It reads the console-shaped pool (`data`) unchanged.
import { BulletinBoard } from './overview/Board';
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

/** LOOK264 (D458): the Board picture (each repository a lane, its jobs as chips by step), drawn from the board lanes every picture gets (`data.view.board`). Here, so the build keeps it in Bulletin's visual chunk. */
export function BoardVisual({ data }: VisualProps) {
  return data.view?.board ? <BulletinBoard board={data.view.board} /> : null;
}
