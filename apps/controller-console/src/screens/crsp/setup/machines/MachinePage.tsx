// CRSP735, LOOK334 (owner D560-D563, D598): Setup > Machines > one machine, ONE page, no tabs and no folded pane: what
// needs a look, the short machine facts, the runners with Add runners, the uptime, the disks, the settings (when it
// works, backends, budget and slots, the hook wait and the CPU cap, the Docker disk) with the page's one Save bar, and
// the machine actions. LOOK327 (D599): no load, no jobs running here, no job stats and no busy slots.
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { MachineDetail } from '../../../machines/Machines';
import { MachineDisks, MachineShortFacts, MachineTop } from '../../common/machinePanes';
import { usePageCrumbs } from '../../../../shell/pageCrumbs';
import { MACHINES_PATH, REPOSITORIES_PATH } from '../../common/links';

export function MachinePage() {
  const { id = '' } = useParams();
  return (
    <MachineDetail
      compose={(p) => (
        <MachineTrail id={id} name={p.m.name}>
          <MachineTop
            m={p.m}
            notices={
              <>
                {p.notices}
                {p.recovery}
              </>
            }
          />
          <MachineShortFacts m={p.m} />
          {p.runners}
          {p.uptime}
          <MachineDisks m={p.m} />
          {p.settings}
          {p.actions}
          {p.status}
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
