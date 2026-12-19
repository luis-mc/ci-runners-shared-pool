// The machine page's data and its parts (web-console 4.4, R5.22). LOOK430 (D768 to D771): the Setup page places the parts and every
// setting saves at once; the list, the pool-size cards and the one Save form left with the Save bar.
import { Button, Facts, Message, Page, PageHeader, Section, Stack, Text } from '@crsp/ui';
import { type ReactNode } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { Load } from '../common';
import { machineReadyPath } from '../crsp/common/paths';
import { MachineRunners } from '../runners/MachineRunners';
import { MachineReady } from './MachineReady';
import { MachineUptimeSection } from './MachineUptime';
import { RecoverySection } from './Recovery';

type Machine = Schemas['Machine'];

/** The query a door put on the address (os, kind, return) goes on to the wizard. */
function carry(query: URLSearchParams, keys: string[]): string {
  const next = new URLSearchParams();
  for (const k of keys) {
    const v = query.get(k);
    if (v) next.set(k, v);
  }
  const text = next.toString();
  return text ? `?${text}` : '';
}

export function MachineDetail({
  compose,
}: {
  compose: (parts: MachineParts) => ReactNode;
}) {
  const { id = '' } = useParams();
  const [query] = useSearchParams();
  const client = useClient();
  const v = useVersion('machines');
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/machines/{machineId}', {
          params: { path: { machineId: id } },
        }),
      ),
    [id, v],
  );
  // The doctor's link "Get this machine ready" (DEP14) opens the dependency wizard of this machine.
  if (query.get('setup') === 'deps')
    return (
      <Navigate
        to={`${machineReadyPath(id)}${carry(query, ['os', 'kind', 'return'])}`}
        replace
      />
    );
  return (
    <Page>
      {result.state === 'ready' ||
      (result.state === 'failed' && result.data !== undefined) ? null : (
        <PageHeader title="Machine" />
      )}
      <Load result={result} what="the machine" reload={reload}>
        {(m) => <MachineBody m={m} onChanged={reload} compose={compose} />}
      </Load>
    </Page>
  );
}

/** The parts of the setup side of a machine page; a page that draws its own layout (Setup > Machines) places them. */

/** The parts of the setup side of a machine page; a page that draws its own layout (Setup > Machines) places them. */
export interface MachineParts {
  m: Machine;
  reload: () => void;
  notices: ReactNode;
  recovery: ReactNode;
  runners: ReactNode;
  uptime: ReactNode;
}

export function MachineBody({
  m,
  onChanged,
  compose,
}: {
  m: Machine;
  onChanged: () => void;
  compose: (parts: MachineParts) => ReactNode;
}) {
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const notices = (
    <>
      <MachineReady m={m} />
      {m.pending_change ? (
        <DrainHolder
          machineId={m.id}
          change={m.pending_change}
          minutes={m.settings.drain_timeout_minutes}
          admin={admin}
          why={why}
          onChanged={onChanged}
        />
      ) : null}
    </>
  );
  return compose({
    m,
    reload: onChanged,
    notices,
    recovery: <RecoverySection m={m} onChanged={onChanged} />,
    runners: <MachineRunners m={m} flat />,
    uptime: <MachineUptimeSection machineId={m.id} />,
  });
}

function minutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

/** The job that holds a drain, how long it runs and its usual time (machines R5.55, R5.56). */
function DrainHolder({
  machineId,
  change,
  minutes: timeout,
  admin,
  why,
  onChanged,
}: {
  machineId: string;
  change: Schemas['MachineChange'];
  /** The machine's own drain timeout: the wait that Wait longer adds. */
  minutes: number | undefined;
  admin: boolean;
  why: string | undefined;
  onChanged: () => void;
}) {
  const client = useClient();
  const more = Math.min(1440, Math.max(5, timeout ?? 60));
  const waitLonger = useCommand(async () => {
    await unwrap(
      client.POST('/api/v1/machines/{machineId}/changes/{changeId}', {
        params: { path: { machineId, changeId: change.id } },
        body: { decision: 'wait_longer', wait_minutes: more },
      }),
    );
    onChanged();
  });
  const h = change.holder;
  const waiting = change.waiting_for ?? [];
  if (waiting.length === 0) return null;
  const j = h?.job ?? waiting[0]!;
  const runner = j.runner_name ? ` on ${j.runner_name}` : '';
  return (
    <Section title="Waiting for jobs to finish">
      <Stack gap="tight">
        <Facts
          items={[
            { name: 'Holding it', value: `${j.repository} ${j.job_name}${runner}` },
            ...(h ? [{ name: 'Running for', value: minutes(h.running_seconds) }] : []),
            ...(h?.usual_seconds
              ? [{ name: 'Usually', value: minutes(h.usual_seconds) }]
              : []),
            { name: 'Jobs it waits for', value: String(waiting.length) },
          ]}
        />
        {h?.over_usual ? (
          <Message tone="problem">
            This job runs far past its usual time. crsp never stops a job. Wait longer, or
            cancel the change with Resume.
          </Message>
        ) : null}
        {change.choices?.includes('wait_longer') ? (
          <Stack gap="tight">
            <Text>{`Wait longer waits ${more} more minutes. Running jobs are never stopped.`}</Text>
            <Button
              onPress={() => void waitLonger.run()}
              busy={waitLonger.busy}
              busyLabel="Waiting longer"
              disabled={!admin}
              reason={why}
            >
              Wait longer
            </Button>
            {waitLonger.error ? (
              <Message tone="problem">Could not wait longer. {waitLonger.error}</Message>
            ) : null}
          </Stack>
        ) : null}
        {change.choices?.length && !h?.over_usual ? (
          <Message tone="note">
            The time to finish running jobs passed. crsp never stops a job. Wait longer,
            or cancel the change with Resume.
          </Message>
        ) : null}
      </Stack>
    </Section>
  );
}
