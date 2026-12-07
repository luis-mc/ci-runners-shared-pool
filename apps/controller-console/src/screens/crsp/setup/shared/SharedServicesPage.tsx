// CRSP724 WP0: Setup > Shared services (the fifth tab), owned by WP-C1. Interim body: the console's list.
import { Page, PageHeader } from '@crsp/ui';
import { SetupShared } from '../../../setup/SetupShared';

export function SharedServicesPage() {
  return (
    <>
      <Page>
        <PageHeader
          title="Shared services"
          lead="What every machine and repository uses."
        />
      </Page>
      <SetupShared />
    </>
  );
}
