// LOOK416 (F2, F5, owner D802), LOOK446 (D814): the two consents of the first run, asked once under Connect GitHub, both on: use this PC for
// CI too, and look for other computers on the network. The PC joins while the person is at GitHub; the scan needs no "Allow scanning" click
// later in Add a machine. Switches of the shared part; the words are in content.md ("First run words, LOOK416"). This PC is not a step of the
// checklist (D814): it is the Ready row of the machines list.
import { useEffect } from 'react';
import { Message, Pane, Stack, Switch, Text } from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { FIRST_RUN_WORDS as W } from './firstRunWords';

export type Consents = Schemas['SetupConsents'];

export function useConsents() {
  const client = useClient();
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/setup/consents')),
    [],
  );
  const save = useCommand(async (patch: Partial<Consents>) => {
    await unwrap(client.PUT('/api/v1/setup/consents', { body: patch }));
    // The scan setting is the one Add a machine reads, so it needs no second question there.
    if (patch.scan_network !== undefined)
      await unwrap(
        client.PUT('/api/v1/settings/network-scan', {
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
    void client.PUT('/api/v1/settings/network-scan', { body: { enabled: scanOn } });
  }, [scanOn, client]);
  return (
    <Pane title={W.consentTitle}>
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
        {save.error ? (
          <Message tone="problem">{`Could not save. ${save.error}`}</Message>
        ) : null}
      </Stack>
    </Pane>
  );
}
