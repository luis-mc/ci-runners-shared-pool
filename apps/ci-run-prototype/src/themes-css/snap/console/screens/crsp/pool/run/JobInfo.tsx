// LOOK311 (D542): the Info tab of the job view, in short groups side by side (the shared InfoPanel): Outcome (result with its
// glyph, the steps, the slowest step), Timing (started, ended), Where it ran (runner and machine, labels as tags, matrix),
// Dependencies (the jobs it needs, the jobs that need it, the attempt). The wait is not here: the Steps timeline says it
// once (owner, 11 Dec). What the header, the banners and the Steps already say is not said again. Shared parts only.
import { Cluster, InfoPanel, Tag, TextLink } from '@snap/ui';
import { jobLineFacts } from '../../common/facts';
import { FailureGroup } from '../../common/failureDetail';
import { clock, dur } from '../../common/format';
import { JobLink, RanOn } from '../../common/links';
import type { JobPageData } from '../../common/model/pages';
import { runPath } from '../../common/paths';
import { RUN_WORDS } from '../../common/runPageWords';
import { RunsOnChips } from '../../common/runsOn';
import { RUNS_ON_WORDS, WORDS } from '../../common/words';

export function JobInfo({ data }: { data: JobPageData }) {
  const job = data.view;
  const d = job.def;
  const ran =
    d.runner !== '' &&
    job.state !== 'waiting' &&
    job.state !== 'upcoming' &&
    job.state !== 'skipped';
  const done = job.steps.filter((s) => s.state === 'passed').length;
  const failedStep = job.failedStep;
  const needs = d.needs ?? [];
  const needsMe = data.run.jobs.filter((j) => j.def.needs?.includes(d.name));
  const slowest = [...job.steps]
    .filter((s) => s.secs > 0)
    .sort((a, b) => b.secs - a.secs)[0];
  const stepLink = (n: number, text: string) => (
    <TextLink to={`${runPath(d.runId, d.id)}?step=${n}`}>{text}</TextLink>
  );
  // Links in a running line with commas, so a wrapped list keeps the normal line gap.
  const jobs = (names: readonly { id: number; name: string }[]) => (
    <>
      {names.map((j, i) => (
        <span key={`${j.id}-${j.name}`}>
          {i > 0 ? ', ' : ''}
          {j.id ? <JobLink job={{ ...j, runId: d.runId }} /> : j.name}
        </span>
      ))}
    </>
  );
  const listed = (name: string) => data.run.jobs.find((x) => x.def.name === name);
  const outcome = [
    { name: WORDS.result, value: jobLineFacts(job)[0]?.value },
    ...(job.steps.length > 0 && job.state !== 'waiting' && job.state !== 'upcoming'
      ? [
          {
            name: RUN_WORDS.stepsFact,
            value: failedStep
              ? stepLink(
                  failedStep.n,
                  RUN_WORDS.failedAtOf(failedStep.n, job.steps.length),
                )
              : RUN_WORDS.stepsDone(done, job.steps.length),
          },
        ]
      : []),
    ...(slowest
      ? [
          {
            name: RUN_WORDS.slowestStep,
            value: stepLink(slowest.n, `${slowest.name} ${dur(slowest.secs)}`),
          },
        ]
      : []),
  ];
  const timing = [
    ...(ran ? [{ name: WORDS.started, value: clock(d.startAt) }] : []),
    ...(job.endedAt !== undefined
      ? [{ name: RUN_WORDS.ended, value: clock(job.endedAt) }]
      : []),
  ];
  const where = [
    { name: RUNS_ON_WORDS.runsOn, value: <RunsOnChips on={d.runsOn} /> },
    ...(d.carriedFrom
      ? [{ name: WORDS.result, value: RUN_WORDS.carried(d.carriedFrom) }]
      : []),
    ...(ran
      ? [
          {
            name: WORDS.ranOn,
            value: (
              <RanOn
                machine={d.machine}
                machineName={d.machineName}
                runnerId={d.runnerId}
                runner={d.runner}
              />
            ),
          },
          {
            name: RUN_WORDS.runnerLabels,
            value: (
              <Cluster>
                {d.labels.map((l) => (
                  <Tag key={l}>{l}</Tag>
                ))}
              </Cluster>
            ),
          },
        ]
      : []),
    ...(d.matrix ? [{ name: RUN_WORDS.matrix, value: d.matrix }] : []),
  ];
  const deps = [
    ...(needs.length > 0
      ? [
          {
            name: RUN_WORDS.needsJobs,
            value: jobs(
              needs.map((n) => {
                const j = listed(n);
                return { id: j?.def.id ?? 0, name: n };
              }),
            ),
          },
        ]
      : []),
    ...(needsMe.length > 0
      ? [
          {
            name: RUN_WORDS.neededBy,
            value: jobs(needsMe.map((j) => ({ id: j.def.id, name: j.def.name }))),
          },
        ]
      : []),
    ...(job.run.attempts > 1
      ? [{ name: RUN_WORDS.attempt, value: `${job.run.attempt} of ${job.run.attempts}` }]
      : []),
  ];
  return (
    <InfoPanel
      groups={[
        {
          title: RUN_WORDS.failures,
          part: <FailureGroup jobs={[job]} runId={d.runId} link={false} />,
        },
        { title: RUN_WORDS.outcome, items: outcome },
        { title: RUN_WORDS.timing, items: timing },
        { title: RUN_WORDS.where, items: where },
        { title: RUN_WORDS.dependencies, items: deps },
      ]}
    />
  );
}
