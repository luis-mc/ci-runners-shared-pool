// Setup > Shared services > GitHub App (LOOK192, prototype `GithubScreen`): one place line, the App with its webhooks and
// owners, and the name of the pool with the way to rename it.
import {
  Breadcrumbs,
  Button,
  Facts,
  Page,
  PageHeader,
  Section,
  Text,
  TextLink,
} from '@crsp/ui';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { GithubAppPane } from '../repositories/Repositories';
import { allRepositories } from '../repositories/plans';

export function GithubPage() {
  const client = useClient();
  const { result, reload } = useLoad(() => allRepositories(client), []);
  return (
    <Page>
      <Breadcrumbs
        trail={[
          { to: '/setup/shared', label: 'Shared services' },
          { label: 'GitHub App' },
        ]}
        back="Back to {name}"
      />
      <PageHeader
        title="GitHub App"
        lead="The crsp App, whether its webhooks deliver, and the name of the pool."
      />
      <Load result={result} what="the repositories" reload={reload}>
        {(data) => <GithubAppPane items={data.items} />}
      </Load>
      <PoolNameSection />
    </Page>
  );
}

/** The pool name and the way to rename it (runners R5.178). */
export function PoolNameSection() {
  const client = useClient();
  const session = useSession();
  const info = useLoad(() => unwrap(client.GET('/api/v1/pool/name')), []);
  const admin = session.can('admin');
  return (
    <Section title="Pool name">
      <Facts
        items={[
          {
            name: 'Name',
            value:
              info.result.state === 'ready' ? (
                info.result.data.name
              ) : (
                <Text tone="muted">Not known yet.</Text>
              ),
          },
          {
            name: 'Rename',
            value: admin ? (
              <TextLink to="/setup/shared/github/rename">Rename the pool</TextLink>
            ) : (
              <Button disabled reason={session.whyNot('admin')}>
                Rename the pool
              </Button>
            ),
          },
        ]}
      />
    </Section>
  );
}
