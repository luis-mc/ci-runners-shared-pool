// The Turn on, Turn off and Repair wizard of Pool setup (CRSP340; CRSP514): the route
// /setup/repositories/change?to=on|off|repair&repo=<id> opens the one repository wizard (RepositoryWizard) with the ticks of
// Pool setup, so Pick is already done. Turn on and Repair: Pick, Review, Apply, Done. Turn off: Pick, Review, Apply,
// Done. The plan id is kept in the address (?plan=) so a reload reads the outcome.
import { Page } from '@crsp/ui';
import { useSearchParams } from 'react-router-dom';
import { RepositoryWizard } from './RepositoryWizard';
import type { Dir } from './poolWizard';

export type { Dir } from './poolWizard';

export function ChangePoolWizard() {
  const [params] = useSearchParams();
  const raw = params.get('to');
  const dir: Dir = raw === 'off' || raw === 'repair' ? raw : 'on';
  return (
    <Page>
      <RepositoryWizard dir={dir} pick={false} />
    </Page>
  );
}
