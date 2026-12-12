// Setup > Pool configuration > GitHub App tab (LOOK192, prototype `GithubScreen`; LOOK329 made it a tab): the App with
// its webhooks and owners. LOOK329 (owner): the pool name and its rename are in the Pool tab only. The page draws its
// body; the frame of the tabs (PoolServiceFrame) gives the title and the tab row.
import { Text } from '@snap/ui';
import { useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { GithubAppPane } from '../repositories/Repositories';
import { allRepositories } from '../repositories/plans';

export function GithubPage() {
  const client = useClient();
  const { result, reload } = useLoad(() => allRepositories(client), []);
  return (
    <>
      <Text tone="muted">The crsp App and whether its webhooks deliver.</Text>
      <Load result={result} what="the repositories" reload={reload}>
        {(data) => <GithubAppPane items={data.items} />}
      </Load>
    </>
  );
}
