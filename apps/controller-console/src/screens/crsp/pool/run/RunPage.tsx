// CRSP733 WP-B, LOOK292, LOOK295 (D525): the run page, shaped like GitHub's run page, and the job page with it (one screen).
// Header: the run's title and number, its state and the run's actions in one row. Under it the frame: the run's jobs as a
// list at the side (Summary above them; matrix jobs folded), and the picked thing beside it. With Summary picked (the
// address `/runs/<id>`): the run's facts and the Timeline | Flow tabs. With a job picked (`?job=`): that job's facts, its
// steps on one clock and "Steps and log" (`JobPanel`). A job pressed in the list, in the Timeline or in the Flow sets the
// same `?job=`; nothing navigates away. The page passes data only: every part is from `@crsp/ui` or `crsp/common`.
import {
  ActionSlot,
  Button,
  Cluster,
  Message,
  Page,
  PageHeader,
  Pane,
  SideFrame,
  Stack,
  Tabs,
  formatDateTime,
} from '@crsp/ui';
import { useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { RunActions } from '../../common/actions';
import { RunLead, jobCrumbs, runCrumbs, usePageCrumbs } from '../../common/crumbs';
import { FailureNote, useDismissedFailure } from '../../common/failure';
import { dur } from '../../common/format';
import { RunJobsTimeline } from '../../common/jobsTimeline';
import { useNowSeconds } from '../../common/model/hooks';
import { useRunPage, type RunPageData } from '../../common/model/pages';
import type { RunDef, RunView } from '../../common/model/types';
import { RunFlowView, RunJobsView } from '../../common/runFlow';
import { RUN_WORDS } from '../../common/runPageWords';
import { checksPath, runPath } from '../../common/paths';
import { runStatus } from '../../common/states';
import { GITHUB_HOSTED } from '../../common/model/types';
import { WORDS, runLabel } from '../../common/words';
import type { Fact } from '../../common/facts';
import { JobPanel } from './JobPanel';
import { RunInfo } from './RunInfo';

/** The run screen: `/runs/<run>`, and `/runs/<run>/jobs/<job>` with that job picked (LOOK300, D530: a job's one address; Runs lit). */
export function RunPage() {
  const { runId = '', jobId } = useParams();
  const [params] = useSearchParams();
  // An old address `/runs/<run>?job=<id>` is the path `/runs/<run>/jobs/<id>` (keeping `step`, `line`, `view`).
  const old = params.get('job');
  if (jobId === undefined && old && /^\d+$/.test(old)) {
    const keep = new URLSearchParams(params);
    keep.delete('job');
    const q = keep.toString();
    return (
      <Navigate
        to={`${runPath(Number(runId), Number(old))}${q ? `?${q}` : ''}`}
        replace
      />
    );
  }
  return <RunScreen runId={Number(runId)} {...(jobId ? { jobId: Number(jobId) } : {})} />;
}

export function RunScreen({ runId, jobId }: { runId: number; jobId?: number }) {
  const [params, setParams] = useSearchParams();
  const attempt = Number(params.get('attempt')) || undefined;
  const { result, reload } = useRunPage(runId, attempt);
  return (
    <Page>
      <Load result={result} what="the run" reload={reload} heading={WORDS.run}>
        {(d) => (
          <RunBody
            key={`${d.view.def.id}-${d.view.def.attempt}`}
            data={d}
            jobId={jobId}
            onAttempt={(a) => setParams({ attempt: String(a) })}
            onChanged={reload}
          />
        )}
      </Load>
    </Page>
  );
}

/** What the lead does not say: the attempt. */
function attemptWords(d: RunDef): string {
  if (d.attempts <= 1) return '';
  return RUN_WORDS.attemptOf(d.attempt, d.attempts, d.actor || 'someone');
}

function RunBody({
  data,
  jobId,
  onAttempt,
  onChanged,
}: {
  data: RunPageData;
  /** Set at `/runs/<run>/jobs/<job>`: the job picked. */
  jobId: number | undefined;
  onAttempt: (a: number) => void;
  onChanged: () => void;
}) {
  const run = data.view;
  const def = run.def;
  const session = useSession();
  const now = useNowSeconds();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [debugOpen, setDebugOpen] = useState(false);
  // The picked job (`/runs/<run>/jobs/<job>`); a job that is not in this run is Summary.
  const job = run.jobs.find((j) => j.def.id === jobId);
  usePageCrumbs(!job ? runCrumbs(run) : jobCrumbs(job, run));
  const tab =
    params.get('tab') === 'info'
      ? 'info'
      : params.get('tab') === 'flow' || params.get('view') === 'flow'
        ? 'flow'
        : 'timeline';
  const [failGone, dismissFail] = useDismissedFailure(`run:${def.id}`);
  const select = (id: number | undefined) => {
    setDebugOpen(false);
    // Another job is `/runs/<run>/jobs/<other>`; Summary is `/runs/<run>`.
    const next = new URLSearchParams(params);
    next.delete('step');
    next.delete('line');
    // LOOK311: the chosen tab (`?tab=info` or `?tab=flow`) follows the person from Summary to a job and back.
    const q = next.toString();
    const to = runPath(def.id, id);
    void navigate(`${to}${q && !to.includes('?') ? `?${q}` : ''}`, { replace: true });
  };
  // LOOK307 (D537): the debug shell of a job that is running on a crsp runner.
  const canDebug =
    job !== undefined &&
    job.state === 'running' &&
    job.def.runner !== '' &&
    job.def.machine !== GITHUB_HOSTED;
  const fail = run.jobs.find((j) => j.state === 'failed' || j.state === 'timed out');
  const st = runStatus(run.state);
  return (
    <Stack>
      <PageHeader
        title={runLabel(def)}
        action={
          <Cluster end fixed>
            <RunActions
              run={run}
              canChange={session.can('admin')}
              whyNot={session.whyNot('admin')}
              onChanged={onChanged}
              extra={
                job ? (
                  <ActionSlot reserve={RUN_WORDS.debugShell}>
                    {canDebug ? (
                      <Button
                        onPress={() => setDebugOpen(!debugOpen)}
                        expanded={debugOpen}
                      >
                        {RUN_WORDS.debugShell}
                      </Button>
                    ) : null}
                  </ActionSlot>
                ) : null
              }
            />
          </Cluster>
        }
      />
      <RunLead
        run={def}
        {...(job
          ? {}
          : {
              started: formatDateTime(data.raw.started_at ?? data.raw.created_at),
              checksTo: checksPath(data.raw.head_sha, data.raw.repository),
            })}
        extra={[`${st.word} \u00b7 ${dur(run.elapsed)}`, attemptWords(def)]
          .filter(Boolean)
          .join(' \u00b7 ')}
      />
      <SideFrame
        label={RUN_WORDS.jobsOfRun}
        toggle={RUN_WORDS.showJobs}
        side={
          <RunJobsView
            run={run}
            currentId={job?.def.id}
            onPick={select}
            summary={{ label: RUN_WORDS.summary, onOpen: () => select(undefined) }}
          />
        }
      >
        {job ? (
          <JobPanel key={job.def.id} jobId={job.def.id} debug={canDebug && debugOpen} />
        ) : (
          <>
            {fail?.failedStep && !failGone ? (
              <FailureNote job={fail} step={fail.failedStep} onDismiss={dismissFail} />
            ) : null}
            {run.state === 'cancelled' && def.note ? (
              <Message tone="note">{def.note}</Message>
            ) : null}
            {/* LOOK311 (D541): the tabs start right under the Problem banner; the facts are the Info tab. */}
            <Stack>
              <Tabs
                label={RUN_WORDS.jobsViews}
                tabs={[
                  { id: 'timeline', label: WORDS.runsViewTimeline },
                  { id: 'flow', label: WORDS.runsViewFlow },
                  { id: 'info', label: RUN_WORDS.info },
                ]}
                current={tab}
                onChange={(id) => {
                  const next = new URLSearchParams(params);
                  next.delete('view');
                  next.delete('tab');
                  if (id !== 'timeline') next.set('tab', id);
                  setParams(next, { replace: true });
                }}
              />
              {tab === 'info' ? (
                <RunInfo data={data} onAttempt={onAttempt} onChanged={onChanged} />
              ) : (
                <Pane
                  title={tab === 'flow' ? WORDS.runsViewFlow : RUN_WORDS.timeline}
                  plain
                >
                  {tab === 'flow' ? (
                    <RunFlowView run={run} onPick={select} currentId={undefined} />
                  ) : (
                    <RunJobsTimeline
                      run={run}
                      t={now}
                      picked={undefined}
                      onPick={select}
                    />
                  )}
                </Pane>
              )}
            </Stack>
          </>
        )}
      </SideFrame>
    </Stack>
  );
}
