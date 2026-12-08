// CRSP733 WP-B (prototype LOOK119, LOOK201, LOOK207, LOOK212 `JobScreen`): the job page. Title with Prev job and Next job,
// the line with links to its repository and its run, the failure line, the job's facts, what the job used on its machine,
// the steps on one clock (a step opens its log section), the one log (steps read one call at a time; the log flows with the
// page), the actions, and ONE collapsed "More" section with the console features the prototype's page has no place for.
import { FactGrid, MoreSection, Page, PageHeader, Pane, Stack, Text } from '@crsp/ui';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { useJobResources } from '../../../insights/api';
import { sizeOf } from '../../../jobs/jobWords';
import { RunActionBar } from '../../common/actions';
import { JobStepper, RunLead, jobCrumbs, usePageCrumbs } from '../../common/crumbs';
import { FailureNote } from '../../common/failure';
import { jobFacts } from '../../common/facts';
import { JobLogViewer, type LogFocus } from '../../common/jobLog';
import {
  JobStepsTimeline,
  JobUsage,
  usageOf,
  usageTitle,
} from '../../common/jobTimeline';
import { useNowSeconds } from '../../common/model/hooks';
import { useJobPage, type JobPageData } from '../../common/model/pages';
import type { JobView } from '../../common/model/types';
import { RUN_WORDS } from '../../common/runPageWords';
import { WORDS } from '../../common/words';
import { JobMore } from './JobMore';

export function JobPage() {
  const { id = '' } = useParams();
  const { result, reload } = useJobPage(Number(id));
  return (
    <Page>
      <Load result={result} what="the job" reload={reload} heading={WORDS.job}>
        {(d) => <JobBody key={d.view.def.id} data={d} onChanged={reload} />}
      </Load>
    </Page>
  );
}

/** `?line=3:12` opens the log at line 12 of step 3 (the run page's link to the first error). */
function lineFocus(raw: string | null): LogFocus | undefined {
  const m = /^(\d+):(\d+)$/.exec(raw ?? '');
  return m ? { step: Number(m[1]), no: Number(m[2]), token: 1 } : undefined;
}

/** What the job's own runner measured, from `/jobs/{id}/resources`; nothing is asked for a job that never ran. */
function UsageCard({ job, now }: { job: JobView; now: number }) {
  const ran =
    job.def.runner !== '' && job.state !== 'waiting' && job.state !== 'upcoming';
  if (!ran) return <JobUsage job={job} t={now} usage={undefined} />;
  return <MeasuredUsage job={job} now={now} />;
}

function MeasuredUsage({ job, now }: { job: JobView; now: number }) {
  const { result, reload } = useJobResources(job.def.id);
  const size = sizeOf(job.def.labels);
  return (
    <Load result={result} what="what this job used" reload={reload}>
      {(r) => (
        <JobUsage
          job={job}
          t={now}
          usage={usageOf(r, size ? { cpus: size.cpus, gb: size.gb } : undefined)}
        />
      )}
    </Load>
  );
}

function JobBody({ data, onChanged }: { data: JobPageData; onChanged: () => void }) {
  const job = data.view;
  const def = job.def;
  const now = useNowSeconds();
  const session = useSession();
  const [params] = useSearchParams();
  const [stepFocus, setStepFocus] = useState<LogFocus | undefined>(() =>
    lineFocus(params.get('line')),
  );
  usePageCrumbs(jobCrumbs(job, data.run));
  return (
    <Stack>
      <PageHeader title={def.name} action={<JobStepper job={job} run={data.run} />} />
      <RunLead run={job.run} job={job} />
      {job.failedStep ? <FailureNote job={job} step={job.failedStep} self /> : null}
      <Pane title={WORDS.job}>
        <FactGrid dense items={jobFacts(job, 'page')} />
      </Pane>
      <Pane title={usageTitle(job)}>
        <UsageCard job={job} now={now} />
      </Pane>
      <Pane title={RUN_WORDS.timeline}>
        <JobStepsTimeline
          job={job}
          t={now}
          picked={stepFocus?.step}
          onStep={(n) => setStepFocus({ step: n, no: 1, token: Date.now() })}
        />
      </Pane>
      <JobLogViewer key={def.id} job={job} focus={stepFocus} />
      <MoreSection title={RUN_WORDS.moreTitle}>
        <Text tone="muted">{RUN_WORDS.moreJob}</Text>
        <JobMore job={data.raw} />
      </MoreSection>
      <RunActionBar
        run={data.run}
        job={job}
        canChange={session.can('admin')}
        whyNot={session.whyNot('admin')}
        onChanged={onChanged}
      />
    </Stack>
  );
}
