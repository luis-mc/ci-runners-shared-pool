// Setup > Shared services > Image registry (LOOK187, prototype `RegistryScreen`): one place line, the lead, then the
// registry as the console has it (budgets, recommendations, one row per image). The Setup switch task (P38) wires
// the route `/setup/shared/registry`; this file only exports the element.
import { Page, PageHeader } from '@crsp/ui';
import { RegistryTab } from './RegistryTab';

export function RegistryPage() {
  return (
    <Page>
      <PageHeader
        title="Image registry"
        lead="The pool keeps a mirror of the images jobs pull, so a pull comes from your own network first."
      />
      <RegistryTab />
    </Page>
  );
}
