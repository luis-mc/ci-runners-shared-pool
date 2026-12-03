// LOOK101: the Prompt Pool body in the approved prototype's arrangement: the title and its line, the pool's four counts in
// one block that reads as command output, then the open tab (the queue plan, the running jobs and the routing labels as
// blocks of the same look). The row of tabs is drawn in the frame's second menu row. The counts, the tabs and the open
// tab are the console's own parts; the counts come as data and are drawn here like the Overview's.
import { Page, PageHeader } from '../../../components/layout';
import type { PoolTemplateProps } from '../../registry';
import { PoolTiles } from './PoolTiles';

export function PromptPool({ title, lead, data, slots, children }: PoolTemplateProps) {
  if (!data) return <>{children}</>;
  return (
    <Page>
      <PageHeader title={title} lead={lead} />
      {slots.tabs}
      <div className="pov pov-pool">
        {slots.tiles && data.counts ? <PoolTiles counts={data.counts} /> : slots.tiles}
        <div className="pov-pool__tab">{slots.outlet}</div>
      </div>
    </Page>
  );
}
