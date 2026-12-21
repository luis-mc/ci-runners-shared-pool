// CRSP772, LOOK357 (D597): the body of the GitHub App tab of Pool configuration, as open panes. It loads with the
// page; the people, the CLI tokens and the App key are Settings parts, so this is fetched with them and
// the page's own chunk stays within its budget (R6.12).
import {
  ActionBar,
  Empty,
  Facts,
  Pane,
  Status,
  Table,
  Text,
  TextLink,
  type Column,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { repositoryPath } from '../crsp/common/paths';
import { InstallAppButton } from '../repositories/InstallApp';
import { OrgPools } from '../repositories/OrgPools';
import { variableStatus } from '../repositories/Repositories';
import { allRepositories, type Repository } from '../repositories/plans';
import {
  DeliveryWhen,
  deliveryStatus,
  noWebhook,
  POLLING_SENTENCE,
} from '../repositories/webhookHealth';
import { CliTokensSettings } from '../settings/CliTokens';
import { AppKeySettings, UsersSettings } from '../settings/Settings';

type Installation = Schemas['Installation'];

/** The body of the GitHub App tab: open panes, no second tab row (D597). The App and its owners, the repositories the App
 * sees, the webhooks, the permissions, the people, the CLI tokens and the App key, in the order of the old sub-tabs. */
export function GithubTabBody() {
  const client = useClient();
  const { result, reload } = useLoad(() => allRepositories(client), []);
  return (
    <>
      <Load result={result} what="the repositories" reload={reload}>
        {(data) => (
          <>
            <AppPane items={data.items} />
            <RepositoriesTab items={data.items} onReturn={reload} />
            <WebhooksTab items={data.items} />
          </>
        )}
      </Load>
      <PermissionsTab />
      <PeopleTab />
      <Load result={result} what="the repositories" reload={reload}>
        {(data) => <OrgPools version={data.items.length} />}
      </Load>
      <AppKeySettings />
    </>
  );
}

function RepositoriesTab({
  items,
  onReturn,
}: {
  items: readonly Repository[];
  onReturn: () => void;
}) {
  const columns: Column<Repository>[] = [
    {
      id: 'repo',
      header: 'Repository',
      cell: (r) => <TextLink to={repositoryPath(r.full_name)}>{r.full_name}</TextLink>,
      sort: (r) => r.full_name,
    },
    {
      id: 'sees',
      header: 'The App sees it',
      cell: () => <Status kind="ok" word="yes" />,
    },
    {
      id: 'delivery',
      header: 'Last delivery',
      cell: (r) => <DeliveryWhen r={r} />,
    },
    {
      id: 'vars',
      header: 'Variables',
      cell: (r) => {
        const v = variableStatus(r);
        return <Status kind={v.kind} word={v.word} />;
      },
    },
  ];
  return (
    <>
      <Pane title="Repositories" count={items.length}>
        {items.length === 0 ? (
          <Empty title="The App sees no repository yet. Install it on one to start." />
        ) : (
          <Table
            caption="Repositories the App sees"
            columns={columns}
            rows={items}
            rowKey={(r) => String(r.id)}
          />
        )}
        <Text tone="muted">
          This list is read only. Pool on or off and the rules of a repository are on its
          page.
        </Text>
      </Pane>
      <ActionBar
        label="GitHub App"
        primary={
          <InstallAppButton
            kind="primary"
            label="Install the App on more"
            onReturn={onReturn}
          />
        }
      />
    </>
  );
}

function WebhooksTab({ items }: { items: readonly Repository[] }) {
  const on = items.filter((r) => r.pool_on);
  const bad = on.filter((r) => deliveryStatus(r).kind === 'failed').length;
  const columns: Column<Repository>[] = [
    {
      id: 'repo',
      header: 'Repository',
      cell: (r) => <TextLink to={repositoryPath(r.full_name)}>{r.full_name}</TextLink>,
      sort: (r) => r.full_name,
    },
    {
      id: 'last',
      header: 'Last delivery',
      cell: (r) => <DeliveryWhen r={r} />,
    },
  ];
  return (
    <>
      <Pane title="Webhooks">
        <Facts
          items={[
            {
              name: 'Jobs are found by',
              value: noWebhook(items) ? 'polling' : 'webhooks',
            },
            {
              name: 'Webhooks',
              value: noWebhook(items) ? (
                POLLING_SENTENCE
              ) : bad > 0 ? (
                <Status
                  kind="failed"
                  word={`${bad} ${bad === 1 ? 'repository' : 'repositories'} missed a delivery`}
                />
              ) : (
                <Status kind="ok" word="delivering" />
              ),
            },
          ]}
        />
      </Pane>
      <Pane title="Deliveries" count={items.length}>
        {items.length === 0 ? (
          <Empty title="No repository yet, so no delivery." />
        ) : (
          <Table
            caption="Last delivery of each repository"
            columns={columns}
            rows={items}
            rowKey={(r) => String(r.id)}
          />
        )}
      </Pane>
    </>
  );
}

function PermissionsTab() {
  const client = useClient();
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/github/installations')),
    [],
  );
  const columns: Column<Installation>[] = [
    {
      id: 'account',
      header: 'Installed on',
      cell: (i) => i.account_login,
      sort: (i) => i.account_login,
    },
    {
      id: 'repos',
      header: 'Repositories',
      cell: (i) =>
        i.repository_selection === 'all' ? 'all of them' : 'the ones you chose',
    },
    {
      id: 'state',
      header: 'Permissions',
      cell: (i) =>
        i.suspended ? (
          <Status kind="failed" word="suspended" />
        ) : (i.missing_permissions ?? []).length > 0 ? (
          <Status
            kind="failed"
            word={`missing: ${(i.missing_permissions ?? []).join(', ')}`}
          />
        ) : (
          <Status kind="ok" word="all granted" />
        ),
    },
  ];
  return (
    <Load result={result} what="the installations" reload={reload}>
      {(data) => (
        <Pane title="Permissions" count={data.items.length}>
          {data.items.length === 0 ? (
            <Empty title="The App is not installed on an account yet." />
          ) : (
            <Table
              caption="Permissions by installation"
              columns={columns}
              rows={data.items}
              rowKey={(i) => String(i.id)}
            />
          )}
        </Pane>
      )}
    </Load>
  );
}

function PeopleTab() {
  return (
    <>
      <UsersSettings />
      <CliTokensSettings />
    </>
  );
}

function AppPane({ items }: { items: readonly Repository[] }) {
  const client = useClient();
  const health = useLoad(() => unwrap(client.GET('/api/v1/github/app-health')), []);
  const owners = [...new Set(items.map((r) => r.owner))].sort();
  return (
    <Pane title="GitHub App">
      <Facts
        items={[
          {
            name: 'App',
            value:
              health.result.state === 'ready' && health.result.data.gone ? (
                <Status kind="failed" word="gone" />
              ) : (
                <Status kind="ok" word="installed" />
              ),
          },
          { name: 'Owners', value: owners.join(', ') || 'none yet' },
        ]}
      />
    </Pane>
  );
}
