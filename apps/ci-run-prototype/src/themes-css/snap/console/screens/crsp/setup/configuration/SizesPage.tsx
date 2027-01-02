// LOOK460 (owner D819, 17 Dec): Setup > Pool > Job sizes, the tab that holds the size classes and the cost table.
import { PoolServiceFrame } from './PoolServiceFrame';
import { JobSizesTab } from './JobSizesTab';

export function SizesPage() {
  return (
    <PoolServiceFrame>
      <JobSizesTab />
    </PoolServiceFrame>
  );
}
