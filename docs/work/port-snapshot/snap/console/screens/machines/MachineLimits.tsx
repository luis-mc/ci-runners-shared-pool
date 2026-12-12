// Limits of a machine (LOOK185, LOOK334): the constants of the hook wait and the CPU cap, and the pause buttons. The
// hook wait and the CPU cap are fields of the page's one Save bar now (Machines.tsx); only a pause of an hour or its end
// is an action of its own.
import { Button, Cluster, Facts, Message, Stack, formatDateTime } from '@snap/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';

type Machine = Schemas['Machine'];

/** The longest the job-started hook holds a job: the cap of scheduling R5.75. */
export const HOOK_WAIT_MAX = 2;
export const CAPS = [25, 50, 75, 100] as const;

/** Paused until, with Pause for an hour and End the pause: each one acts at once. */
export function PauseControls({
  m,
  onChanged,
}: {
  m: Machine;
  onChanged: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const s = m.settings;
  const pausedUntil = s.pause_until ?? m.limits?.paused_until;
  const send = (pause: 'none' | 'one_hour') =>
    unwrap(
      client.PATCH('/api/v1/machines/{machineId}', {
        params: { path: { machineId: m.id } },
        body: { pause },
      }),
    ).then(() => onChanged());
  const endPause = useCommand(() => send('none'));
  const pauseHour = useCommand(() => send('one_hour'));
  return (
    <Stack gap="tight">
      <Facts
        items={[
          {
            name: 'Paused until',
            value: s.pause_until_resumed
              ? 'Until you resume'
              : pausedUntil
                ? formatDateTime(pausedUntil)
                : 'Not paused',
          },
        ]}
      />
      <Cluster>
        <Button
          onPress={() => void pauseHour.run()}
          busy={pauseHour.busy}
          busyLabel="Pausing"
          disabled={!admin}
          reason={why}
        >
          Pause for an hour
        </Button>
        {pausedUntil || s.pause_until_resumed ? (
          <Button
            onPress={() => void endPause.run()}
            busy={endPause.busy}
            busyLabel="Resuming"
            disabled={!admin}
            reason={why}
          >
            End the pause
          </Button>
        ) : null}
      </Cluster>
      {(pauseHour.error ?? endPause.error) ? (
        <Message tone="problem">{`Could not change the pause. ${pauseHour.error ?? endPause.error}`}</Message>
      ) : null}
    </Stack>
  );
}
