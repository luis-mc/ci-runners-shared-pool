// One job (port LOOK179, prototype runs7 `Job7Screen`): the result in one line, what went wrong or why it waits, the job
// card, the steps with their log (failure first, search, links to lines), CPU and memory, and the one primary action:
// the next step of a wait, Stop the run while it runs, Back to the run when it never ran, Re-run this job otherwise.
// The page reads the job and passes data to the shared parts; the dialogs are the run page's (P19).
import {
  ActionBar,
  Breadcrumbs,
  Button,
  ExternalButton,
  FactGrid,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  Stack,
  Status,
  Text,
  formatDuration,
  type LogStep,
} from '@crsp/ui';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Load } from '../common';
import type { Schemas } from '../../api/api';
import { useJobDetail, useRun } from './api';
import { DebugCard } from './DebugCard';
import { JobLog, useJobLog } from './JobLog';
import { JobResources } from './JobResources';
import { ResourcesPane, StepsSource, runsOnWords } from '../insights/JobInsights';
import { WhyItWaits, waitAction, type MainAction } from './WhyItWaits';
import { RerunDialog } from '../runs/RerunDialog';
import { StopDialog } from '../runs/StopDialog';
import type { RunActionRun } from '../runs/runActions';
import {
  errorLine,
  failedLine,
  firstErrorText,
  jobLine,
  leadLine,
  sizeOf,
  stepState,
} from './jobWords';
import { jobStatus, ranSeconds, waitedSeconds } from './words';

type JobDetail = Schemas['JobDetail'];

const ghUrl = (u: string | undefined) => (u?.startsWith('https://') ? u : undefined);

type Dialog = 'rerun' | 'stop' | null;

export function JobPage() {
  const { id = '' } = useParams();
  const { result, reload } = useJobDetail(Number(id));
  const job = result.state === 'loading' ? undefined : result.data;
  return (
    <Page>
      {job ? null : <PageHeader title="Job" lead="One job of a run." />}
      <Load result={result} what="the job" reload={reload}>
        {(job) => <JobBody j={job} />}
      </Load>
    </Page>
  );
}

const dur = (s: number | undefined): string =>
  s === undefined ? 'Not started' : formatDuration(Math.round(s));

/** The facts of the job card: where it ran and how long each part took. Not started is said, never left blank. */
function facts(j: JobDetail, now: number) {
  const started = j.state !== 'queued' && j.started_at !== undefined;
  const size = sizeOf(j.labels);
  const where = runsOnWords(j);
  const ready =
    j.slot_at && j.started_at
      ? Math.max(0, (Date.parse(j.started_at) - Date.parse(j.slot_at)) / 1000)
      : undefined;
  const waited = waitedSeconds(j, now);
  const ran = ranSeconds(j, now);
  const total =
    started && j.queued_at
      ? Math.max(
          0,
          ((j.completed_at ? Date.parse(j.completed_at) : now) -
            Date.parse(j.queued_at)) /
            1000,
        )
      : undefined;
  return [
    {
      name: 'Runs on',
      value: `${where}${size ? `, ${size.label} (${size.cpus} CPU, ${size.gb} GB)` : ''}`,
    },
    { name: 'Machine ready in', value: started ? dur(ready) : 'Not started' },
    {
      name: 'Waited in line',
      value: j.result === 'skipped' ? 'Not queued' : dur(waited),
    },
    { name: 'Ran', value: started ? dur(ran) : 'Not started' },
    { name: 'Start to end', value: started ? dur(total) : 'Not started' },
  ];
}

function JobBody({ j }: { j: JobDetail }) {
  const now = Date.now();
  const s = jobStatus(j);
  const [said, setSaid] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const url = ghUrl(j.html_url);
  const waiting = j.state === 'queued' && j.wait_reason !== undefined;
  const notQueued = j.state === 'queued' && !waiting && (j.needs?.length ?? 0) > 0;
  const skipped = j.result === 'skipped';
  const ranNothing = j.state === 'queued' || skipped;
  const running = j.state === 'running';
  const failedStep = j.steps.find((x) => stepState(x) === 'failed');
  const failed = failedLine(j);
  // The log is read only for a job that ran: it gives the first error line of the failed step.
  const log = useJobLog(j.id, j.state, !ranNothing);
  const lines: LogStep[] =
    !ranNothing && log.result.state === 'ready' && log.result.data.kind === 'steps'
      ? log.result.data.steps
      : [];
  const errText = failedStep ? firstErrorText(lines, failedStep.number) : '';
  const runJobs = useRun(j.run_id, j.run_attempt, false);
  const run: RunActionRun = {
    id: j.run_id,
    attempt: j.run_attempt,
    jobs:
      runJobs.result.state === 'ready'
        ? runJobs.result.data.jobs.map((x) => ({
            id: x.id,
            name: x.job_name,
            state:
              x.state === 'running'
                ? 'running'
                : x.result === 'failure'
                  ? 'failed'
                  : x.state,
            ...(x.run_seconds !== undefined ? { seconds: x.run_seconds } : {}),
          }))
        : [{ id: j.id, name: j.job_name, state: running ? 'running' : j.state }],
  };
  const navigate = useNavigate();
  const runTo = `/pool/now/runs/${j.run_id}?attempt=${j.run_attempt}`;
  const main: MainAction = waiting
    ? waitAction(j, url, setSaid, (to) => void navigate(to))
    : ranNothing
      ? { label: 'Back to the run', press: () => void navigate(runTo) }
      : { label: 'Re-run this job', press: () => setDialog('rerun') };
  const errTo = errorLine(j.steps, lines) ?? '';
  return (
    <Stack>
      <Breadcrumbs
        trail={[
          { to: '/pool/now', label: 'Now' },
          { to: runTo, label: `#${j.run_id} ${j.run_title ?? j.workflow ?? 'Run'}` },
          { label: j.job_name },
        ]}
      />
      <PageHeader title={j.job_name} lead={leadLine(j)} />
      <Text>
        <Status kind={s.kind} word={s.word} /> {jobLine(j)}
      </Text>
      {failed && failedStep ? (
        <Message
          tone="problem"
          action={<LinkButton to={errTo}>Show the error in the log</LinkButton>}
        >
          {failed}.{errText ? ` ${errText}` : ''}
        </Message>
      ) : null}
      {waiting ? <WhyItWaits job={j} /> : null}
      {notQueued ? (
        <Message tone="note">
          Not queued yet. It queues when {(j.needs ?? []).join(' and ')} finish.
        </Message>
      ) : null}
      <Pane title="Job card">
        <FactGrid items={facts(j, now)} />
        <StepsSource j={j} />
      </Pane>
      {ranNothing ? null : <JobLog result={log.result} reload={log.reload} />}
      {ranNothing || running ? null : <JobResources job={j} />}
      {ranNothing || !j.runner ? null : <ResourcesPane jobId={j.id} />}
      {ranNothing ? null : <DebugCard jobId={j.id} />}
      <ActionBar
        status={
          said ||
          (running
            ? 'Steps and the log update as the runner reports them.'
            : `${j.job_name} ${s.word}.`)
        }
        secondary={
          url ? <ExternalButton href={url}>Open on GitHub</ExternalButton> : undefined
        }
        primary={
          running ? (
            <Button kind="stop" onPress={() => setDialog('stop')}>
              Stop the run
            </Button>
          ) : (
            <Button kind="primary" onPress={main.press}>
              {main.label}
            </Button>
          )
        }
      />
      {dialog === 'rerun' ? (
        <RerunDialog
          run={run}
          initialJobId={j.id}
          onClose={() => setDialog(null)}
          onDone={(line) => {
            setSaid(line);
            setDialog(null);
          }}
        />
      ) : null}
      {dialog === 'stop' ? (
        <StopDialog
          run={run}
          onClose={() => setDialog(null)}
          onDone={(line) => {
            setSaid(line);
            setDialog(null);
          }}
        />
      ) : null}
    </Stack>
  );
}
