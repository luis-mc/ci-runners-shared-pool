// CRSP511: the Bulletin Pool body, in the approved prototype's arrangement: the title and its line, the four counts as
// large tiles, then the open tab (the queue plan, the running jobs and the routing labels as boxes in the colours of
// the prototype). The row of tabs goes into the frame's second menu row. The counts, the tabs and the open tab are the
// console's own parts. The Overview tab draws the pool map (`BulletinPoolMap`, from the shared PoolTree) between the counts and the boxes.
import { Page, PageHeader } from '../../../components/layout';
import type { PoolTemplateProps } from '../../registry';
import { BulletinPoolMap } from './BulletinPoolMap';

export function BulletinPool({ title, lead, data, slots }: PoolTemplateProps) {
  return (
    <Page>
      <PageHeader title={title} lead={lead} cli={data?.cli} />
      {slots.tabs}
      {slots.tiles ? <div className="bulletin-counts">{slots.tiles}</div> : null}
      {data?.tab === 'overview' && data.overview ? (
        <BulletinPoolMap data={data.overview} />
      ) : null}
      <div className="bulletin-pool">{slots.outlet}</div>
    </Page>
  );
}
