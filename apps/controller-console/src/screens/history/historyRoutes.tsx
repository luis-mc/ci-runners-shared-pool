// LOOK165: the address of Pool > History. The switch task wires `historyRoute` into the route tree; this task does not
// touch App.tsx or the nav.
import { Route } from 'react-router-dom';
import { later } from '../lazy';

const HistoryPage = later(() => import('./HistoryPage').then((m) => m.HistoryPage), {
  heading: 'History',
});

export const historyRoute = <Route path="pool/history" element={<HistoryPage />} />;
