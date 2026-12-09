// The question after a sign-in that the tray started: link the tray of an account on this PC to the signed-in
// console user? The link is written only when the person presses Link (tray R5.9). Shared parts only (UX-8, UX-9).
import {
  ActionBar,
  Button,
  Facts,
  Message,
  Page,
  PageHeader,
  Stack,
  Text,
} from '@snap/ui';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { unwrap, useClient } from '../api/api';
import { useCommand, useLoad } from '../api/hooks';
import { Load } from '../screens/common';

/** Where to go after the answer: only a path of this console. */
export function safeNext(v: string | null): string {
  return v && v.startsWith('/') && !v.startsWith('//') && !v.includes('\\') ? v : '/';
}

const STALE = 'This link request is old or was already used.';

export function TrayLinkPage() {
  const client = useClient();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const ticket = params.get('ticket') ?? '';
  const next = safeNext(params.get('return_to'));
  const [outcome, setOutcome] = useState<'linked' | 'dropped' | undefined>(undefined);
  const { result, reload } = useLoad(
    () =>
      ticket
        ? unwrap(client.GET('/api/v1/auth/tray-link', { params: { query: { ticket } } }))
        : Promise.reject(new Error(STALE)),
    [ticket],
  );
  const link = useCommand(async () => {
    await unwrap(client.POST('/api/v1/auth/tray-link', { body: { ticket } }));
    setOutcome('linked');
  });
  const cancel = useCommand(async () => {
    await unwrap(client.POST('/api/v1/auth/tray-link/cancel', { body: { ticket } }));
    setOutcome('dropped');
  });
  const busy = link.busy || cancel.busy;

  return (
    <Page>
      <PageHeader title="Link this tray" />
      {outcome ? (
        <Stack>
          <Message tone={outcome === 'linked' ? 'done' : 'note'} dismissible={false}>
            {outcome === 'linked'
              ? 'Linked. The tray now opens the console as you.'
              : 'Not linked. Nothing was changed.'}
          </Message>
          <ActionBar
            primary={
              <Button kind="primary" onPress={() => void navigate(next)}>
                Open the console
              </Button>
            }
          />
        </Stack>
      ) : (
        <Load result={result} what="the link request" reload={reload}>
          {(ask) => (
            <Stack>
              <Text>
                Link the tray of the account {ask.account} on this PC to your console user{' '}
                {ask.login}? That tray can then open the console as you and run the update
                and machine actions your role allows.
              </Text>
              <Facts
                items={[
                  { name: 'Account on this PC', value: ask.account },
                  { name: 'Console user', value: ask.login },
                ]}
              />
              {link.error || cancel.error ? (
                <Message tone="problem">
                  {link.error ?? cancel.error ?? ''} Open the console from the tray again.
                </Message>
              ) : null}
              <ActionBar
                secondary={
                  <Button disabled={busy} onPress={() => void cancel.run()}>
                    Cancel
                  </Button>
                }
                primary={
                  <Button
                    kind="primary"
                    busy={link.busy}
                    busyLabel="Linking"
                    disabled={busy}
                    onPress={() => void link.run()}
                  >
                    Link
                  </Button>
                }
              />
            </Stack>
          )}
        </Load>
      )}
    </Page>
  );
}
