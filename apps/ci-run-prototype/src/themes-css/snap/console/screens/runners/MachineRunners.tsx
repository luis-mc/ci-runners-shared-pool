// Runners of one machine, on the machine's setup page (LOOK185). LOOK388: the list is the Runners list part.
// LOOK419 (D781): crsp places and sizes the runners itself, so the tab is a read-only list: no Add form, no Change largest job.
// The runner page `/pool/runners/:id` stays for what the row does not hold (Q-S9).
import { Button, Cluster, Message, Pane, Stack, Text } from '@snap/ui';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useVersion } from '../../live/LiveProvider';
import { Load } from '../common';
import { useJobsModel } from '../runnermodel/MachineJobsPane';
import { KEPT_WORDS as K } from '../runnermodel/words';
import { RunnerListTable, canPause, forKeepCaches, resizeOf } from './Runners';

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
 * this machine, so both pages look the same. Windows and macOS: the list, its row actions and the Add runners form. Linux: the
 * fresh-container line, and only the persistent runners crsp placed for Keep caches (read only).
 */
export function MachineRunners({ m }: { m: Machine }) {
  const client = useClient();
  const model = useJobsModel(m.id).result;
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
  const kept = m.os === 'windows' || m.os === 'macos';
  const slots = model.state === 'ready' ? model.data.slots : undefined;
  return (
    <Load result={result} what="the runners" reload={reload}>
      {(data) => {
        const rows = data.items.filter((r) => r.machine_id === m.id);
        const cachesOnly = rows.length > 0 && rows.every(forKeepCaches);
        return (
          <Pane title="Runners" count={rows.length}>
            {!kept ? <Text>{slots !== undefined ? K.linuxFresh(slots) : K.linuxFreshPlain}</Text> : null}
            {rows.length === 0 ? (
              kept ? (
                <Text>{K.noRunnersYet}</Text>
              ) : null
            ) : (
              <>
                <Text tone="muted">{!kept ? (cachesOnly ? K.linuxKept : K.linuxNoDocker) : K.placedLine}</Text>
                <RunnerListTable rows={rows} caption={`Runners on ${m.name}`} hideMachine />
              </>
            )}
          </Pane>
        );
      }}
    </Load>
  );
}
