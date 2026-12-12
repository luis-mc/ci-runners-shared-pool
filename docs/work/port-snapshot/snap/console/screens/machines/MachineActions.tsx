// Machine actions (LOOK185, prototype `MachineActionsPane`): Pause or resume, restart the service, remove from
// the pool, each as one inline row. Restart keeps the wizard route (Q-M7): the row opens it. Pause and Remove ask in
// the row itself, naming what happens, never in a dialog.
import { BulletList, Button, Cluster, Message, Pane, Stack, Text } from '@snap/ui';
import { useLayoutEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useQuestion } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { machineRestartPath } from '../crsp/common/paths';
import { takingState } from './MachinePolicy';

type Machine = Schemas['Machine'];

/** What Remove asks, in words that do not name a running job (LOOK339). */
const REMOVE_LINES = [
  'Running jobs finish first. A running job is never cut.',
  'Its runners, images, caches, settings and key go.',
];

/** The page the Restart row opens: the wizard waits for the running jobs; the controller's own PC restarts from Updates. */
export function restartPath(m: Pick<Machine, 'id' | 'is_controller'>): string {
  return m.is_controller
    ? '/settings/updates/review?kind=restart'
    : machineRestartPath(m.id);
}

function Row({
  title,
  line,
  children,
}: {
  title: string;
  line: string;
  children: React.ReactNode;
}) {
  return (
    <Stack gap="tight">
      <Text>
        <b>{title}</b>
      </Text>
      <Text tone="muted">{line}</Text>
      {children}
    </Stack>
  );
}

export function MachineActionsPane({
  m,
  onChanged,
  onRemoved,
  flat = false,
}: {
  m: Machine;
  onChanged: () => void;
  onRemoved: () => void;
  /** No fold: the pane is always open. */
  flat?: boolean;
}) {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const stopped = takingState(m).reason === 'stopped';

  const drain = useQuestion(
    () =>
      unwrap(
        client.POST('/api/v1/machines/{machineId}/drain', {
          params: { path: { machineId: m.id } },
          body: {},
        }),
      ),
    onChanged,
  );
  const resume = useCommand(async () => {
    await unwrap(
      client.POST('/api/v1/machines/{machineId}/resume', {
        params: { path: { machineId: m.id }, query: { confirm: true } },
      }),
    );
    onChanged();
  });

  const [removing, setRemoving] = useState(false);
  const remove = (confirm: boolean) =>
    unwrap(
      client.DELETE('/api/v1/machines/{machineId}', {
        params: { path: { machineId: m.id }, query: confirm ? { confirm: true } : {} },
      }),
    );
  const removeQ = useQuestion(() => remove(true), onRemoved);
  // The first press asks the server what goes: without a yes it lists it and changes nothing.
  const look = useCommand(async () => {
    try {
      await remove(false);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'needs_confirmation') {
        // LOOK339: the question says what goes, never which jobs run (no live job names in Setup).
        removeQ.ask(REMOVE_LINES);
        setRemoving(true);
        return;
      }
      throw e;
    }
  });
  const cancelRemove = () => {
    removeQ.cancel();
    setRemoving(false);
  };

  // UX-46: Escape closes a question in its row and changes nothing. A layout effect, so the key is heard from the
  // moment the question is on screen, not after a later idle pass (a slow runner pressed Escape first).
  const asking = Boolean(drain.question) || (removing && Boolean(removeQ.question));
  useLayoutEffect(() => {
    if (!asking) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      drain.cancel();
      cancelRemove();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // The cancel callbacks change at every render; the key handler only needs the asking flag.
  }, [asking]);

  const restartOff = !admin || (!m.online && !m.is_controller);
  return (
    <Pane
      title="Machine actions"
      {...(flat
        ? {}
        : {
            fold: {
              summary: m.is_controller
                ? 'Restart the service'
                : 'Pause or resume, restart the service, remove from the pool',
            },
          })}
    >
      <Stack>
        {m.is_controller ? (
          <Text tone="muted">
            {`${m.name} is the PC the controller runs on. It stays in the pool: it is not paused or removed from here.`}
          </Text>
        ) : (
          <Row
            title={stopped ? 'Resume' : 'Pause'}
            line={
              stopped
                ? 'No new job starts here. Resume lets the next waiting job in.'
                : 'Running jobs finish; no new job starts here until you resume.'
            }
          >
            {drain.question ? (
              <Stack gap="tight">
                <Text>{`Pause ${m.name}?`}</Text>
                <BulletList
                  items={drain.question.items}
                />
                <Cluster>
                  <Button
                    onPress={() => void drain.confirm()}
                    busy={drain.busy}
                    busyLabel="Pausing"
                  >
                    Pause
                  </Button>
                  <Button onPress={drain.cancel} disabled={drain.busy}>
                    Cancel
                  </Button>
                </Cluster>
              </Stack>
            ) : stopped ? (
              <Button
                onPress={() => void resume.run()}
                busy={resume.busy}
                busyLabel="Resuming"
                disabled={!admin}
                reason={why}
              >
                Resume
              </Button>
            ) : (
              <Button
                onPress={() =>
                  drain.ask(
                    [
                      `Running jobs finish first, for up to ${m.settings.drain_timeout_minutes} min.`,
                      'Nothing is removed. Resume undoes it.',
                    ],
                    [],
                  )
                }
                disabled={!admin}
                reason={why}
              >
                Pause
              </Button>
            )}
            {resume.error ? (
              <Message tone="problem">{`Could not resume. ${resume.error}`}</Message>
            ) : null}
            {drain.error ? (
              <Message tone="problem">{`Could not pause. ${drain.error}`}</Message>
            ) : null}
          </Row>
        )}
        <Row
          title="Restart the crsp service"
          line={`Restarts the agent on ${m.name}; no running job is stopped.`}
        >
          <Button
            onPress={() => void navigate(restartPath(m))}
            disabled={restartOff}
            reason={!admin ? why : restartOff ? 'The machine is offline.' : undefined}
          >
            Restart
          </Button>
        </Row>
        {m.is_controller ? null : (
          <Row
            title="Remove from the pool"
            line={
              m.online
                ? `${m.name} stops taking jobs, waits for the running jobs, then its runners, images, caches, settings and key go. A running job is never cut.`
                : `${m.name} is offline. Its key is revoked at once and its runners are deregistered from GitHub.`
            }
          >
            {removing && removeQ.question ? (
              <Stack gap="tight">
                <Text>{`Remove ${m.name}?`}</Text>
                <BulletList
                  items={removeQ.question.items}
                />
                <Cluster>
                  <Button
                    kind="danger"
                    onPress={() => void removeQ.confirm()}
                    busy={removeQ.busy}
                    busyLabel="Removing"
                  >
                    Remove
                  </Button>
                  <Button onPress={cancelRemove} disabled={removeQ.busy}>
                    Cancel
                  </Button>
                </Cluster>
                {removeQ.error ? (
                  <Message tone="problem">{`Could not remove. ${removeQ.error}`}</Message>
                ) : null}
              </Stack>
            ) : (
              <Button
                onPress={() => void look.run()}
                busy={look.busy}
                busyLabel="Reading what goes"
                disabled={!admin}
                reason={why}
              >
                Remove from pool
              </Button>
            )}
            {look.error ? (
              <Message tone="problem">{`Could not read what goes. ${look.error}`}</Message>
            ) : null}
          </Row>
        )}
      </Stack>
    </Pane>
  );
}
