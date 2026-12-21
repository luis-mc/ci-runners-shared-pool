// The route of Queue analysis (LOOK176, Q-X4): the page moved from Pool to Analytics. It is a More row of Analytics and
// answers at `/analytics/queue`; its old address under Pool is Not found.
import { Page, PageHeader } from '@crsp/ui';
import { Route } from 'react-router-dom';
import { later } from '../lazy';
import { QUEUE_ANALYSIS_PATH } from './paths';

const QueuePlan = later(() => import('../pool/QueuePlan').then((m) => m.QueuePlan));

function QueueAnalysis() {
  return (
    <Page>
      <PageHeader
        title="Queue analysis"
        lead="What waits, why it waits and where running jobs are going."
        cli="crsp job list --state queued"
      />
      <QueuePlan />
    </Page>
  );
}

export { QUEUE_ANALYSIS_PATH };
export const queueRoute = <Route path="analytics/queue" element={<QueueAnalysis />} />;
