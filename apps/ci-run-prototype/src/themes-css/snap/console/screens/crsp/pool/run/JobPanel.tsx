// LOOK295 (D525): the picked job of the run frame, which is also what the old job page showed (`/jobs/<id>` now opens the
// run with `?job=`). The job's failure line, its facts, what it used on its machine, its steps on one clock (a step row picks
// the step: `?step=`, the log below opens and shows it) and the one log (LOOK294), then the "More" section.
// The page passes the job's id; every part is shared.
import { FactGrid, MoreSection, Stack, Text } from '@snap/ui';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Load } from '../../../common';
import { useJobResources } from '../../../insights/api';
import { sizeOf } from '../../../jobs/jobWords';
import { FailureNote } from '../../common/failure';
import { jobLineFacts } from '../../common/facts';
import { JobLogViewer, type LogFocus } from '../../common/jobLog';
import { usageFacts, usageOf } from '../../common/jobTimeline';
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

/** LOOK297: the one job line above the Steps frame: result and time, where it ran, labels, CPU and memory. What it
 * used is read from the job's resources only for a job that ran. */
function JobLine({ job, now }: { job: JobView; now: number }) {
  const ran =
    job.def.runner !== '' && job.state !== 'waiting' && job.state !== 'upcoming';
  if (!ran) return <FactGrid dense items={jobLineFacts(job)} />;
  return <MeasuredLine job={job} now={now} />;
}

function MeasuredLine({ job, now }: { job: JobView; now: number }) {
  const { result } = useJobResources(job.def.id);
  const size = sizeOf(job.def.labels);
  const usage =
    result.state === 'ready'
      ? usageOf(result.data, size ? { cpus: size.cpus, gb: size.gb } : undefined)
      : undefined;
  return (
    <FactGrid dense items={[...jobLineFacts(job), ...usageFacts(job, now, usage)]} />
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
      <JobLine job={job} now={now} />
      <JobLogViewer
        key={def.id}
        job={job}
        focus={stepFocus}
        heading={RUN_WORDS.stepsAndLog}
        onPickStep={pick}
        picked={pickedStep}
      />
      <MoreSection title={RUN_WORDS.moreTitle}>
        <Text tone="muted">{RUN_WORDS.moreJob}</Text>
        <JobMore job={data.raw} />
      </MoreSection>
    </Stack>
  );
}
