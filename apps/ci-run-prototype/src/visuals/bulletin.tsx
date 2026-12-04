// LOOK120: the visual page of the bulletin layout: its pool map (CRSP536), the seven gates a job passes and the two
// trees with a wire from each running job to its slot, drawn by the layout's own BulletinPoolMap on the shared
// PoolTree. It reads the console-shaped pool (`data`) unchanged. Would need an export from @crsp/ui if adopted.
import { BulletinPoolMap } from '../../../../packages/ui/src/layouts/bulletin/pool/BulletinPoolMap';
import type { LayoutVisual, VisualProps } from './types';

function BulletinVisual({ data }: VisualProps) {
  return <BulletinPoolMap data={data} />;
}

export const visual: LayoutVisual = {
  name: 'Pool map',
  path: 'map',
  lead: 'The seven gates a job passes, the jobs on one side and the machine slots on the other, a wire from each running job to its slot.',
  plain: undefined,
  Component: BulletinVisual,
};
