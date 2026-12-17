// CRSP734 (prototype `AddRepoWizardScreen`): Setup > Repositories > Add a repository. Repository, Add, Done.
import { Message, Page, PageHeader, Text } from '@snap/ui';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { InstallAppButton } from '../../../repositories/InstallApp';
import { allRepositories } from '../../../repositories/plans';
import { usePublicRepositories } from '../../../repositories/publicRepositories';
import { whyNotAdd } from './operation';
import { RepoOperationWizard } from './RepoOperationWizard';
import { SETUP_WORDS as W } from './words';

export function AddRepositoryPage() {
  const client = useClient();
  const [params] = useSearchParams();
  const { result, reload } = useLoad(() => allRepositories(client), []);
  const { enabled } = usePublicRepositories();
  const [choice, setChoice] = useState<number | undefined>(undefined);
  const rows = result.state === 'ready' ? result.data.items : [];
  const choices = rows.map((repository) => ({
    repository,
    why: whyNotAdd(repository, enabled),
  }));
  const free = choices.filter((c) => c.why === undefined);
  const asked = Number(params.get('repo'));
  const wanted = choice ?? (asked || undefined);
  // A stored plan names the repository by its steps: the log shows it without a choice.
  const repository = rows.find((r) => r.id === wanted) ?? free[0]?.repository ?? rows[0];
  return (
    <Page>
      <PageHeader title={W.addTitle} lead={W.addLead} />
      {result.state === 'loading' ? (
        <Text tone="muted">Reading your repositories from GitHub.</Text>
      ) : null}
      {result.state === 'failed' ? (
        <Message tone="problem">Could not read the repositories.</Message>
      ) : null}
      {result.state === 'ready' ? (
        <>
          <RepoOperationWizard
            kind="add"
            repository={repository}
            choices={choices}
            onChoose={setChoice}
          />
          <Text>
            The crsp App sees {rows.length}{' '}
            {rows.length === 1 ? 'repository' : 'repositories'}. {W.addMissing}{' '}
            <InstallAppButton label="Install the App on more" onReturn={reload} />
          </Text>
        </>
      ) : null}
    </Page>
  );
}
