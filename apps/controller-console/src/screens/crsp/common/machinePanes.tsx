// CRSP735 (prototype `machine7.tsx`), CRSP763 (D410, prototype `setup6.tsx` tabs): the panes of the machine page that only show: the head with its lead and the line
// to the other machines, what needs a look, the load, the jobs running and waiting here, the runners as lines, the
// disks, the job stats, the busy slots and the machine facts. They are the console's LOOK177 parts; the page of Setup >
// Machines places the actions and the settings around them.
import { Stack, Tabs } from '@crsp/ui';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useMachineHealth } from '../../pool/MachineStats';
import { BusySlots } from '../../pool/machine/BusySlots';
import { DisksPane } from '../../pool/machine/DisksPane';
import { LoadMeters } from '../../pool/machine/LoadMeters';
import { MachineFacts } from '../../pool/machine/MachineFacts';
import { MachineHead } from '../../pool/machine/MachineHead';
import { NeedsALook } from '../../pool/machine/NeedsALook';
import { ElementProblems, onMachine } from '../../doctor/ElementProblems';
import { RunnerLines } from '../../pool/machine/RunnerLines';
import { RunningHere, WaitingForMachine } from '../../pool/machine/RunningHere';
import { StatsPane } from '../../pool/machine/StatsPane';

/** CRSP763 (D410, prototype `setup6.tsx` MACHINE_TABS): the sections of a machine page, each at `?tab=<id>`. */
export const MACHINE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'runners', label: 'Runners' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'settings', label: 'Settings' },
  { id: 'health', label: 'Health' },
] as const;
export type MachineTab = (typeof MACHINE_TABS)[number]['id'];

/** The tab an address names; Overview when none or an unknown one. */
export const machineTabOf = (q: string | null): MachineTab =>
  MACHINE_TABS.find((t) => t.id === q)?.id ?? 'overview';

/**
 * The panes of one machine in the order of the prototype: the head, `notices` (the get-ready door, a drain that waits)
 * and what needs you above the tabs; then the panes of the open tab. Settings is the page's own (`settings`).
 */
export function MachinePanes({
  m,
  notices,
  settings,
}: {
  m: Schemas['Machine'];
  notices?: ReactNode;
  settings?: ReactNode;
}) {
  const client = useClient();
  const [q, setQ] = useSearchParams();
  const tab = machineTabOf(q.get('tab'));
  const health = useMachineHealth(m.id);
  const runners = useLoad(() => unwrap(client.GET('/api/v1/runners')), [client]);
  const own =
    runners.result.state === 'ready'
      ? runners.result.data.items.filter((r) => r.machine_id === m.id)
      : [];
  const h = health.result.state === 'ready' ? health.result.data : undefined;
  const idle = own.filter((r) => r.state !== 'busy').length;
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
      <Tabs
        label={`${m.name} sections`}
        tabs={MACHINE_TABS.map(({ id, label }) => ({ id, label }))}
        current={tab}
        onChange={(id) =>
          setQ(
            (prev) => {
              const next = new URLSearchParams(prev);
              if (id === 'overview') next.delete('tab');
              else next.set('tab', id);
              return next;
            },
            { replace: true },
          )
        }
      />
      {tab === 'overview' ? (
        <>
          <LoadMeters m={m} runners={own} />
          <MachineFacts m={m} health={h} />
          <StatsPane m={m} runners={own} />
        </>
      ) : null}
      {tab === 'runners' ? <RunnerLines m={m} runners={own} /> : null}
      {tab === 'jobs' ? (
        <>
          <RunningHere m={m} idle={idle} />
          <WaitingForMachine m={m} />
          <BusySlots machineId={m.id} />
        </>
      ) : null}
      {tab === 'settings' ? settings : null}
      {tab === 'health' ? (
        <>
          <NeedsALook m={m} health={h} />
          <DisksPane health={h} os={m.os} />
        </>
      ) : null}
    </Stack>
  );
}
