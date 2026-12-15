// D682: where the agent installers show. Setup > Machines and Add a machine say so only when an installer is missing
// (an offline controller that was never given the release files), with a link to Settings > Updates > Agent
// installers > Import. Settings > Updates states, per system and CPU, stored or missing. One part, read once.
import { Message, Stack, TextLink } from '@crsp/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { OS_WORD } from '../crsp/common/machines';

type Installer = Schemas['AgentInstaller'];

export const IMPORT_INSTALLERS_PATH = '/settings/updates/agent-installers/import';

/** "Linux amd64": the system and CPU an installer is for. */
export const installerSystem = (i: Pick<Installer, 'os' | 'arch'>): string =>
  `${OS_WORD[i.os] ?? i.os} ${i.arch}`;

/** One word per system and CPU: "Linux amd64 stored, Windows amd64 missing". Several files of one system count as stored when all are. */
export function installerLine(installers: readonly Installer[]): string {
  const by = new Map<string, boolean>();
  for (const i of installers)
    by.set(installerSystem(i), (by.get(installerSystem(i)) ?? true) && i.stored);
  if (by.size === 0) return 'No installer listed yet';
  return [...by]
    .map(([name, stored]) => `${name} ${stored ? 'stored' : 'missing'}`)
    .join(', ');
}

/** The systems whose installer is not stored; undefined while unknown (not read, or the person may not read it). */
export function useMissingInstallers(): string[] | undefined {
  const client = useClient();
  const [missing, setMissing] = useState<string[] | undefined>(undefined);
  useEffect(() => {
    let on = true;
    unwrap(client.GET('/api/v1/agent-installers'))
      .then((l) => {
        if (!on) return;
        const names = new Set<string>();
        for (const i of l.installers) if (!i.stored) names.add(installerSystem(i));
        setMissing([...names]);
      })
      .catch(() => on && setMissing(undefined));
    return () => {
      on = false;
    };
  }, [client]);
  return missing;
}

/** The notice: nothing at all when every installer is stored or the list cannot be read. */
export function AgentInstallersNotice() {
  const missing = useMissingInstallers();
  if (!missing || missing.length === 0) return null;
  return (
    <Message tone="note">
      <Stack gap="tight">
        <span>{`Agent installers are missing for ${missing.join(', ')}. A new machine of that system cannot download its installer yet.`}</span>
        <TextLink to={IMPORT_INSTALLERS_PATH}>Import the agent installers</TextLink>
      </Stack>
    </Message>
  );
}
