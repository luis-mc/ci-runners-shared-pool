// The route of the commit checks page: `/runs/checks/:sha`. Built beside the old pages; the switch task of the
// release wires it into the app (port2/common.md).
import { Route } from 'react-router-dom';
import { ChecksPage } from './ChecksPage';

export const checksRoute = <Route path="runs/checks/:sha" element={<ChecksPage />} />;
