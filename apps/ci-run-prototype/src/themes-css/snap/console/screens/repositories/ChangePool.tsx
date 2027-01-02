// The Turn on, Turn off and Repair wizard of Pool setup (CRSP340; CRSP514): the route
// /pool/repositories/change?to=on|off|repair&repo=<id> opens the one repository wizard (RepositoryWizard) with the ticks of
// Pool setup, so Pick is already done. Turn on and Repair: Pick, Review, Apply, Done. Turn off: Pick, Review, Apply,
// Done. The plan id is kept in the address (?plan=) so a reload reads the outcome.
import { Page, PageHeader } from '@snap/ui';
import { useSearchParams } from 'react-router-dom';
import { RepositoryWizard } from './RepositoryWizard';
import { WIZARD_NAME, type Dir } from './poolWizard';

export type { Dir } from './poolWizard';

export function ChangePoolWizard() {
  const [params] = useSearchParams();
  const raw = params.get('to');
  const dir: Dir = raw === 'off' || raw === 'repair' ? raw : 'on';
  return (
    <Page>
      {/* CRSP738: the page's own title; under Setup the tab layout gave it one, on the Pool route nothing else does. */}
      <PageHeader title={WIZARD_NAME[dir]} />
      <RepositoryWizard dir={dir} pick={false} />
    </Page>
  );
}
