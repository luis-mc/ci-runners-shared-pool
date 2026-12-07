// CRSP734 (prototype `RemoveRepoWizardScreen`): Setup > Repositories > one repository > Remove. Review, Remove, Done.
import { Message, Page, PageHeader, Text } from '@crsp/ui';
import { useParams } from 'react-router-dom';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { whyNotRemove } from './operation';
import { RepoOperationWizard } from './RepoOperationWizard';
import { SETUP_WORDS as W } from './words';

export function RemoveRepositoryPage() {
  const { owner = '', name = '' } = useParams();
  const client = useClient();
  const { result } = useLoad(async () => {
    const list = await unwrap(
      client.GET('/api/v1/github/repositories', {
        params: { query: { q: name, limit: 100 } },
      }),
    );
    return list.items.find((r) => r.owner === owner && r.name === name);
  }, [owner, name]);
  const repository = result.state === 'ready' ? result.data : undefined;
  return (
    <Page>
      <PageHeader title={`${W.removeTitle}: ${name}`} lead={W.removeLead} />
      {result.state === 'loading' ? (
        <Text tone="muted">Reading the repository from GitHub.</Text>
      ) : null}
      {result.state === 'failed' ? (
        <Message tone="problem">Could not read the repository.</Message>
      ) : null}
      {result.state === 'ready' && !repository ? (
        <Message tone="problem">{`${owner}/${name} is not listed. Install the App on it.`}</Message>
      ) : null}
      {result.state === 'ready' && repository ? (
        <RepoOperationWizard
          kind="remove"
          repository={repository}
          blocked={whyNotRemove(repository)}
        />
      ) : null}
    </Page>
  );
}
