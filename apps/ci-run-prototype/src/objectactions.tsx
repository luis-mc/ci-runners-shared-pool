// LOOK228 (D378): the one action bar of a runner page and a machine page. Same three actions on both, applied to the
// one runner or to the whole machine: Pause (stop new jobs, running jobs finish) or Resume as the primary, Restart and
// Remove as secondary. Remove asks first in the bar itself (Remove <name>? Remove / Cancel).
import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { ActionBar, Button, Status } from '@crsp/ui';
import { runnerPath } from './places';

export interface ObjectActionsProps {
  /** Names the bar for screen readers: "Runner" or "Machine". */
  label: string;
  /** The runner or machine name, used in the Remove question. */
  name: string;
  paused: boolean;
  pauseBusy?: boolean | undefined;
  onPause: () => void;
  onResume: () => void;
  restartBusy?: boolean | undefined;
  restarted?: boolean | undefined;
  onRestart: () => void;
  removeBusy?: boolean | undefined;
  removed?: boolean | undefined;
  onRemove: () => void;
  /** Why the actions are locked, e.g. the machine is offline. */
  lockedReason?: string | undefined;
}

export function ObjectActions(p: ObjectActionsProps) {
  const [confirm, setConfirm] = useState(false);
  if (p.removed)
    return (
      <ActionBar
        label={p.label}
        status={<Status kind="off" word="removed" />}
        primary={
          <Button kind="primary" disabled reason={`${p.name} is removed.`} reasonQuiet>
            Resume
          </Button>
        }
      />
    );
  if (confirm)
    return (
      <ActionBar
        label={p.label}
        status={`Remove ${p.name}? Running jobs stop and it leaves the pool.`}
        secondary={<Button onPress={() => setConfirm(false)}>Cancel</Button>}
        primary={
          <Button
            kind="danger"
            onPress={() => {
              setConfirm(false);
              p.onRemove();
            }}
          >
            Remove
          </Button>
        }
      />
    );
  const locked = Boolean(p.lockedReason);
  return (
    <ActionBar
      label={p.label}
      secondary={
        <>
          <Button
            disabled={locked || p.restarted}
            reason={p.lockedReason ?? 'Restarted.'}
            busy={p.restartBusy}
            busyLabel="Restarting"
            onPress={p.onRestart}
          >
            Restart
          </Button>
          <Button
            disabled={locked}
            reason={p.lockedReason}
            busy={p.removeBusy}
            busyLabel="Removing"
            onPress={() => setConfirm(true)}
          >
            Remove
          </Button>
        </>
      }
      primary={
        <Button
          kind="primary"
          disabled={locked}
          reason={p.lockedReason}
          busy={p.pauseBusy}
          busyLabel={p.paused ? 'Resuming' : 'Pausing'}
          onPress={p.paused ? p.onResume : p.onPause}
        >
          {p.paused ? 'Resume' : 'Pause'}
        </Button>
      }
    />
  );
}

/** The old runner address under Setup > Pool configuration opens the one runner page (D378). */
export function OldRunnerRedirect() {
  const { id = '', runner = '' } = useParams();
  return <Navigate replace to={runnerPath(id, runner)} />;
}
