// LOOK439 (console port T12; LOOK416 F2, F5, owner D802): the two consents of the first run, asked once under Connect GitHub, both on:
// use this PC for CI too, and look for other computers on the network. The PC joins while the person is at GitHub; the scan needs no
// "Allow scanning" click later in Add a machine, because the consent sets the same permission (PUT /api/v1/setup/consents, port T5).
// Switches of the shared part; the words are in content.md ("First run words, LOOK416").
import { Button, LinkButton, Message, Pane, Stack, Switch, Text } from '@crsp/ui';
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
  const save = useCommand(async (patch: Schemas['SetupConsentsUpdate']) => {
    await unwrap(client.PUT('/api/v1/setup/consents', { body: patch }));
    reload();
  });
  return { value: result.state === 'ready' ? result.data : undefined, save, reload };
}

/** Under Connect GitHub, before GitHub is connected: the two consents (at most two in the whole first run). */
export function FirstRunConsents() {
  const { value, save } = useConsents();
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

/** The "This PC" step of the checklist, once GitHub is connected: what the first consent did. */
export function ThisPcLine({ to }: { to: string }) {
  const client = useClient();
  const { value, save } = useConsents();
  const machines = useLoad(() => unwrap(client.GET('/api/v1/machines')), []);
  const own =
    machines.result.state === 'ready'
      ? machines.result.data.items.find(
          (m) => m.is_controller || m.name.endsWith('(this PC)'),
        )
      : undefined;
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
