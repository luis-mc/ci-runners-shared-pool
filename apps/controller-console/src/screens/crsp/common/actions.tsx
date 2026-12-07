// CRSP724 WP0: what a person can do to a run or a job from the CRSP pages: Cancel run, Force cancel after a hang, Re-run
// failed jobs, See it on GitHub. The one set for the run page, the job page and the lists; the page passes the view. The
// calls and dialogs are the console's own (`runs/runActions.ts`, `RerunDialog`, `StopDialog`), so the behaviour does not
// change. Re-run and Stop need the App permission `actions: write`; the dialogs show the grant.
import { Button, ExternalButton } from '@crsp/ui';
import { useState, type ReactNode } from 'react';
import type { RunActionRun } from '../../runs/runActions';
import { RerunDialog } from '../../runs/RerunDialog';
import { StopDialog } from '../../runs/StopDialog';
import { githubRunHref } from './links';
import { isOpenRun } from './model/map';
import type { JobView, RunView } from './model/types';

/** The run as the dialogs read it. */
export function actionRunOf(run: RunView): RunActionRun {
  return {
    id: run.def.id,
    attempt: run.def.attempt,
    jobs: run.jobs.map((j) => ({
      id: j.def.id,
      name: j.def.name,
      state: j.state === 'timed out' ? 'failed' : j.state,
      seconds: j.elapsed,
    })),
  };
}

export interface RunActionsProps {
  run: RunView;
  /** The viewer may change things (an admin or an operator); a viewer sees only "See it on GitHub". */
  canChange: boolean;
  /** The job page opens Re-run on its own job. */
  job?: JobView | undefined;
  onChanged?: (() => void) | undefined;
  /** What was last said, for the page's status line. */
  onSaid?: ((said: string) => void) | undefined;
  /** Parts the page adds to the row (its own links). */
  extra?: ReactNode;
}

export function RunActions({
  run,
  canChange,
  job,
  onChanged,
  onSaid,
  extra,
}: RunActionsProps) {
  const [dialog, setDialog] = useState<'rerun' | 'stop' | 'force' | null>(null);
  const [stopped, setStopped] = useState(false);
  const live = isOpenRun(run.state);
  const data = actionRunOf(run);
  const failed = data.jobs.filter((j) => j.state === 'failed').length;
  const done = (said: string, stop: boolean) => {
    onSaid?.(said);
    if (stop) setStopped(true);
    setDialog(null);
    onChanged?.();
  };
  return (
    <>
      {canChange && live ? (
        <Button
          kind="stop"
          disabled={stopped}
          reason="Cancel asked"
          onPress={() => setDialog('stop')}
        >
          Cancel run
        </Button>
      ) : null}
      {canChange && live && stopped ? (
        <Button
          kind="stop"
          reason="Use it when Cancel did not end the run."
          onPress={() => setDialog('force')}
        >
          Force cancel
        </Button>
      ) : null}
      {canChange && !live ? (
        <Button kind="primary" onPress={() => setDialog('rerun')}>
          {job
            ? 'Re-run this job'
            : failed
              ? `Re-run ${failed} failed ${failed === 1 ? 'job' : 'jobs'}`
              : 'Re-run all jobs'}
        </Button>
      ) : null}
      <ExternalButton href={run.def.htmlUrl ?? githubRunHref(run.def.repo, run.def.id)}>
        See it on GitHub
      </ExternalButton>
      {extra}
      {dialog === 'rerun' ? (
        <RerunDialog
          run={data}
          {...(job ? { initialJobId: job.def.id } : {})}
          onClose={() => setDialog(null)}
          onDone={(s) => done(s, false)}
        />
      ) : null}
      {dialog === 'stop' || dialog === 'force' ? (
        <StopDialog
          run={data}
          force={dialog === 'force'}
          onClose={() => setDialog(null)}
          onDone={(s) => done(s, true)}
        />
      ) : null}
    </>
  );
}
