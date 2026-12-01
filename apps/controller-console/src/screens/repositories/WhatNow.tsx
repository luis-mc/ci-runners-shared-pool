// "What now?" on Done of Turn on the pool (CRSP497 E): for each repository turned on, the check for the pool
// (settings saved, a runner online, the labels match), the way to the pool queue, and the next thing
// to do: push a commit or re-run a job, then watch it in Pool > Queue. Each repository links to its GitHub Actions
// page, an address the controller builds (CRSP502, CRSP506); the page passes it on.
import {
  Cluster,
  ExternalButton,
  Facts,
  LinkButton,
  Loading,
  Pane,
  Stack,
  Status,
  Text,
} from '@crsp/ui';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { allRepositories } from './plans';
import { poolCheck } from './planSummary';

const yes = (ok: boolean, good: string, bad: string) => (
  <Status kind={ok ? 'ok' : 'waiting'} word={ok ? good : bad} />
);

export function WhatNow({ ids }: { ids: readonly number[] }) {
  const client = useClient();
  const { result } = useLoad(async () => {
    const [repos, runners, needs] = await Promise.all([
      allRepositories(client, { pool: 'on' }),
      unwrap(client.GET('/api/v1/runners')),
      Promise.all(
        ids.map((id) =>
          unwrap(
            client.GET('/api/v1/repositories/{repositoryId}/needs', {
              params: { path: { repositoryId: id } },
            }),
          ).catch(() => undefined),
        ),
      ),
    ]);
    const actions = new Map<number, string>();
    for (const n of needs)
      if (n?.actions_url) actions.set(n.repository_id, n.actions_url);
    return {
      repos: repos.items.filter((r) => ids.includes(r.id)),
      runners: runners.items,
      actions,
    };
  }, [client, ids.join(',')]);
  if (result.state === 'loading') return <Loading what="Checking the repositories" />;
  if (result.state === 'failed' && !('data' in result))
    return (
      <Text tone="muted">
        Could not read the check for the pool. Open Pool setup to see each repository.
      </Text>
    );
  const data = 'data' in result ? result.data : undefined;
  if (!data) return null;
  return (
    <Pane title="What now?">
      <Stack>
        <Text>
          Push a commit, or re-run a job, in a repository below. Its jobs that ask for the
          pool run on your machines. You can watch them in Pool, Queue.
        </Text>
        {data.repos.map((r) => {
          const c = poolCheck(r, data.runners);
          return (
            <Stack key={r.id} gap="tight">
              <Facts
                items={[
                  { name: 'Repository', value: r.full_name },
                  {
                    name: 'Settings',
                    value: yes(c.settings, 'saved', 'not saved yet'),
                  },
                  {
                    name: 'Runner',
                    value: yes(c.online, 'online', 'none online yet'),
                  },
                  {
                    name: 'Labels',
                    value: yes(c.labels, 'match', 'no runner has them yet'),
                  },
                ]}
              />
              {data.actions.get(r.id) ? (
                <Cluster>
                  <ExternalButton href={data.actions.get(r.id) ?? ''}>
                    Open its Actions page on GitHub
                  </ExternalButton>
                </Cluster>
              ) : null}
            </Stack>
          );
        })}
        <LinkButton to="/pool/queue">Open the pool queue</LinkButton>
      </Stack>
    </Pane>
  );
}
