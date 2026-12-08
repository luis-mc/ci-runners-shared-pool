// CRSP772 (D425, prototype `objectactions.ObjectActions`): the one action bar at the end of the runner page. Pause or
// Resume is the primary; Drain and Remove are secondary. Remove asks in place (UX-46) and Escape closes the question.
// The prototype's Restart has no API call, so it is left out. A viewer sees every action locked with the reason.
import { ActionBar, Button, Message, Text } from '@crsp/ui';
import { useLayoutEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand } from '../../../../api/hooks';
import { canPause } from '../../../runners/Runners';
import { RUNNERS_PATH } from '../../common/paths';
import { RUNNER_WORDS as W } from './words';

type Runner = Schemas['Runner'];

export function RunnerActionBar({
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
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  // CRSP712: a paused runner has the state `paused`; `stopped` is a stopped service, a different state.
  const paused = r.state === 'paused';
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
  const remove = useCommand(async () => {
    try {
      await unwrap(
        client.DELETE('/api/v1/runners/{runnerId}', {
          params: { path: { runnerId: r.id }, query: { confirm: true } },
        }),
      );
    } catch (e) {
      // Already gone is what the person asked for.
      if (!(e instanceof ApiError && e.code === 'not_found')) throw e;
    }
    setConfirm(false);
    void navigate(RUNNERS_PATH);
  });
  // A layout effect: Escape is heard from the moment the question shows.
  useLayoutEffect(() => {
    if (!confirm) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirm(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirm]);
  const off = !admin;
  const error = act.error ?? remove.error;
  const pauseReason = off
    ? why
    : !r.managed
      ? W.notMade
      : r.kind !== 'persistent'
        ? W.pauseEphemeral
        : !canPause(r)
          ? W.notIdleOrBusy
          : undefined;
  return (
    <>
      {error ? (
        <Message tone="problem">{`Could not change ${r.name}. ${error}`}</Message>
      ) : null}
      {confirm ? (
        <ActionBar
          label="Runner"
          status={<Text>{`Remove ${r.name}?`}</Text>}
          secondary={
            <Button onPress={() => setConfirm(false)} disabled={remove.busy}>
              Cancel
            </Button>
          }
          primary={
            <Button
              kind="danger"
              onPress={() => void remove.run()}
              busy={remove.busy}
              busyLabel="Removing"
            >
              Remove
            </Button>
          }
        />
      ) : (
        <ActionBar
          label="Runner"
          secondary={
            <>
              <Button
                onPress={() => void act.run('drain')}
                disabled={off || leaving}
                reason={off ? why : leaving ? W.alreadyDraining : undefined}
              >
                Drain
              </Button>
              <Button
                onPress={() => setConfirm(true)}
                disabled={off || r.state === 'removing'}
                reason={off ? why : r.state === 'removing' ? W.beingRemoved : undefined}
              >
                Remove
              </Button>
            </>
          }
          primary={
            paused ? (
              <Button
                kind="primary"
                onPress={() => void act.run('resume')}
                busy={act.busy}
                busyLabel="Resuming"
                disabled={off}
                reason={why}
              >
                Resume
              </Button>
            ) : (
              <Button
                kind="primary"
                onPress={() => void act.run('pause')}
                busy={act.busy}
                busyLabel="Pausing"
                disabled={pauseReason !== undefined}
                reason={pauseReason}
              >
                Pause
              </Button>
            )
          }
        />
      )}
    </>
  );
}
