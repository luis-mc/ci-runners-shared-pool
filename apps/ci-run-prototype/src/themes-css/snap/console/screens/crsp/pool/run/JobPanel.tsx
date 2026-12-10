// LOOK295 (D525): the picked job of the run frame, which is also what the old job page showed (`/jobs/<id>` now opens the
// run with `?job=`). The job's failure line, its facts, what it used on its machine, its steps on one clock (a step row picks
// the step: `?step=`, the log below opens and shows it) and the one log (LOOK294), then the "More" section.
// The page passes the job's id; every part is shared.
import { FactGrid, MoreSection, Pane, Stack, Text } from '@snap/ui';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Load } from '../../../common';
import { useJobResources } from '../../../insights/api';
import { sizeOf } from '../../../jobs/jobWords';
import { FailureNote } from '../../common/failure';
import { jobFacts } from '../../common/facts';
import { JobLogViewer, type LogFocus } from '../../common/jobLog';
import { JobStepsTimeline, JobUsage, usageOf, usageTitle } from '../../common/jobTimeline';
import { useNowSeconds } from '../../common/model/hooks';
import { useJobPage, type JobPageData } from '../../common/model/pages';
import type { JobView } from '../../common/model/types';
import { RUN_WORDS } from '../../common/runPageWords';
import { WORDS } from '../../common/words';
import { JobMore } from '../job/JobMore';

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

export function JobPanel({ jobId }: { jobId: number }) {
  const { result, reload } = useJobPage(jobId);
  return (
    <Load result={result} what="the job" reload={reload} heading={WORDS.job}>
      {(d) => <JobPanelBody key={d.view.def.id} data={d} />}
    </Load>
  );
}

function JobPanelBody({ data }: { data: JobPageData }) {
  const job = data.view;
  const def = job.def;
  const now = useNowSeconds();
  const [params, setParams] = useSearchParams();
  const pickedStep = Number(params.get('step')) || undefined;
  const [stepFocus, setStepFocus] = useState<LogFocus | undefined>(
    () =>
      lineFocus(params.get('line')) ??
      (pickedStep ? { step: pickedStep, no: 0, token: 1 } : undefined),
  );
  // LOOK294: the picked step is in the address (`?step=`); the page stays where it is.
  const pick = (n: number) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        next.set('step', String(n));
        next.delete('line');
        return next;
      },
      { replace: true },
    );
  return (
    <Stack>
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
          picked={pickedStep}
          onStep={(n) => {
            pick(n);
            setStepFocus({ step: n, no: 0, token: Date.now() });
          }}
        />
      </Pane>
      <JobLogViewer
        key={def.id}
        job={job}
        focus={stepFocus}
        heading={RUN_WORDS.stepsAndLog}
        onPickStep={pick}
      />
      <MoreSection title={RUN_WORDS.moreTitle}>
        <Text tone="muted">{RUN_WORDS.moreJob}</Text>
        <JobMore job={data.raw} />
      </MoreSection>
    </Stack>
  );
}
