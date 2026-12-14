// CRSP735, LOOK334 (owner D560-D563): Setup > Machines > one machine, ONE page, no More section and no folded pane:
// what needs a look, the short machine facts, the runners with Add runners, the uptime, the disks, the settings (when it
// works; budget and slots) with the page's one Save bar, and the machine actions. LOOK368: "Jobs on this machine" follows the
// facts (what it runs, the CI budget, capacity now); the runners pane shows only when the machine keeps runners.
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { MachineDetail } from '../../../machines/Machines';
import { MachineDisks, MachineShortFacts, MachineTop } from '../../common/machinePanes';
import { usePageCrumbs } from '../../common/crumbs';
import { MACHINES_PATH, REPOSITORIES_PATH } from '../../common/links';
import { MachineJobsPane, keepsRunners, useJobsModel } from '../../../runnermodel/MachineJobsPane';

export function MachinePage() {
  const { id = '' } = useParams();
  // LOOK368 (D89): Linux jobs need no runner objects, so a machine that keeps no runner has no runners pane.
  const model = useJobsModel(id).result;
  const listRunners = model.state !== 'ready' || keepsRunners(model.data);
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
          <MachineJobsPane machineId={id} />
          {listRunners ? p.runners : null}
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
