// CRSP733 WP-B, LOOK292, LOOK295 (D525): the run page, shaped like GitHub's run page, and the job page with it (one screen).
// Header: the run's title and number, its state and the run's actions in one row. Under it the frame: the run's jobs as a
// list at the side (Summary above them; matrix jobs folded), and the picked thing beside it. With Summary picked (the
// address `/runs/<id>`): the run's facts and the Timeline | Flow tabs. With a job picked (`?job=`): that job's facts, its
// steps on one clock and "Steps and log" (`JobPanel`). A job pressed in the list, in the Timeline or in the Flow sets the
// same `?job=`; nothing navigates away. The page passes data only: every part is from `@snap/ui` or `crsp/common`.
import {
  FactGrid,
  Cluster,
  Message,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  SideFrame,
  Stack,
  Tabs,
  Text,
} from '@snap/ui';
import { useParams, useSearchParams } from 'react-router-dom';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { RunActions } from '../../common/actions';
import { RunLead, runCrumbs, usePageCrumbs } from '../../common/crumbs';
import { FailureNote } from '../../common/failure';
import { runFacts } from '../../common/facts';
import { dur } from '../../common/format';
import { RunJobsTimeline } from '../../common/jobsTimeline';
import { useNowSeconds } from '../../common/model/hooks';
import { useRunPage, type RunPageData } from '../../common/model/pages';
import type { RunDef } from '../../common/model/types';
import { RunFlowView, RunJobsView } from '../../common/runFlow';
import { RUN_WORDS } from '../../common/runPageWords';
import { runStatus } from '../../common/states';
import { WORDS, runLabel } from '../../common/words';
import { JobPanel } from './JobPanel';
import { RunMore } from './RunMore';

export function RunPage() {
  const { runId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const attempt = Number(params.get('attempt')) || undefined;
  const { result, reload } = useRunPage(Number(runId), attempt);
  return (
    <Page>
      <Load result={result} what="the run" reload={reload} heading={WORDS.run}>
        {(d) => (
          <RunBody
            key={`${d.view.def.id}-${d.view.def.attempt}`}
            data={d}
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
  onAttempt,
  onChanged,
}: {
  data: RunPageData;
  onAttempt: (a: number) => void;
  onChanged: () => void;
}) {
  const run = data.view;
  const def = run.def;
  const session = useSession();
  const now = useNowSeconds();
  const [params, setParams] = useSearchParams();
  usePageCrumbs(runCrumbs(run));
  // The picked job: `?job=`; a job that is not in this run is Summary. Old job links land here too (`/jobs/<id>`).
  const job = run.jobs.find((j) => String(j.def.id) === params.get('job'));
  const tab = params.get('view') === 'flow' ? 'flow' : 'timeline';
  const select = (id: number | undefined) => {
    const next = new URLSearchParams(params);
    next.delete('step');
    next.delete('line');
    if (id === undefined) next.delete('job');
    else next.set('job', String(id));
    setParams(next, { replace: true });
  };
  const fail = run.jobs.find((j) => j.state === 'failed' || j.state === 'timed out');
  const st = runStatus(run.state);
  return (
    <Stack>
      <PageHeader
        title={runLabel(def)}
        action={
          <Cluster end>
            <RunActions
              run={run}
              canChange={session.can('admin')}
              whyNot={session.whyNot('admin')}
              onChanged={onChanged}
            />
          </Cluster>
        }
      />
      <RunLead
        run={def}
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
          <JobPanel key={job.def.id} jobId={job.def.id} />
        ) : (
          <>
            {fail?.failedStep ? <FailureNote job={fail} step={fail.failedStep} /> : null}
            {run.state === 'cancelled' && def.note ? (
              <Message tone="note">{def.note}</Message>
            ) : null}
            <Pane title="Run">
              <FactGrid dense items={runFacts(run, 'page')} />
            </Pane>
            <Stack>
              <Tabs
                label={RUN_WORDS.jobsViews}
                tabs={[
                  { id: 'timeline', label: WORDS.runsViewTimeline },
                  { id: 'flow', label: WORDS.runsViewFlow },
                ]}
                current={tab}
                onChange={(id) => {
                  const next = new URLSearchParams(params);
                  if (id === 'flow') next.set('view', 'flow');
                  else next.delete('view');
                  setParams(next, { replace: true });
                }}
              />
              <Pane
                title={tab === 'flow' ? WORDS.runsViewFlow : RUN_WORDS.timeline}
                count={run.jobs.length}
              >
                {tab === 'flow' ? (
                  <RunFlowView run={run} onPick={select} currentId={undefined} />
                ) : (
                  <RunJobsTimeline run={run} t={now} picked={undefined} onPick={select} />
                )}
              </Pane>
            </Stack>
          </>
        )}
      </SideFrame>
      <MoreSection title={RUN_WORDS.moreTitle}>
        <Text tone="muted">{RUN_WORDS.moreRun}</Text>
        <RunMore data={data} onAttempt={onAttempt} onChanged={onChanged} />
      </MoreSection>
    </Stack>
  );
}
