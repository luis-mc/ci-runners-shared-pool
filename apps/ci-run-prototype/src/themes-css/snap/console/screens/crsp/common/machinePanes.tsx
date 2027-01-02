// CRSP735 (prototype `machine7.tsx`): the panes of the machine page that only show: the head with its lead and the line
// to the other machines, what needs a look, the runners as lines, the disks and the machine facts. LOOK327 (owner): no
// load meters, no jobs running or waiting here, no job stats and no busy slots; Setup is the pool's management. They are the console's LOOK177 parts; the page of Setup >
// Machines places the actions and the settings around them.
import { Stack } from '@snap/ui';
import type { ReactNode } from 'react';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useVersion } from '../../../live/LiveProvider';
import { useMachineHealth } from '../../pool/MachineStats';
import { DisksPane } from '../../pool/machine/DisksPane';
import { MachineFacts, MachineFactsShort } from '../../pool/machine/MachineFacts';
import { MachineHead } from '../../pool/machine/MachineHead';
import { NeedsALook } from '../../pool/machine/NeedsALook';
import { ElementProblems, onMachine } from '../../doctor/ElementProblems';
import { RunnerLines } from '../../pool/machine/RunnerLines';

/**
 * The panes of one machine in the order of the prototype. `notices` (the get-ready door, a drain that waits) go right
 * under the head; the page puts its actions after the panes.
 */
export function MachinePanes({
  m,
  notices,
}: {
  m: Schemas['Machine'];
  notices?: ReactNode;
}) {
  const client = useClient();
  const health = useMachineHealth(m.id);
  // CRSP828 (c): the runners are read again when the controller says they changed, never kept from an older read.
  const rv = useVersion('runners');
  const runners = useLoad(() => unwrap(client.GET('/api/v1/runners')), [client, rv]);
  const own =
    runners.result.state === 'ready'
      ? runners.result.data.items.filter((r) => r.machine_id === m.id)
      : [];
  const h = health.result.state === 'ready' ? health.result.data : undefined;
  return (
    <Stack gap="section">
      <MachineHead m={m} />
      {notices}
      <ElementProblems
        match={onMachine(
          m.id,
          own.map((r) => r.name),
        )}
      />
      <NeedsALook m={m} health={h} />
      <RunnerLines m={m} runners={own} />
      <DisksPane health={h} os={m.os} />
      <MachineFacts m={m} health={h} />
    </Stack>
  );
}

/** What the machine page of Setup draws from the health read (LOOK334): the head, what needs a look, the short facts, the disks. */
export function useMachineOwn(m: Schemas['Machine']) {
  const client = useClient();
  const health = useMachineHealth(m.id);
  // CRSP828 (c): the runners are read again when the controller says they changed, never kept from an older read.
  const rv = useVersion('runners');
  const runners = useLoad(() => unwrap(client.GET('/api/v1/runners')), [client, rv]);
  const own =
    runners.result.state === 'ready'
      ? runners.result.data.items.filter((r) => r.machine_id === m.id)
      : [];
  const h = health.result.state === 'ready' ? health.result.data : undefined;
  return { own, h, reload: runners.reload, reloadHealth: health.reload };
}

/** The top of the page: head, notices, problems and what needs a look. */
export function MachineTop({
  m,
  notices,
}: {
  m: Schemas['Machine'];
  notices?: ReactNode;
}) {
  const { own, h } = useMachineOwn(m);
  return (
    <Stack gap="section">
      <MachineHead m={m} />
      {notices}
      <ElementProblems
        match={onMachine(
          m.id,
          own.map((r) => r.name),
        )}
      />
      <NeedsALook m={m} health={h} />
    </Stack>
  );
}

/** The short facts of the machine. */
export function MachineShortFacts({ m }: { m: Schemas['Machine'] }) {
  const { h } = useMachineOwn(m);
  return <MachineFactsShort m={m} health={h} />;
}

/** The disks table. */
export function MachineDisks({ m }: { m: Schemas['Machine'] }) {
  const { h } = useMachineOwn(m);
  return <DisksPane health={h} os={m.os} />;
}
