// The Radar arrangement of Add a machine (CRSP508, D162: ported from the approved prototype, not redesigned): the way
// back and the title, then the wizard on the left and the local piece of the pool map on the right. The wizard is the
// console's own, from the shared wizard part: this template places it and draws no step, lock, Stop or busy state.
import { Page, PageHeader } from '../../../components/layout';
import type { AddMachineTemplateProps } from '../../registry';
import { LocalMap } from './LocalMap';
import { WORDS } from './machinesWords';

export function RadarAddMachine({ title, data, slots }: AddMachineTemplateProps) {
  return (
    <Page>
      {slots.crumbs}
      <PageHeader title={title} />
      <div className="rdr-split">
        <div className="rdr-split__main">{slots.wizard}</div>
        <LocalMap pool={data?.pool} label={WORDS.here} />
      </div>
    </Page>
  );
}
