// The trays linked to console users (tray R5.9): each person sees and removes their own; an admin sees all.
// Shared parts only (UX-8, UX-9).
import { Button, Empty, Section, Stack, Table, type Column } from '@snap/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad, useQuestion } from '../../api/hooks';
import { Ask, Load } from '../common';

type TrayLink = Schemas['TrayLink'];

export function TrayLinksSettings() {
  const client = useClient();
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/auth/tray-links')),
    [],
  );
  const [target, setTarget] = useState<TrayLink | undefined>(undefined);
  const remove = useQuestion(
    async () => {
      if (!target) return;
      await unwrap(
        client.DELETE('/api/v1/auth/tray-links/{linkId}', {
          params: { path: { linkId: target.id } },
        }),
      );
    },
    () => {
      setTarget(undefined);
      reload();
    },
  );
  const columns: Column<TrayLink>[] = [
    { id: 'account', header: 'Account on this PC', cell: (l) => l.account },
    { id: 'login', header: 'Console user', cell: (l) => l.login },
    {
      id: 'do',
      header: 'Actions',
      cell: (l) => (
        <Button
          kind="danger"
          onPress={() => {
            setTarget(l);
            remove.ask([
              `The tray of ${l.account} no longer opens the console as ${l.login}.`,
            ]);
          }}
        >
          Remove
        </Button>
      ),
    },
  ];
  return (
    <Stack>
      <Section
        title="Linked trays"
        hint="The trays of this PC that open the console as a user. Link one from the tray menu, Open console."
      >
        <Load result={result} what="linked trays" reload={reload}>
          {(data) =>
            data.items.length === 0 ? (
              <Empty title="No tray is linked to a console user." />
            ) : (
              <Table
                caption="Linked trays"
                columns={columns}
                oneLine
                rows={data.items}
                rowKey={(l) => l.id}
              />
            )
          }
        </Load>
      </Section>
      <Ask
        title={`Remove the link of ${target?.account ?? 'the tray'}?`}
        action="Remove"
        busyLabel="Removing"
        q={remove.question}
        busy={remove.busy}
        error={remove.error}
        onCancel={() => {
          remove.cancel();
          setTarget(undefined);
        }}
        onConfirm={() => void remove.confirm()}
      />
    </Stack>
  );
}
