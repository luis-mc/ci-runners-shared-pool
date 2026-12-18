// Runners of one machine, on the machine's setup page (LOOK185). LOOK388: the list is the Runners list part.
// LOOK461 (D821): crsp does not place runners by itself: the tab opens with the proposal (what crsp suggests, to change and approve),
// then the list of what is made. No Add form, no Change largest job.
// The runner page `/pool/runners/:id` stays for what the row does not hold (Q-S9).
import { Button, Cluster, Message, Pane, Stack, Text } from '@snap/ui';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useVersion } from '../../live/LiveProvider';
import { Load } from '../common';
import { MachineProposal } from '../runnermodel/RunnerProposal';
import { KEPT_WORDS as K } from '../runnermodel/words';
import { RunnerListTable, canPause, resizeOf } from './Runners';

type Machine = Schemas['Machine'];
type Runner = Schemas['Runner'];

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

/**
 * The runners of one machine. LOOK388 (owner D687): the list is the Setup > Runners list part (`RunnerListTable`), filtered to
 * this machine, so both pages look the same. LOOK461 (owner D821): above the list is the proposal, "Runners crsp suggests": what
 * crsp would make for each system the machine can serve, with the counts and sizes to change, and the button that makes them.
 * Nothing is made before that, and a change of the share asks again; the list below holds what is made.
 */
export function MachineRunners({ m }: { m: Machine }) {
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
  // A runner that drains to change size is read again every few seconds, so its row changes without a reload.
  const changing = result.state === 'ready' && result.data.items.some((r) => Boolean(resizeOf(r)));
  useEffect(() => {
    if (!changing) return;
    const t = setInterval(reload, 2000);
    return () => clearInterval(t);
  }, [changing, reload]);
  return (
    <Stack>
      <MachineProposal machineId={m.id} onMade={reload} />
      <Load result={result} what="the runners" reload={reload}>
        {(data) => {
          const rows = data.items.filter((r) => r.machine_id === m.id);
          return (
            <Pane title="Runners" count={rows.length}>
              {rows.length === 0 ? (
                <Text>{K.noRunnersYet}</Text>
              ) : (
                <RunnerListTable rows={rows} caption={`Runners on ${m.name}`} hideMachine />
              )}
            </Pane>
          );
        }}
      </Load>
    </Stack>
  );
}
