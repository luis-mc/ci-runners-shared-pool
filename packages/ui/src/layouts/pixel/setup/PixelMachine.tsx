// The Pixel arrangement of one Machine (CRSP581): the machine's sprite beside its name, the one action with its line, the
// plates that jump to the sections on the left, the sections on the right, the edit bar at the foot. The sections, the
// action and the edit bar are the console's own parts.
import { useRef } from 'react';
import { PageHeader } from '../../../components/layout';
import type { MachineTemplateProps } from '../../registry';
import { Sprite } from '../Sprite';
import { SectionIndex } from './SectionIndex';

export function PixelMachine({ title, lead, data, slots }: MachineTemplateProps) {
  const body = useRef<HTMLDivElement>(null);
  const off = data?.pool?.machines.find((m) => m.id === data.machineId)?.online === false;
  return (
    <>
      <div className="px-machinehead">
        <span className="px-machinehead__sprite" data-off={off ? 'true' : undefined}>
          <Sprite name={off ? 'machine-off' : 'machine'} size={4} />
        </span>
        <PageHeader title={title} lead={lead} />
      </div>
      <p className="px-stopbar">
        {slots.action}
        {data?.hint ? <span className="px-hint">{data.hint}</span> : null}
      </p>
      {slots.notices}
      <div className="px-machinebody">
        <aside className="px-machineside">
          <SectionIndex body={body} />
        </aside>
        <div className="px-sections" ref={body}>
          {slots.sections}
        </div>
      </div>
      {slots.edit}
      {slots.dialogs}
    </>
  );
}
