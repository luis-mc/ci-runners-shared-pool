// CRSP511: the Bulletin Pool body, in the approved prototype's arrangement: the title and its line, the four counts as
// large tiles, then the open tab (the queue plan, the running jobs and the routing labels as boxes in the colours of
// the prototype). The row of tabs goes into the frame's second menu row. The counts, the tabs and the open tab are the
// console's own parts. The pool map of the prototype is not drawn yet: the Overview tab shows the boxes only.
import { Page, PageHeader } from '../../../components/layout';
import type { PoolTemplateProps } from '../../registry';

export function BulletinPool({ title, lead, data, slots }: PoolTemplateProps) {
  return (
    <Page>
      <PageHeader title={title} lead={lead} cli={data?.cli} />
      {slots.tabs}
      {slots.tiles ? <div className="bulletin-counts">{slots.tiles}</div> : null}
      <div className="bulletin-pool">{slots.outlet}</div>
    </Page>
  );
}
