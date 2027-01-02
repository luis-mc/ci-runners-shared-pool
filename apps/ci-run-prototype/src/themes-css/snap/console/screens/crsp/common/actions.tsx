// CRSP724 WP0 + CRSP733 WP-B: what a person can do to a run or a job from the CRSP pages: Cancel run, then Force cancel only
// when the cancel hangs, Re-run, See it on GitHub. The one set for the run page, the job page and the lists; the page passes
// the view. The calls and dialogs are the console's own (`runs/runActions.ts`, `RerunDialog`, `StopDialog`), so the
// behaviour does not change. Re-run and Stop need the App permission `actions: write`; the dialogs show the grant.
// A viewer sees every button disabled with the reason (UX-38), never missing.
import { ActionBar, Button, ExternalButton } from '@snap/ui';
import { useEffect, useState, type ReactNode } from 'react';
import type { RunActionRun } from '../../runs/runActions';
import { RerunDialog } from '../../runs/RerunDialog';
import { StopDialog } from '../../runs/StopDialog';
import { isOpenRun } from './model/map';
import { ownedByCrsp } from './runsOn';
import type { JobView, RunView } from './model/types';
import { RUNS_ON_WORDS, WORDS } from './words';

/** A cancel that has not ended the run after this long offers Force cancel. */
export const CANCEL_HANG_MS = 8000;

/** The reason a viewer reads beside a disabled button. */
export const VIEWER_REASON = 'Only an admin can do this.';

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

type Dialog = 'rerun' | 'stop' | 'force' | null;

/**
 * The state of Cancel run and Force cancel. Cancel run asks; the run then has `CANCEL_HANG_MS` to end. When it is still
 * open after that, Force cancel is offered (never before). A run that ended clears it.
 */
export function useCancelState(live: boolean) {
  const [asked, setAsked] = useState(false);
  const [hangs, setHangs] = useState(false);
  const [forced, setForced] = useState(false);
  useEffect(() => {
    if (!live) {
      setAsked(false);
      setHangs(false);
      setForced(false);
    }
  }, [live]);
  useEffect(() => {
    if (!asked || !live) return undefined;
    const timer = window.setTimeout(() => setHangs(true), CANCEL_HANG_MS);
    return () => window.clearTimeout(timer);
  }, [asked, live]);
  return { asked, hangs: hangs && live, forced, setAsked, setForced };
}

export interface RunActionsProps {
  run: RunView;
  /** The viewer may change things (an admin); a viewer sees the buttons disabled with `whyNot`. */
  canChange: boolean;
  /** Why a viewer cannot (the session's `whyNot('admin')`). */
  whyNot?: string | undefined;
  /** The job page opens Re-run on its own job. */
  job?: JobView | undefined;
  onChanged?: (() => void) | undefined;
  /** What was last said, for the page's status line. */
  onSaid?: ((said: string) => void) | undefined;
  /** CRSP959: the page's next step, the one primary button of the row. */
  next?: ReactNode;
  /** Parts the page adds to the row (its own links). */
  extra?: ReactNode;
}

/** The buttons of a run, as a fragment: for a row or a toolbar. The pages use `RunActionBar`. */
export function RunActions(props: RunActionsProps) {
  const { run, job, extra, next } = props;
  const parts = useRunActionParts(props);
  const href = job ? (job.def.htmlUrl ?? run.def.htmlUrl) : run.def.htmlUrl;
  return (
    <>
      {next}
      {parts.cancel ? (
        <Button {...parts.cancel.props}>{parts.cancel.label}</Button>
      ) : null}
      {parts.force ? (
        <Button kind="stop" {...parts.force.props}>
          {parts.force.label}
        </Button>
      ) : null}
      {parts.rerun ? (
        <span className="ds-run-primary">
          <Button kind="primary" {...parts.rerun.props}>
            {parts.rerun.label}
          </Button>
        </span>
      ) : null}
      {href ? <ExternalButton href={href}>{parts.github}</ExternalButton> : null}
      {extra}
      {parts.dialogs}
    </>
  );
}

/** The parts of the action row: each button (or null), the dialogs and the status line. One copy for both pages. */
function useRunActionParts({
  run,
  job,
  canChange,
  whyNot = VIEWER_REASON,
  onChanged,
  onSaid,
}: RunActionsProps) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [said, setSaid] = useState('');
  const live = isOpenRun(run.state);
  // CRSP957 (D332): a run crsp does not own is cancelled on GitHub, never from here.
  const owned = ownedByCrsp(run.def.runsOn);
  const cancel = useCancelState(live);
  const data = actionRunOf(run);
  const failed = data.jobs.filter((j) => j.state === 'failed').length;
  const done = (line: string, how: 'stop' | 'force' | 'rerun') => {
    setSaid(line);
    onSaid?.(line);
    if (how === 'stop') cancel.setAsked(true);
    if (how === 'force') cancel.setForced(true);
    setDialog(null);
    onChanged?.();
  };
  const cancelButton =
    live && owned && !cancel.hangs && !cancel.forced
      ? {
          label: WORDS.cancelRun,
          props: {
            disabled: !canChange || cancel.asked,
            reason: !canChange ? whyNot : 'Cancel asked: waiting for GitHub',
            reasonQuiet: canChange,
            onPress: () => setDialog('stop'),
          },
        }
      : null;
  const forceButton =
    live && owned && (cancel.hangs || cancel.forced)
      ? {
          label: WORDS.forceCancel,
          props: {
            disabled: !canChange || cancel.forced,
            reason: !canChange ? whyNot : 'Force cancel asked',
            reasonQuiet: canChange,
            onPress: () => setDialog('force'),
          },
        }
      : null;
  const rerunButton = !live
    ? {
        label: job
          ? WORDS.rerunJob
          : failed
            ? `Re-run ${failed} failed ${failed === 1 ? 'job' : 'jobs'}`
            : WORDS.rerunAll,
        props: {
          disabled: !canChange,
          reason: whyNot,
          onPress: () => setDialog('rerun'),
        },
      }
    : null;
  const dialogs = (
    <>
      {dialog === 'rerun' ? (
        <RerunDialog
          run={data}
          {...(job ? { initialJobId: job.def.id } : {})}
          onClose={() => setDialog(null)}
          onDone={(s) => done(s, 'rerun')}
        />
      ) : null}
      {dialog === 'stop' || dialog === 'force' ? (
        <StopDialog
          run={data}
          force={dialog === 'force'}
          onClose={() => setDialog(null)}
          onDone={(s) => done(s, dialog === 'force' ? 'force' : 'stop')}
        />
      ) : null}
    </>
  );
  const status =
    said ||
    (cancel.hangs
      ? `The run has not stopped ${CANCEL_HANG_MS / 1000} s after the cancel. ${WORDS.forceCancel} stops its runners now.`
      : '');
  return {
    cancel: cancelButton,
    force: forceButton,
    rerun: rerunButton,
    dialogs,
    status,
    live,
    failed,
    github: live && !owned ? RUNS_ON_WORDS.cancelOnGitHub : WORDS.onGitHub,
  };
}

/**
 * The action bar of the run page and the job page: the one primary action (Cancel run while the run goes, then
 * Force cancel when the cancel hangs; Re-run once it ended) and See it on GitHub beside it.
 */
export function RunActionBar({
  run,
  job,
  canChange,
  whyNot,
  onChanged,
}: Omit<RunActionsProps, 'extra' | 'onSaid'>) {
  const parts = useRunActionParts({ run, job, canChange, whyNot, onChanged });
  const fail = run.jobs.find((j) => j.state === 'failed' || j.state === 'timed out');
  const idle = job
    ? parts.live
      ? 'Steps update as the runner reports them.'
      : `${job.def.name} ${job.state}.`
    : parts.live
      ? 'The run is still going.'
      : fail
        ? `${fail.def.name} ${fail.state}.`
        : run.state === 'cancelled'
          ? 'The run was cancelled.'
          : `${WORDS.everyJobPassed}.`;
  const href = job ? (job.def.htmlUrl ?? run.def.htmlUrl) : run.def.htmlUrl;
  return (
    <>
      <ActionBar
        status={parts.status || idle}
        secondary={
          <>
            {parts.cancel ? (
              <Button {...parts.cancel.props}>{parts.cancel.label}</Button>
            ) : null}
            {href ? <ExternalButton href={href}>{parts.github}</ExternalButton> : null}
          </>
        }
        primary={
          <>
            {parts.rerun ? (
              <Button kind="primary" {...parts.rerun.props}>
                {parts.rerun.label}
              </Button>
            ) : null}
            {parts.force ? (
              <Button kind="stop" {...parts.force.props}>
                {parts.force.label}
              </Button>
            ) : null}
          </>
        }
      />
      {parts.dialogs}
    </>
  );
}
