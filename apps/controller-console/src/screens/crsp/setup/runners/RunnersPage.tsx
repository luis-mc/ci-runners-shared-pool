// CRSP724 WP0: Setup > Runners, owned by WP-C2. Interim body: the console's runner list.
import { Page, PageHeader } from '@crsp/ui';
import { RunnersList } from '../../../runners/Runners';

export function RunnersPage() {
  return (
    <>
      <Page>
        <PageHeader title="Runners" lead="Every runner of the pool." />
      </Page>
      <RunnersList />
    </>
  );
}
