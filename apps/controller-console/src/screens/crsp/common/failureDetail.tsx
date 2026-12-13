// LOOK311: the detail of a failure for the Info tab of a run and of a job (owner, 12:18): the failed job, the failed step (a
// link to its log), the exit code, the error lines of the step and, for a run, the annotation counts. The Problem banner keeps
// its one line; this adds what it does not say. Reads the same log endpoint the banner does. Shared parts only.
import { InlineFacts, Pane, Stack, Text, TextLink } from '@crsp/ui';
import { unwrap, useClient } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useJobDetail } from '../../jobs/api';
import { JobLink } from './links';
import type { JobView, StepView } from './model/types';
import { runPath } from './paths';
import { RUN_WORDS } from './runPageWords';

const MAX_LINES = 5;
const plain = (t: string): string => t.replace(/^##\[[a-z]+\]/, '').trim();

/** The error lines of one failed step and its exit code, when the log says one. */
function useStepErrors(jobId: number, step: number) {
  const client = useClient();
  const { result } = useLoad(
    async (signal) => {
      try {
        const log = await unwrap(
          client.GET('/api/v1/jobs/{jobId}/log', {
            params: { path: { jobId }, query: { step } },
            signal,
          }),
        );
        const lines = log.lines
          .filter((l) => l.kind === 'error' || l.text.startsWith('##[error]'))
          .map((l) => plain(l.text))
          .filter(Boolean);
        const all = log.lines.map((l) => plain(l.text));
        const exit = [...lines, ...all]
          .map((t) => /exit(?:ed)?(?: with)? code (\d+)/i.exec(t)?.[1])
          .find(Boolean);
        return { lines: lines.slice(0, MAX_LINES), total: lines.length, exit };
      } catch {
        return { lines: [] as string[], total: 0, exit: undefined };
      }
    },
    [jobId, step],
    [],
  );
  return result.state === 'ready' ? result.data : undefined;
}

/** The annotations of the run by level: "1 error, 0 warnings". */
function useAnnotationWords(runId: number | undefined): string | undefined {
  const client = useClient();
  const { result } = useLoad(
    async (signal) => {
      if (runId === undefined) return undefined;
      try {
        const a = await unwrap(
          client.GET('/api/v1/runs/{runId}/annotations', {
            params: { path: { runId: String(runId) } },
            signal,
          }),
        );
        if (!a.available || a.items.length === 0) return undefined;
        const n = (l: string) => a.items.filter((x) => x.level === l).length;
        return RUN_WORDS.annotationCounts(n('error'), n('warning'));
      } catch {
        return undefined;
      }
    },
    [runId],
    [],
  );
  return result.state === 'ready' ? result.data : undefined;
}

function FailedJob({
  job,
  step,
  link,
  annotations,
}: {
  job: JobView;
  step: StepView;
  link: boolean;
  annotations: string | undefined;
}) {
  const e = useStepErrors(job.def.id, step.n);
  // LOOK314: the run page does not carry the steps of its jobs; the count comes from the job's own record, as the job's Info does.
  const detail = useJobDetail(job.def.id);
  const total =
    job.steps.length > 0
      ? job.steps.length
      : detail.result.state === 'ready'
        ? (detail.result.data.steps?.length ?? 0)
        : 0;
  return (
    <InlineFacts
      items={[
        ...(link
          ? [
              {
                name: RUN_WORDS.failedJob,
                value: (
                  <JobLink
                    job={{ id: job.def.id, runId: job.def.runId, name: job.def.name }}
                  />
                ),
              },
            ]
          : []),
        {
          name: RUN_WORDS.failedStep,
          value: (
            <TextLink to={`${runPath(job.def.runId, job.def.id)}?step=${step.n}`}>
              {RUN_WORDS.stepOf(step.n, total, step.name)}
            </TextLink>
          ),
        },
        ...(e?.exit ? [{ name: RUN_WORDS.exitCode, value: e.exit }] : []),
        ...(annotations ? [{ name: RUN_WORDS.annotations, value: annotations }] : []),
        ...(e && e.lines.length > 0
          ? [
              {
                name: RUN_WORDS.errorLines,
                value: (
                  <Stack>
                    {e.lines.map((t, i) => (
                      <Text key={i}>{t}</Text>
                    ))}
                    {e.total > e.lines.length ? (
                      <TextLink
                        to={`${runPath(job.def.runId, job.def.id)}?step=${step.n}`}
                      >
                        {RUN_WORDS.showAllLines(e.total)}
                      </TextLink>
                    ) : null}
                  </Stack>
                ),
              },
            ]
          : []),
      ]}
    />
  );
}

/** The Failures group: one block per failed job (the run), or the one job. Null when nothing failed. */
export function FailureGroup({
  jobs,
  runId,
  link,
}: {
  jobs: readonly JobView[];
  runId?: number | undefined;
  /** The run lists the job by name; the job's own page does not. */
  link: boolean;
}) {
  const annotations = useAnnotationWords(runId);
  const failed = jobs.filter(
    (j) => j.failedStep && (j.state === 'failed' || j.state === 'timed out'),
  );
  if (failed.length === 0) return null;
  return (
    <Pane title={RUN_WORDS.failures} count={failed.length}>
      <Stack>
        {failed.map((j) => (
          <FailedJob
            key={j.def.id}
            job={j}
            step={j.failedStep as StepView}
            link={link}
            annotations={annotations}
          />
        ))}
      </Stack>
    </Pane>
  );
}
