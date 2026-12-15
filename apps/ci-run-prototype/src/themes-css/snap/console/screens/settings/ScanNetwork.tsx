// LOOK389 (D696): Settings > Scan the local network. One switch: may the controller look for computers on the owner's
// network when a machine is added. Off until the owner allows it; the Scanning step of Add a machine asks once and
// saves the same setting. The choice saves at once (no Save bar), as Look does.
import { CheckRow, Message, Section, Stack, Text } from '@snap/ui';
import { useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { scanSettingGet, scanSettingPut } from '../machines/scanApi';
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
            {save.error ? (
              <Message tone="problem">{`Could not save. ${save.error}`}</Message>
            ) : null}
          </Stack>
        )}
      </Load>
    </Section>
  );
}
