// The Stop dialog of a run (port P19; prototype runs7 StopDialog). "Stop the run" first; when the run does not stop,
// the page opens it again with `force` and it says "Force stop". Busy while GitHub is asked, the grant when the App
// may not cancel (Q-R2). The page places it.
import { Dialog, Message, Stack, Text } from '@snap/ui';
import { useState } from 'react';
import { useClient } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { GrantGuide } from '../GrantGuide';
import {
  ACTIONS_PERMISSION,
  FORCE_TITLE,
  STOP_TITLE,
  askStop,
  forceDone,
  runningJobs,
  stopDone,
  stopWords,
  type RunActionRun,
} from './runActions';

export function StopDialog({
  run,
  force = false,
  onClose,
  onDone,
}: {
  run: RunActionRun;
  /** Force stop: shown when Stop was asked and the run is still going. */
  force?: boolean | undefined;
  onClose: () => void;
  /** Called with the sentence that says what was asked, once GitHub accepted it. */
  onDone?: ((said: string) => void) | undefined;
}) {
  const client = useClient();
  const [said, setSaid] = useState<string | undefined>(undefined);
  const [needsGrant, setNeedsGrant] = useState(false);
  const live = runningJobs(run);

  const ask = useCommand(async () => {
    const out = await askStop(client, run, force);
    if (out.kind === 'needs_permission') {
      setNeedsGrant(true);
      return;
    }
    setNeedsGrant(false);
    const text = force ? forceDone : stopDone;
    setSaid(text);
    onDone?.(text);
  });
  const done = said !== undefined;

  return (
    <Dialog
      title={force ? FORCE_TITLE : STOP_TITLE}
      onClose={ask.busy ? () => undefined : onClose}
      cancelLabel={done ? 'Close' : 'Cancel'}
      {...(done
        ? {}
        : {
            primary: {
              label: force ? 'Force stop' : STOP_TITLE,
              busy: ask.busy,
              busyLabel: force ? 'Forcing' : 'Stopping',
              kind: 'danger' as const,
              disabled: needsGrant,
              reason: 'Give crsp the permission first.',
              onPress: () => void ask.run(),
            },
          })}
    >
      <Stack>
        {done ? (
          <Message tone="note">{said}</Message>
        ) : (
          <>
            <Text>{stopWords(force)}</Text>
            {live.length ? (
              <ul className="ds-list" aria-label="Jobs that stop">
                {live.map((j) => (
                  <li key={j.id}>{j.name}</li>
                ))}
              </ul>
            ) : null}
            {ask.error ? (
              <Message tone="problem">Could not ask GitHub. {ask.error}</Message>
            ) : null}
            {needsGrant ? (
              <Stack>
                <Message tone="needs-you">
                  crsp may not stop workflows. Give the GitHub App Actions at write, and
                  accept it on the installation.
                </Message>
                <GrantGuide
                  permissions={ACTIONS_PERMISSION}
                  onReady={() => setNeedsGrant(false)}
                />
              </Stack>
            ) : null}
          </>
        )}
      </Stack>
    </Dialog>
  );
}
