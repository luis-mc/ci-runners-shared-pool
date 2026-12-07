// CRSP724 WP0: Setup > Machines, owned by WP-C2. Interim body: the console's machine list.
import { Page, PageHeader } from '@crsp/ui';
import { MachinesList } from '../../../machines/Machines';

export function MachinesPage() {
  return (
    <>
      <Page>
        <PageHeader
          title="Machines"
          lead="Every machine in the pool."
          cli="crsp machine list"
        />
      </Page>
      <MachinesList />
    </>
  );
}
