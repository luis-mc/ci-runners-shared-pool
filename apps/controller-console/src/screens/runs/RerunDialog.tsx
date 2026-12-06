// The Re-run dialog of a run (port P19; prototype runs7 RerunDialog). Which jobs, one job, debug logging, busy
// while GitHub is asked, the new attempt number when done, and the grant when the App may not re-run (Q-R2, Q-R4).
// The page places it; it passes the run and two callbacks.
import {
  ChoiceChips,
  CheckRow,
  Dialog,
  Disclosure,
  Message,
  SelectField,
  Stack,
  Text,
  formatDuration,
} from '@crsp/ui';
import { useState } from 'react';
import { useClient } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { GrantGuide } from '../GrantGuide';
import {
  ACTIONS_PERMISSION,
  askRerun,
  failedJobs,
  firstJob,
  rerunDone,
  rerunLabel,
  rerunLine,
  type RerunScope,
  type RunActionRun,
} from './runActions';

export function RerunDialog({
  run,
  onClose,
  onDone,
  initialJobId,
}: {
  run: RunActionRun;
  onClose: () => void;
  /** Called with the sentence that says what was asked, once GitHub accepted it. */
  onDone?: ((said: string, attempt: number) => void) | undefined;
  /** The job page opens the dialog on its own job: scope "One job" with this job chosen. */
  initialJobId?: number | undefined;
}) {
  const client = useClient();
  const failed = failedJobs(run);
  const [scope, setScope] = useState<RerunScope>(
    initialJobId !== undefined ? 'job' : failed.length ? 'failed' : 'all',
  );
  const [job, setJob] = useState<string>(String(initialJobId ?? firstJob(run) ?? ''));
  const [debug, setDebug] = useState(false);
  const [said, setSaid] = useState<string | undefined>(undefined);
  const [needsGrant, setNeedsGrant] = useState(false);
  const jobName = run.jobs.find((j) => String(j.id) === job)?.name ?? '';
  const slowest = Math.max(0, ...run.jobs.map((j) => j.seconds ?? 0));

  const ask = useCommand(async () => {
    const out = await askRerun(
      client,
      run,
      scope,
      job === '' ? undefined : Number(job),
      debug,
    );
    if (out.kind === 'needs_permission') {
      setNeedsGrant(true);
      return;
    }
    setNeedsGrant(false);
    const text = rerunDone(scope, jobName, run, out.attempt);
    setSaid(text);
    onDone?.(text, out.attempt ?? run.attempt + 1);
  });
  const done = said !== undefined;

  return (
    <Dialog
      title="Re-run"
      onClose={ask.busy ? () => undefined : onClose}
      cancelLabel={done ? 'Close' : 'Cancel'}
      {...(done
        ? {}
        : {
            primary: {
              label: rerunLabel(scope, run),
              busy: ask.busy,
              busyLabel: 'Asking GitHub',
              kind: 'primary' as const,
              disabled: needsGrant || (scope === 'failed' && failed.length === 0),
              reason: needsGrant ? 'Give crsp the permission first.' : 'No job failed',
              onPress: () => void ask.run(),
            },
          })}
    >
      <Stack>
        {done ? (
          <Message tone="note">{said}</Message>
        ) : (
          <>
            <ChoiceChips
              label="Which jobs"
              value={scope}
              onChange={(v) => setScope(v as RerunScope)}
              choices={[
                {
                  value: 'failed',
                  label: `Failed jobs (${failed.length})`,
                  ...(failed.length ? {} : { disabledReason: 'No job failed' }),
                },
                { value: 'all', label: `All jobs (${run.jobs.length})` },
                { value: 'job', label: 'One job' },
              ]}
            />
            {scope === 'job' ? (
              <SelectField
                label="Job"
                value={job}
                onChange={setJob}
                choices={run.jobs.map((j) => ({ value: String(j.id), label: j.name }))}
              />
            ) : null}
            <Text>
              {rerunLine(scope)}
              {slowest > 0 ? ` About ${formatDuration(slowest + 20)} on the pool.` : ''}
            </Text>
            <Disclosure summary="More options">
              <CheckRow
                label="Enable debug logging"
                checked={debug}
                onChange={setDebug}
                help="Adds the runner's own lines to the log. Easier to read than to write; leave it off unless a job fails without a clear reason."
              />
            </Disclosure>
            {ask.error ? (
              <Message tone="problem">Could not ask GitHub. {ask.error}</Message>
            ) : null}
            {needsGrant ? (
              <Stack>
                <Message tone="needs-you">
                  crsp may not run workflows again. Give the GitHub App Actions at write,
                  and accept it on the installation.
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
