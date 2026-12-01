// The Radar arrangement of Machines (CRSP508, D162: ported from the approved prototype, not redesigned): the list and
// its one action on the left, the local piece of the pool map on the right, the pool size cards under both. The list,
// the cards and the action are the console's own parts.
import { Page } from '../../../components/layout';
import type { MachinesTemplateProps } from '../../registry';
import { LocalMap } from './LocalMap';
import { WORDS } from './machinesWords';

export function RadarMachines({ data, slots }: MachinesTemplateProps) {
  return (
    <Page>
      <div className="rdr-split">
        <div className="rdr-split__main">
          {slots.list}
          {slots.actions}
        </div>
        <LocalMap pool={data?.pool} label={WORDS.here} />
      </div>
      {slots.sizes}
    </Page>
  );
}
