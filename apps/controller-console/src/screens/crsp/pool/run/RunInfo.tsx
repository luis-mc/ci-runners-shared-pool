// LOOK311 (D541): the Info tab of the Run Summary, a summary compiled from the run's jobs, in short groups side by side
// (the shared InfoPanel, the same part as the job's): Outcome (jobs by state with their glyphs, wall time against job time), Timing (queue wait with the
// saving under it, the slowest job, the job that waited longest, when it ended), Workflow (workflow file, trigger), Where it
// ran (a table by machine: jobs, runners, job time, queue wait), then the optional parts that have content (RunExtras).
// What the title, the line under it, the Steps and the Timeline already say is not said again. Shared parts only.
import { Cluster, InfoPanel, Stack, Status, Table, Text, type Column } from '@crsp/ui';
import { useRunSavings } from '../../../insights/api';
import { FailureGroup } from '../../common/failureDetail';
import { clock, dur } from '../../common/format';
import { JobLink, MachineLink } from '../../common/links';
import { machinesOfRun } from '../../common/model/map';
import type { JobState, JobView, RunView } from '../../common/model/types';
import type { RunPageData } from '../../common/model/pages';
import { RUN_WORDS } from '../../common/runPageWords';
import { jobStatus } from '../../common/states';
import { WORDS } from '../../common/words';
import { RunExtras } from './RunExtras';

const ORDER: readonly JobState[] = [
  'running',
  'waiting',
  'upcoming',
  'failed',
  'timed out',
  'passed',
  'cancelled',
  'skipped',
];

/** "\u25b6 2 running  \u2715 1 failed  \u2713 5 passed": each state with its glyph and colour, only the states that have jobs. */
function JobCountsValue({ run }: { run: RunView }) {
  const parts = ORDER.map(
    (s) => [s, run.jobs.filter((j) => j.state === s).length] as const,
  ).filter(([, n]) => n > 0);
  if (parts.length === 0) return <>{RUN_WORDS.noJobsYet}</>;
  return (
    <Cluster>
      {parts.map(([s, n]) => {
        const st = jobStatus(s);
        return (
          <Status
            key={s}
            kind={st.kind}
            word={`${n} ${s === 'upcoming' ? 'not queued yet' : st.word}`}
          />
        );
      })}
    </Cluster>
  );
}

const ran = (j: JobView) =>
  j.def.runner !== '' &&
  j.state !== 'waiting' &&
  j.state !== 'upcoming' &&
  j.state !== 'skipped';
const jobLink = (j: JobView) => (
  <JobLink job={{ id: j.def.id, runId: j.def.runId, name: j.def.name }} />
);

interface MachineRow {
  machine: string;
  name: string;
  jobs: number;
  runners: string;
  time: number;
  wait: number;
}

const MACHINE_COLUMNS: Column<MachineRow>[] = [
  {
    id: 'machine',
    header: RUN_WORDS.machine,
    cell: (m) => <MachineLink id={m.machine} name={m.name} />,
    wrap: true,
  },
  { id: 'jobs', header: RUN_WORDS.jobsColumn, cell: (m) => String(m.jobs) },
  { id: 'time', header: RUN_WORDS.jobTime, cell: (m) => dur(m.time) },
  { id: 'wait', header: WORDS.queueWait, cell: (m) => dur(m.wait) },
  { id: 'runners', header: RUN_WORDS.runners, cell: (m) => m.runners, wrap: true },
];

export function RunInfo({
  data,
  onAttempt,
  onChanged,
}: {
  data: RunPageData;
  onAttempt: (a: number) => void;
  onChanged: () => void;
}) {
  const run = data.view;
  const { result } = useRunSavings(run.def.id);
  const saved = result.state === 'ready' ? result.data.savings.slice(0, 3) : [];
  const jobs = run.jobs.filter((j) => j.state !== 'skipped' && j.state !== 'upcoming');
  const ranJobs = run.jobs.filter(ran);
  const waited = jobs.reduce((a, j) => a + j.waited, 0);
  const jobTime = ranJobs.reduce((a, j) => a + j.elapsed, 0);
  const slowest = [...ranJobs].sort((a, b) => b.elapsed - a.elapsed)[0];
  const longestWait = [...jobs].sort((a, b) => b.waited - a.waited)[0];
  const machines: MachineRow[] = machinesOfRun(run).map((m) => {
    const mine = run.jobs.filter((j) => j.def.machine === m.machine && ran(j));
    return {
      machine: m.machine,
      name: m.name,
      jobs: m.jobs,
      runners: m.runners.join(', '),
      time: mine.reduce((a, j) => a + j.elapsed, 0),
      wait: mine.reduce((a, j) => a + j.waited, 0),
    };
  });
  const d = run.def;
  const outcome = [
    { name: WORDS.jobs, value: <JobCountsValue run={run} /> },
    ...(jobTime > 0
      ? [
          {
            name: RUN_WORDS.wallVsJobTime,
            value: `${dur(run.elapsed)} \u00b7 ${dur(jobTime)} ${RUN_WORDS.ofJobTime}`,
          },
        ]
      : []),
  ];
  const timing = [
    ...(jobs.length > 0
      ? [
          {
            name: WORDS.queueWaitAll,
            value:
              saved.length > 0 ? (
                <Stack>
                  <Text>{dur(waited)}</Text>
                  {saved.map((x) => (
                    <Text key={x.job} tone="muted">
                      {x.words}
                    </Text>
                  ))}
                </Stack>
              ) : (
                dur(waited)
              ),
          },
        ]
      : []),
    ...(slowest
      ? [
          {
            name: RUN_WORDS.slowestJob,
            value: (
              <>
                {jobLink(slowest)} {dur(slowest.elapsed)}
              </>
            ),
          },
        ]
      : []),
    ...(longestWait && longestWait.waited > 0
      ? [
          {
            name: RUN_WORDS.longestWait,
            value: (
              <>
                {jobLink(longestWait)} {dur(longestWait.waited)}
              </>
            ),
          },
        ]
      : []),
    ...(run.endedAt !== undefined
      ? [{ name: RUN_WORDS.ended, value: clock(run.endedAt) }]
      : []),
  ];
  return (
    <Stack>
      <InfoPanel
        groups={[
          {
            title: RUN_WORDS.failures,
            part: <FailureGroup jobs={run.jobs} runId={run.def.id} link />,
          },
          { title: RUN_WORDS.outcome, items: outcome },
          { title: RUN_WORDS.timing, items: timing },
          {
            title: RUN_WORDS.whereItRan,
            part:
              machines.length > 0 ? (
                <Table
                  caption={RUN_WORDS.machinesCaption}
                  title={RUN_WORDS.whereItRan}
                  columns={MACHINE_COLUMNS}
                  rows={machines}
                  rowKey={(m) => m.machine}
                />
              ) : undefined,
          },
          {
            title: RUN_WORDS.workflow,
            items: [
              {
                name: RUN_WORDS.workflowFact,
                value: `${d.workflow} (${d.workflowFile})`,
              },
              { name: RUN_WORDS.trigger, value: d.event },
            ],
          },
        ]}
      />
      <RunExtras data={data} onAttempt={onAttempt} onChanged={onChanged} />
    </Stack>
  );
}
