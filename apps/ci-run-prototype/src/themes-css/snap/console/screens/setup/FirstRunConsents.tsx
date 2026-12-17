// LOOK416 (F2, F5, owner D802): the two consents of the first run, asked once under Connect GitHub, both on: use this PC for CI too, and look
// for other computers on the network. The PC joins while the person is at GitHub; the scan needs no "Allow scanning" click later in Add a
// machine. Switches of the shared part; the words are in content.md ("First run words, LOOK416"). The controller side is not in the
// contract yet (`/api/v1/setup/consents`), so the calls go through an untyped view of the client, as places and AWS do.
import { useEffect } from 'react';
import { Button, LinkButton, Message, Pane, Stack, Switch, Text } from '@snap/ui';
import type { ApiClient } from '@snap/contract';
import { unwrap, useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { FIRST_RUN_WORDS as W } from './firstRunWords';

export interface Consents {
  use_this_pc: boolean;
  scan_network: boolean;
  this_pc_joined: boolean;
}
type Loose = {
  GET: (path: string) => never;
  PUT: (path: string, init?: unknown) => never;
};
const loose = (c: ApiClient) => c as unknown as Loose;
const PATH = '/api/v1/setup/consents';

export function useConsents() {
  const client = useClient();
  const { result, reload } = useLoad(() => unwrap<Consents>(loose(client).GET(PATH)), []);
  const save = useCommand(async (patch: Partial<Consents>) => {
    await unwrap<Consents>(loose(client).PUT(PATH, { body: patch }));
    // The scan setting is the one Add a machine reads, so it needs no second question there.
    if (patch.scan_network !== undefined)
      await unwrap(
        (client as unknown as Loose).PUT('/api/v1/settings/network-scan', {
          body: { enabled: patch.scan_network },
        }),
      ).catch(() => undefined);
    reload();
  });
  return { value: result.state === 'ready' ? result.data : undefined, save, reload };
}

/** Under Connect GitHub, before GitHub is connected: the two consents (at most two in the whole first run). */
export function FirstRunConsents() {
  const { value, save } = useConsents();
  // The scan setting is the one Add a machine reads: it follows the consent from the start (on by default), so the first scan asks nothing.
  const scanOn = value?.scan_network;
  const client = useClient();
  useEffect(() => {
    if (scanOn === undefined) return;
    void (client as unknown as Loose).PUT('/api/v1/settings/network-scan', { body: { enabled: scanOn } });
  }, [scanOn, client]);
  return (
    <Pane title={W.consentTitle} count={2}>
      <Stack>
        <Switch
          label={W.usePc}
          on={value?.use_this_pc ?? true}
          busy={value === undefined || save.busy}
          onChange={(on) => void save.run({ use_this_pc: on })}
        />
        <Text tone="muted">{W.usePcHelp}</Text>
        <Switch
          label={W.scan}
          on={value?.scan_network ?? true}
          busy={value === undefined || save.busy}
          onChange={(on) => void save.run({ scan_network: on })}
        />
        <Text tone="muted">{W.scanHelp}</Text>
        {save.error ? <Message tone="problem">{`Could not save. ${save.error}`}</Message> : null}
      </Stack>
    </Pane>
  );
}

/** The "This PC" step of the checklist, once GitHub is connected: what the first consent did. */
export function ThisPcLine({ to }: { to: string }) {
  const client = useClient();
  const { value, save } = useConsents();
  const machines = useLoad(() => unwrap(client.GET('/api/v1/machines')), []);
  const own = machines.result.state === 'ready' ? machines.result.data.items.find((m) => m.is_controller || m.name.endsWith('(this PC)')) : undefined;
  const host = own ? (own.facts?.host_name ?? own.name) : undefined;
  if (value === undefined) return <Text tone="muted">{W.pcReading}</Text>;
  if (value.this_pc_joined)
    return (
      <Message tone="done" action={<LinkButton to={to}>{W.pcOpen}</LinkButton>}>
        {W.pcJoined(host ?? 'this PC')}
      </Message>
    );
  return (
    <Message
      tone="note"
      action={
        <Button
          onPress={() => void save.run({ use_this_pc: true })}
          busy={save.busy}
          busyLabel={W.pcJoining}
        >
          {W.pcUse}
        </Button>
      }
    >
      {W.pcNot}
    </Message>
  );
}
