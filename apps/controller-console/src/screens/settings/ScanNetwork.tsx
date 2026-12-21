// LOOK389 (D696): Settings > Scan the local network. One switch: may the controller look for computers on the owner's
// network when a machine is added. Off until the owner allows it; the Scanning step of Add a machine asks once and
// saves the same setting. The choice saves at once (no Save bar), as Look does.
import { CheckRow, Message, Section, Stack, Table, Text } from '@crsp/ui';
import { useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import {
  ignoredGet,
  ignoredRemove,
  scanSettingGet,
  scanSettingPut,
  type FoundMachine,
} from '../machines/scanApi';
import { SCAN_WORDS } from '../machines/scanWords';

export function ScanNetworkSettings({ onSaved }: { onSaved: () => void }) {
  const client = useClient();
  const session = useSession();
  const { result, reload } = useLoad(() => scanSettingGet(client), []);
  const save = useCommand(async (enabled: boolean) => {
    await scanSettingPut(client, enabled);
    reload();
    onSaved();
  });
  // LOOK390 (D709): the machines the owner ignored in Add a machine, each with Remove.
  const ignored = useLoad(() => ignoredGet(client), []);
  const unignore = useCommand(async (id: string) => {
    await ignoredRemove(client, id);
    ignored.reload();
  });
  return (
    <Section title={SCAN_WORDS.settingName}>
      <Load result={result} what="the scan setting" reload={reload}>
        {(s) => (
          <Stack>
            <Text>{SCAN_WORDS.settingWhy}</Text>
            <CheckRow
              label={SCAN_WORDS.settingCheck}
              help={SCAN_WORDS.settingCheckHelp}
              checked={s.enabled}
              disabledReason={session.whyNot('admin')}
              onChange={(v) => void save.run(v)}
            />
            {s.firewall_blocked ? (
              <Message tone="needs-you">{SCAN_WORDS.firewall}</Message>
            ) : null}
            <Load
              result={ignored.result}
              what="the ignored machines"
              reload={ignored.reload}
            >
              {(l) =>
                l.items.length === 0 ? (
                  <Text>{SCAN_WORDS.ignoredNone}</Text>
                ) : (
                  <Stack>
                    <Text>{SCAN_WORDS.ignoredHelp}</Text>
                    <Table
                      caption={SCAN_WORDS.ignoredSetting}
                      columns={[
                        { id: 'name', header: 'Name', cell: (f: FoundMachine) => f.name },
                        {
                          id: 'address',
                          header: 'Address',
                          cell: (f: FoundMachine) => f.address,
                        },
                        {
                          id: 'system',
                          header: 'System',
                          cell: (f: FoundMachine) => `${f.os} ${f.arch}`,
                        },
                      ]}
                      rows={l.items}
                      rowKey={(f: FoundMachine) => f.id}
                      rowLabel={(f: FoundMachine) => f.name}
                      action={{
                        label: SCAN_WORDS.remove,
                        name: (f: FoundMachine) => f.name,
                        press: (f: FoundMachine) => ({
                          onPress: () => void unignore.run(f.id),
                        }),
                      }}
                    />
                  </Stack>
                )
              }
            </Load>
            {save.error ? (
              <Message tone="problem">{`Could not save. ${save.error}`}</Message>
            ) : null}
          </Stack>
        )}
      </Load>
    </Section>
  );
}
