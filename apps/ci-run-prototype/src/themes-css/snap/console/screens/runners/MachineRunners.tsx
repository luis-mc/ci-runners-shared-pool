// Runners of one machine, on the machine's setup page (LOOK185, prototype `RunnersScreen` row and `AddRunners` pane).
// The list rows pause, drain or remove a runner. LOOK372 (D651): the old inline Add runners form (it added
// one-job container runners) is gone; Add runners opens the one wizard, for kept runners. The runner page `/pool/runners/:id` stays for what the row does not hold (Q-S9).
import {
  BulletList,
  Button,
  CheckRow,
  Cluster,
  LinkButton,
  Message,
  Pane,
  Segmented,
  Stack,
  Status,
  Table,
  Text,
  TextLink,
  type Column,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { TIMING } from '../../timing';
import { Load } from '../common';
import { needsYes, type Plan } from '../repositories/plans';
import { canPause, runnerStatus } from './Runners';
import { KIND_NAMES } from './kinds';

type Machine = Schemas['Machine'];
type Runner = Schemas['Runner'];

/** A machine takes at most this many runners (prototype `MAX_RUNNERS`); the controller refuses a plan over it. */
export const MAX_RUNNERS = 8;
type Count = '1' | '2' | '3' | '4';

/** The words of a runner row: what it is, in one line under its name. */
export function runnerLine(r: Runner): string {
  const labels = r.labels.length > 0 ? `, labels ${r.labels.join(', ')}` : '';
  // LOOK372 (D651): what the runner is in the runner model's words, not its backend name.
  return `${KIND_NAMES[r.kind].toLowerCase()}${r.size_class ? `, size ${r.size_class}` : ''}${labels}.`;
}

/** Room for more runners on a machine, never below 0. */
export function roomFor(count: number): number {
  return Math.max(MAX_RUNNERS - count, 0);
}

/** Pause or resume, drain and remove one runner; Remove opens the removal wizard (LOOK363, D626). */
export function RunnerActions({
  r,
  admin,
  why,
  onChanged,
}: {
  r: Runner;
  admin: boolean;
  why: string | undefined;
  onChanged: () => void;
}) {
  const client = useClient();
  // CRSP712: a paused runner has the state `paused`; `stopped` is a stopped service, a different state.
  const paused = r.state === 'paused';
  const mayPause = r.managed && r.kind === 'persistent';
  const leaving = r.state === 'draining' || r.state === 'removing';
  const act = useCommand(async (what: 'pause' | 'resume' | 'drain') => {
    const path = {
      pause: '/api/v1/runners/{runnerId}/pause',
      resume: '/api/v1/runners/{runnerId}/resume',
      drain: '/api/v1/runners/{runnerId}/drain',
    } as const;
    await unwrap(client.POST(path[what], { params: { path: { runnerId: r.id } } }));
    onChanged();
  });
  const navigate = useNavigate();
  const off = !admin;
  const error = act.error;
  return (
    <Stack gap="tight">
      <Cluster>
          {paused ? (
            <Button
              onPress={() => void act.run('resume')}
              busy={act.busy}
              busyLabel="Resuming"
              disabled={off}
              reason={why}
            >
              Resume
            </Button>
          ) : mayPause ? (
            <Button
              onPress={() => void act.run('pause')}
              busy={act.busy}
              busyLabel="Pausing"
              disabled={off || !canPause(r)}
              reason={
                off ? why : !canPause(r) ? 'It is not online.' : undefined
              }
            >
              Pause
            </Button>
          ) : null}
          <Button
            onPress={() => void act.run('drain')}
            disabled={off || leaving}
            reason={off ? why : leaving ? 'It is already draining.' : undefined}
          >
            Drain
          </Button>
          <Button
            onPress={() => void navigate(`/pool/runners/${encodeURIComponent(r.id)}/remove`)}
            disabled={off || r.state === 'removing'}
            reason={
              off ? why : r.state === 'removing' ? 'It is being removed.' : undefined
            }
          >
            Remove
          </Button>
      </Cluster>
      {error ? (
        <Message tone="problem">{`Could not change ${r.name}. ${error}`}</Message>
      ) : null}
    </Stack>
  );
}

function columns(): Column<Runner>[] {
  return [
    {
      id: 'state',
      header: 'State',
      cell: (r) => {
        const s = runnerStatus(r);
        return <Status kind={s.kind} word={s.word} />;
      },
      kind: 'fit',
      sort: (r) => r.state,
    },
    {
      id: 'name',
      header: 'Runner',
      cell: (r) => (
        <Stack gap="tight">
          <TextLink to={`/pool/runners/${r.id}`}>{r.name}</TextLink>
          <Text tone="muted">
            {r.reason ? `${runnerLine(r)} ${r.reason}` : runnerLine(r)}
          </Text>
        </Stack>
      ),
      sort: (r) => r.name,
    },
    {
      id: 'act',
      header: 'Actions',
      // The row opens the runner's own page; Pause, Drain and Remove are there (design system, Row action words: Open).
      cell: (r) => <LinkButton to={`/pool/runners/${r.id}`}>Open</LinkButton>,
    },
  ];
}

/** The runners of one machine and the inline Add runners pane. */
export function MachineRunners({ m, flat = false }: { m: Machine; flat?: boolean }) {
  const client = useClient();
  const v = useVersion('runners');
  const { result, reload } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/runners', {
          params: { query: { machine_id: m.id } },
          signal,
        }),
      ),
    [m.id],
    [v],
  );
  return (
    <>
      <Load result={result} what="the runners" reload={reload}>
        {(data) => {
          const rows = data.items.filter((r) => r.machine_id === m.id);
          return (
            <>
              <Pane
                title="Runners"
                count={rows.length}
                {...(rows.length > 3 && !flat
                  ? { fold: { summary: `${rows.length} runners` } }
                  : {})}
              >
                {rows.length === 0 ? (
                  <Text>No runners yet. Add runners below.</Text>
                ) : (
                  <Table
                    caption={`Runners on ${m.name}`}
                    columns={columns()}
                    rows={rows}
                    rowKey={(r) => r.id}
                    rowLabel={(r) => r.name}
                  />
                )}
                <Text tone="muted">
                  Open a runner to pause it, drain it or remove it.
                </Text>
                <Cluster>
                  <LinkButton to={`/pool/runners?machine=${m.id}`}>
                    See this machine&apos;s runners
                  </LinkButton>
                  {/* LOOK372 (D88, D651): the one Add runners wizard, for kept runners of this machine's system. */}
                  <LinkButton to={`/pool/runners/add?machine=${m.id}&os=${m.os}`}>
                    Add runners
                  </LinkButton>
                </Cluster>
              </Pane>
            </>
          );
        }}
      </Load>
    </>
  );
}
