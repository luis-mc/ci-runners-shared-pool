// LOOK295 (D525): the picked job of the run frame, which is also what the old job page showed (`/jobs/<id>` now opens the
// run with `?job=`). The job's failure line, its facts, its steps on one clock (a step row picks
// the step: `?step=`, the log below opens and shows it) and the one log (LOOK294). It has no More fold (LOOK307).
// The page passes the job's id; every part is shared.
import { Pane, Stack, Tabs } from '@snap/ui';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Load } from '../../../common';
import { DebugCard } from '../../../jobs/DebugCard';
import { FailureNote, useDismissedFailure } from '../../common/failure';
import { JobLogViewer, type LogFocus } from '../../common/jobLog';
import { useJobPage, type JobPageData } from '../../common/model/pages';
import { JobInfo } from './JobInfo';
import { WaitingNote } from './JobBanners';
import { RUN_WORDS } from '../../common/runPageWords';
import { WORDS } from '../../common/words';

/** `?line=3:12` opens the log at line 12 of step 3 (the run page's link to the first error). */
function lineFocus(raw: string | null): LogFocus | undefined {
  const m = /^(\d+):(\d+)$/.exec(raw ?? '');
  return m ? { step: Number(m[1]), no: Number(m[2]), token: 1 } : undefined;
}

export function JobPanel({ jobId, debug = false }: { jobId: number; debug?: boolean }) {
  const { result, reload } = useJobPage(jobId);
  return (
    <Load result={result} what="the job" reload={reload} heading={WORDS.job}>
      {(d) => <JobPanelBody key={d.view.def.id} data={d} debug={debug} />}
    </Load>
  );
}

function JobPanelBody({ data, debug }: { data: JobPageData; debug: boolean }) {
  const job = data.view;
  const def = job.def;
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'info' ? 'info' : 'steps';
  const [failGone, dismissFail] = useDismissedFailure(`job:${def.id}`);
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
      <WaitingNote job={data.raw} />
      {debug ? (
        <Pane title={RUN_WORDS.debugShell}>
          <DebugCard jobId={def.id} />
        </Pane>
      ) : null}
      {job.failedStep && !failGone ? (
        <FailureNote job={job} step={job.failedStep} self onDismiss={dismissFail} />
      ) : null}
      {/* LOOK311 (D542): Steps first, the facts of the job are the Info tab. */}
      <Tabs
        label={RUN_WORDS.jobViews}
        tabs={[
          { id: 'steps', label: RUN_WORDS.stepsAndLog },
          { id: 'info', label: RUN_WORDS.info },
        ]}
        current={tab}
        onChange={(id) =>
          setParams(
            (old) => {
              const next = new URLSearchParams(old);
              if (id === 'info') next.set('tab', 'info');
              else next.delete('tab');
              return next;
            },
            { replace: true },
          )
        }
      />
      {tab === 'info' ? (
        <JobInfo data={data} />
      ) : (
        <JobLogViewer
          key={def.id}
          job={job}
          focus={stepFocus}
          heading={RUN_WORDS.stepsAndLog}
          onPickStep={pick}
          picked={pickedStep}
        />
      )}
    </Stack>
  );
}
