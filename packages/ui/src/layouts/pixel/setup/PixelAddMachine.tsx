// The Pixel arrangement of Add a machine (CRSP581): the way back and the title with a machine sprite, then the wizard in
// its pane. The wizard is the console's own, from the shared wizard part: this template places it and draws no step,
// lock, Stop or busy state.
import { Page, PageHeader } from '../../../components/layout';
import type { AddMachineTemplateProps } from '../../registry';
import { Sprite } from '../Sprite';

export function PixelAddMachine({ title, lead, slots }: AddMachineTemplateProps) {
  return (
    <Page>
      {slots.crumbs}
      <div className="px-machinehead">
        <span className="px-machinehead__sprite">
          <Sprite name="machine" size={4} />
        </span>
        <PageHeader title={title} lead={lead} />
      </div>
      <div className="px-setup">{slots.wizard}</div>
    </Page>
  );
}
