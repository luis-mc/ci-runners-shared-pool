// Settings, Advanced, CLI tokens (LOOK130): the tokens the crsp command line signs in with, each with a name and an end
// date; a person revokes one at once. The token value is never shown here (it is shown once, when the command line
// makes it). Shared parts only (UX-8, UX-9). Words: content.md "Settings rows words".
import {
  Button,
  Empty,
  Section,
  Stack,
  Table,
  formatDateTime,
  type Column,
} from '@snap/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad, useQuestion } from '../../api/hooks';
import { Ask, Load } from '../common';

type CliToken = Schemas['CliToken'];

export function CliTokensSettings({ onChanged }: { onChanged?: () => void }) {
  const client = useClient();
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/auth/cli/tokens')),
    [],
  );
  const [target, setTarget] = useState<CliToken | undefined>(undefined);
  const revoke = useQuestion(
    async () => {
      if (!target) return;
      await unwrap(
        client.DELETE('/api/v1/auth/cli/tokens/{tokenId}', {
          params: { path: { tokenId: target.id } },
        }),
      );
    },
    () => {
      setTarget(undefined);
      reload();
      onChanged?.();
    },
  );
  const columns: Column<CliToken>[] = [
    { id: 'name', header: 'Name', cell: (t) => t.name },
    { id: 'who', header: 'Console user', cell: (t) => t.user_login },
    { id: 'ends', header: 'Ends', cell: (t) => formatDateTime(t.expires_at) },
    {
      id: 'do',
      header: 'Actions',
      cell: (t) =>
        t.revoked_at ? (
          'Revoked'
        ) : (
          <Button
            kind="danger"
            onPress={() => {
              setTarget(t);
              revoke.ask([`The token ${t.name} stops working at once.`]);
            }}
          >
            Revoke
          </Button>
        ),
    },
  ];
  return (
    <Stack>
      <Section
        title="CLI tokens"
        hint="The tokens the crsp command line uses to sign in. Each has a name and an end date."
      >
        <Load result={result} what="the CLI tokens" reload={reload}>
          {(data) =>
            data.items.length === 0 ? (
              <Empty title="No CLI token yet." />
            ) : (
              <Table
                caption="CLI tokens"
                columns={columns}
                oneLine
                rows={data.items}
                rowKey={(t) => t.id}
              />
            )
          }
        </Load>
      </Section>
      <Ask
        title={`Revoke the token ${target?.name ?? ''}?`}
        action="Revoke"
        busyLabel="Revoking"
        q={revoke.question}
        busy={revoke.busy}
        error={revoke.error}
        onCancel={() => {
          revoke.cancel();
          setTarget(undefined);
        }}
        onConfirm={() => void revoke.confirm()}
      />
    </Stack>
  );
}
