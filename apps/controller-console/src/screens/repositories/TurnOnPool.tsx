// The "Turn on the pool" wizard (web-console 4.1 and 4.3, R5.18; CRSP514): Pick, Review, Apply, Done, drawn by the
// one repository wizard (RepositoryWizard). The stored plan id is in the address (?plan=), so a reload or the way
// back from Add runners reads the outcome from the server.
import { Breadcrumbs, Page, PageHeader } from '@crsp/ui';
import { RepositoryWizard } from './RepositoryWizard';
import { WIZARD_GUIDE } from './poolWizard';

/** What each step does and what it does not touch (content.md, Turn on and Turn off words). */
export const TURN_ON_GUIDE = WIZARD_GUIDE.on;

export function TurnOnPoolWizard({ onDone }: { onDone?: () => void }) {
  return <RepositoryWizard dir="on" pick onDone={onDone} />;
}

export function TurnOnPoolPage() {
  return (
    <Page>
      <Breadcrumbs
        trail={[
          { to: '/setup/repositories', label: 'Repositories' },
          { label: 'Turn on the pool' },
        ]}
      />
      <PageHeader title="Turn on the pool" />
      <TurnOnPoolWizard />
    </Page>
  );
}
