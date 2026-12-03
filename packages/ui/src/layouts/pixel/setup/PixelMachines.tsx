// The Pixel arrangement of Machines (CRSP581): a yard strip with one small machine for each machine in the pool, then the
// list with its Action column and the page's one action. The list and the action are the console's own parts.
import { Page } from '../../../components/layout';
import type { MachinesTemplateProps } from '../../registry';
import { Sprite } from '../Sprite';
import { SETUP_WORDS as W } from './setupWords';

export function PixelMachines({ data, slots }: MachinesTemplateProps) {
  const names = data?.pool?.machines ?? [];
  return (
    <Page>
      {names.length > 0 ? (
        <ul className="px-yardline" aria-label={W.yard}>
          {names.map((m) => (
            <li key={m.id} data-off={m.online ? undefined : 'true'}>
              <Sprite name={m.online ? 'machine' : 'machine-off'} size={3} />
            </li>
          ))}
        </ul>
      ) : null}
      <div className="px-setup">
        {slots.listWithActions ?? slots.list}
        {slots.actions}
      </div>
    </Page>
  );
}
