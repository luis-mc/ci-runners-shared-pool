// LOOK-RUNNERS (owner 21 Dec 2026; prototype LOOK393 D712, D715, LOOK419 D781), LOOK508 (RES26, owner 27 Dec): the old Add runners address.
// The stand-alone wizard is gone; a link that still points here lands on the machine's Runners tab, where runners are made. With no machine
// in the link it opens Machines filtered to that system.
import { Navigate, useSearchParams } from 'react-router-dom';
import { MACHINES_PATH, machineTabPath } from '../crsp/common/paths';

export function AddRunnersRedirect() {
  const [q] = useSearchParams();
  const machine = q.get('machine');
  const os = q.get('os');
  if (machine) return <Navigate to={machineTabPath(machine, 'runners')} replace />;
  if (os === 'windows' || os === 'macos' || os === 'linux')
    return <Navigate to={`${MACHINES_PATH}?os=${os}`} replace />;
  return <Navigate to={MACHINES_PATH} replace />;
}
