// LOOK228 (D378): the one action bar of a runner page and a machine page. Same three actions on both, applied to the
// one runner or to the whole machine: Pause (stop new jobs, running jobs finish) or Resume as the primary, Restart and
// Remove as secondary. LOOK229 (D379): Remove opens the Remove runner or Remove machine wizard at its own address.
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ActionBar, Button, Status } from '@crsp/ui';
import { runnerPath } from './places';

export interface ObjectActionsProps {
  /** Names the bar for screen readers: "Runner" or "Machine". */
  label: string;
  /** The runner or machine name. */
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
  /** The address of the Remove wizard (LOOK229). */
  removePath: string;
  /** Why the actions are locked, e.g. the machine is offline. */
  lockedReason?: string | undefined;
}

export function ObjectActions(p: ObjectActionsProps) {
  const nav = useNavigate();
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
            onPress={() => void nav(p.removePath)}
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
