// CRSP724 WP0: Setup > Repositories, owned by WP-C1. Interim body: the console's list until the prototype page replaces it.
import { Page, PageHeader } from '@crsp/ui';
import { RepositoriesList } from '../../../repositories/Repositories';

export function RepositoriesPage() {
  return (
    <>
      <Page>
        <PageHeader
          title="Repositories"
          lead="Which repositories use the pool."
          cli="crsp repo list"
        />
      </Page>
      <RepositoriesList />
    </>
  );
}
