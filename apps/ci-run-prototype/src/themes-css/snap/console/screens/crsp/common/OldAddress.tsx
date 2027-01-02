// An address from before the CRSP port (the old Now, History, Setup and Pool tabs, the old Shared Pool page and
// the old Machines and Runners lists) opens the page that replaced it, so a bookmark or a saved link still works (CRSP773, owner decision
// D432). The table is `screens/doctor/serverLinks.ts`; an address it does not know is Not found.
import { Navigate, useLocation } from 'react-router-dom';
import { consoleAddress } from '../../doctor/serverLinks';
import { NotFound } from '../../Later';

export function OldAddress() {
  const { pathname, search, hash } = useLocation();
  const from = pathname + search + hash;
  const to = consoleAddress(from);
  if (to === from) return <NotFound />;
  return <Navigate to={to} replace />;
}
