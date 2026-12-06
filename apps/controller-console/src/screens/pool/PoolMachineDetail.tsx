// The machine page of Pool (LOOK58c, rebuilt LOOK177 from the prototype, route /pool/machines/:machineId): one page
// for every layout (Q-M3). Crumbs and the machine switch line, what needs a look, three meters, the jobs running
// and waiting here, the runners as lines, the disks, the job stats, the busy slots and the machine facts.
// It only shows: a machine changes in Setup (Q-M6), so the page links to "Manage <machine>" there.
import { ActionBar, LinkButton, Page, PageHeader, Stack } from '@crsp/ui';
import { useParams } from 'react-router-dom';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { useMachineHealth } from './MachineStats';
import { BusySlots } from './machine/BusySlots';
import { DisksPane } from './machine/DisksPane';
import { LoadMeters } from './machine/LoadMeters';
import { MachineFacts } from './machine/MachineFacts';
import { MachineHead } from './machine/MachineHead';
import { NeedsALook } from './machine/NeedsALook';
import { RunnerLines } from './machine/RunnerLines';
import { RunningHere, WaitingForMachine } from './machine/RunningHere';
import { StatsPane } from './machine/StatsPane';
import type { Schemas } from '../../api/api';

function MachineBody({ m }: { m: Schemas['Machine'] }) {
  const client = useClient();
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
      <NeedsALook m={m} health={h} />
      <LoadMeters m={m} runners={own} />
      <RunningHere m={m} idle={idle} />
      <WaitingForMachine m={m} />
      <RunnerLines m={m} runners={own} />
      <DisksPane health={h} os={m.os} />
      <StatsPane m={m} runners={own} />
      <BusySlots machineId={m.id} />
      <MachineFacts m={m} health={h} />
      <ActionBar
        primary={
          <LinkButton kind="primary" to={`/setup/pool/machines/${m.id}`}>
            Manage {m.name}
          </LinkButton>
        }
      />
    </Stack>
  );
}

export function PoolMachineDetail() {
  const { machineId = '' } = useParams();
  const client = useClient();
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/machines/{machineId}', { params: { path: { machineId } } }),
      ),
    [client, machineId],
  );
  const machine = result.state === 'loading' ? undefined : result.data;
  return (
    <Page>
      {machine ? null : <PageHeader title="Machine" lead="One machine of the pool." />}
      <Load result={result} what="the machine" reload={reload}>
        {(m) => <MachineBody m={m} />}
      </Load>
    </Page>
  );
}
