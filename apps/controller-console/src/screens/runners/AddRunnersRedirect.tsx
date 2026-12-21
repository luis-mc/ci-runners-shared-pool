// LOOK-RUNNERS (owner 21 Dec 2026; prototype LOOK393 D712, D715, LOOK419 D781): the old Add runners address. The stand-alone wizard
// and the Add form are gone; a link that still points here lands on the machine's Runners tab. With no machine in the link it finds
// the first machine of that system; with none, it offers Add a machine for that system.
import { Empty, LinkButton, Page, PageHeader } from '@crsp/ui';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useMachines } from '../../api/machines';
import { Load } from '../common';
import { MACHINES_PATH, MACHINE_ADD_PATH, machineTabPath } from '../crsp/common/paths';
import { KEPT_WORDS as K, SYSTEM_WORD } from '../runnermodel/words';

export function AddRunnersRedirect() {
  const [q] = useSearchParams();
  const machine = q.get('machine');
  const os = q.get('os');
  const machines = useMachines().result;
  if (machine) return <Navigate to={machineTabPath(machine, 'runners')} replace />;
  if (os !== 'windows' && os !== 'macos' && os !== 'linux')
    return <Navigate to={MACHINES_PATH} replace />;
  return (
    <Page>
      <PageHeader title={K.placingTitle} />
      <Load result={machines} what="the machines" reload={() => undefined}>
        {(data) => {
          // The first machine that runs the system and is not stopped; a Linux need needs none (fresh containers).
          const target =
            data.items.find((m) => m.os === os && m.state === 'active') ??
            data.items.find((m) => m.os === os);
          if (target)
            return <Navigate to={machineTabPath(target.id, 'runners')} replace />;
          const word = SYSTEM_WORD[os];
          return (
            <Empty
              title={K.noMachineFor(word)}
              action={
                <LinkButton to={`${MACHINE_ADD_PATH}?os=${os}`}>
                  {K.addMachineFor(word)}
                </LinkButton>
              }
            />
          );
        }}
      </Load>
    </Page>
  );
}
