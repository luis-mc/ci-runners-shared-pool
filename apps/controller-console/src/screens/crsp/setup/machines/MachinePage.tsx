// CRSP735 (prototype `machine7.tsx`): Setup > Machines > one machine, ONE page that merges the Pool machine page and the
// Setup one. The prototype's panes come first (what needs a look, the load, the jobs here, runners, disks, job stats,
// busy slots, machine facts); the actions of the machine (pause, restart the service, remove) and its recovery sit
// right under what needs a look. CRSP763 (D410): the panes sit in the prototype's tabs (Overview, Runners, Jobs,
// Settings, Health); the console's settings (limits, uptime, when it works, Docker disk, backends, budget and slots,
// pool size) are the Settings tab, with the Save bar of the page.
import { Section } from '@crsp/ui';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { MachineDetail } from '../../../machines/Machines';
import { MachinePanes } from '../../common/machinePanes';
import { usePageCrumbs } from '../../../../shell/pageCrumbs';
import { MACHINES_PATH, REPOSITORIES_PATH } from '../../common/links';

export function MachinePage() {
  const { id = '' } = useParams();
  return (
    <MachineDetail
      compose={(p) => (
        <MachineTrail id={id} name={p.m.name}>
          <MachinePanes
            m={p.m}
            notices={
              <>
                {p.notices}
                {p.recovery}
              </>
            }
            settings={
              <>
                <Section title="Facts">{p.facts}</Section>
                {p.runners}
                {p.limits}
                {p.uptime}
                {p.policy}
                {p.docker}
                {p.form}
                {p.status}
              </>
            }
          />
          {p.actions}
          {p.edit}
          {p.dialogs}
        </MachineTrail>
      )}
    />
  );
}

function MachineTrail({
  name,
  children,
}: {
  id: string;
  name: string;
  children: ReactNode;
}) {
  usePageCrumbs([
    { label: 'Setup', to: REPOSITORIES_PATH },
    { label: 'Machines', to: MACHINES_PATH },
    { label: name },
  ]);
  return <>{children}</>;
}
