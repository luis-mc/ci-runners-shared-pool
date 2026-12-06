// One run (LOOK178; prototype runs7 `Run7Screen`): the result first, then what went wrong, then the jobs, the
// annotations and the artifacts, and the actions Re-run and Stop. The run's history, forecast and facts stay in one
// folded pane (Q-R6). The page passes data only: every part is from @crsp/ui and the dialogs are the shared ones of
// `screens/runs`. Job summaries and cache hits per run have no source in the API (Q-R3), so the page has no pane for them.
import {
  ActionBar,
  Breadcrumbs,
  Button,
  Disclosure,
  ExternalButton,
  Facts,
  JobGraph,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  Stack,
  Status,
  Table,
  Tabs,
  Text,
  TextLink,
  Waterfall,
  formatDateTime,
  formatDuration,
  type Column,
} from '@crsp/ui';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Schemas } from '../../api/api';
import { Load } from '../common';
import { SavingsPane } from '../insights/JobInsights';
import { LAYER_WORDS, LayerStep } from '../repositories/layerStep';
import { RerunDialog } from '../runs/RerunDialog';
import { StopDialog } from '../runs/StopDialog';
import type { RunActionRun } from '../runs/runActions';
import { useRun } from './api';
import { RUN_JOBS_ID, RunJobsTable } from './RunJobs';
import { AnnotationsPane, ArtifactsPane, WhatWentWrong } from './RunPanes';
import { basisFor, graphSource } from './runBasis';
import { edgesOf, graphNodes, runRows } from './runViews';
import {
  JOB_RANK,
  JOB_STATUS,
  JOB_WORD,
  RUN_STATUS,
  checksPath,
  countsLine,
  failedOf,
  failureLine,
  isLive,
  jobKind,
  jobLine,
  jobPath,
  leadLine,
  runKind,
  shortSha,
  statusLine,
  titleOf,
  waitBanner,
  whenLine,
} from './runWords';
import {
  FOLLOW_UP_RUNNING,
  etaWords,
  followUpWords,
  repoPath,
  sourceWords,
  taskOf,
  type Job,
} from './words';

type RunItem = Schemas['RunItem'];

const NOW_PATH = '/pool/now';

export function RunPage() {
  const { runId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const attempt = Number(params.get('attempt')) || undefined;
  const { result, reload } = useRun(Number(runId), attempt, true);
  const run = result.state === 'ready' ? result.data : undefined;
  return (
    <Page>
      <Breadcrumbs
        trail={[
          { to: NOW_PATH, label: 'Now' },
          { label: run ? `${run.repository} #${run.id}` : 'Run' },
        ]}
      />
      {run ? null : (
        <PageHeader title="Run" lead="One workflow run and all of its jobs." />
      )}
      <Load result={result} what="the run" reload={reload}>
        {(r) => (
          <RunBody
            run={r}
            onAttempt={(a) => setParams({ attempt: String(a) })}
            onChanged={reload}
          />
        )}
      </Load>
    </Page>
  );
}

/** What the Re-run and Stop dialogs need of the run: the job states in the prototype's words. */
export function actionRun(run: RunItem): RunActionRun {
  return {
    id: run.id,
    attempt: run.attempt,
    jobs: run.jobs.map((j) => ({
      id: j.id,
      name: j.job_name,
      state: jobKind(j),
      seconds: j.run_seconds,
    })),
  };
}

/** The layers the queued jobs of a run wait for, once each (CRSP522): the line and the same button as the Needs row. */
function WaitingForLayer({ run, onChanged }: { run: RunItem; onChanged: () => void }) {
  const seen = new Map<string, NonNullable<RunItem['jobs'][number]['wait_layer']>>();
  for (const j of run.jobs)
    if (j.state === 'queued' && j.wait_reason === 'missing_layer' && j.wait_layer)
      seen.set(`${j.wait_layer.repository_id}/${j.wait_layer.need_id}`, j.wait_layer);
  if (seen.size === 0) return null;
  return (
    <Pane title="Why it waits">
      <Stack>
        {[...seen.values()].map((w) => (
          <Stack key={`${w.repository_id}/${w.need_id}`}>
            <Text>{LAYER_WORDS.waitsFor(w.layer)}</Text>
            <Text tone="muted">{LAYER_WORDS.runNeeds(w.layer)}</Text>
            <LayerStep
              repositoryId={w.repository_id}
              needId={w.need_id}
              layer={{ id: w.layer, route: w.route, state: w.state }}
              onNeeds={onChanged}
            />
          </Stack>
        ))}
      </Stack>
    </Pane>
  );
}

interface JobRow {
  job: Job;
  kind: ReturnType<typeof jobKind>;
}

const jobColumns = (run: RunItem, now: number): Column<JobRow>[] => [
  {
    id: 'state',
    header: 'State',
    cell: (r) => <Status kind={JOB_STATUS[r.kind]} word={JOB_WORD[r.kind]} />,
    sort: (r) => JOB_RANK[r.kind],
  },
  {
    id: 'job',
    header: 'Job',
    grow: 2,
    cell: (r) => (
      <TextLink
        to={jobPath(
          r.job.id,
          r.kind === 'failed' && r.job.failed_step
            ? { step: r.job.failed_step.number, line: 1 }
            : undefined,
        )}
      >
        {r.job.job_name}
      </TextLink>
    ),
    title: (r) => r.job.job_name,
  },
  {
    id: 'what',
    header: 'What happened',
    grow: 3,
    cell: (r) => jobLine(run, r.job, now),
    title: (r) => jobLine(run, r.job, now),
  },
  {
    id: 'where',
    header: 'Runs on',
    secondary: true,
    cell: (r) => [r.job.runner?.machine_name, r.job.backend].filter(Boolean).join(', '),
  },
  {
    id: 'time',
    header: 'Time',
    secondary: true,
    cell: (r) =>
      r.job.run_seconds !== undefined ? formatDuration(r.job.run_seconds) : '',
  },
];

function JobsPane({ run, now }: { run: RunItem; now: number }) {
  const navigate = useNavigate();
  const rows: JobRow[] = run.jobs
    .map((job) => ({ job, kind: jobKind(job) }))
    .sort((a, b) => JOB_RANK[a.kind] - JOB_RANK[b.kind]);
  const front = rows.filter((r) => ['failed', 'waiting', 'running'].includes(r.kind));
  const rest = rows.filter((r) => !['failed', 'waiting', 'running'].includes(r.kind));
  const open = (j: Job) =>
    void navigate(
      jobKind(j) === 'failed' && j.failed_step
        ? jobPath(j.id, { step: j.failed_step.number, line: 1 })
        : jobPath(j.id),
    );
  const columns = jobColumns(run, now);
  const words = [...new Set(rest.map((r) => JOB_WORD[r.kind]))].join(', ');
  return (
    <Pane title="Jobs" count={run.jobs.length}>
      <Stack>
        <JobGraph
          label={`Jobs of run #${run.id} and what each needs`}
          nodes={graphNodes(run, now, open)}
          edges={edgesOf(run)}
          emptyText="This run has no jobs."
        />
        {front.length > 0 ? (
          <Table
            caption="The jobs that failed, wait or run, problems first"
            columns={columns}
            rows={front}
            rowKey={(r) => String(r.job.id)}
            fold="lines"
            oneLine
            action={{
              label: 'Open job',
              to: (r) => jobPath(r.job.id),
              name: (r) => r.job.job_name,
            }}
          />
        ) : null}
        {rest.length > 0 ? (
          <Disclosure
            summary={`${rest.length} other ${rest.length === 1 ? 'job' : 'jobs'} (${words})`}
          >
            <Table
              caption="The other jobs of the run"
              columns={columns}
              rows={rest}
              rowKey={(r) => String(r.job.id)}
              fold="lines"
              oneLine
              action={{
                label: 'Open job',
                to: (r) => jobPath(r.job.id),
                name: (r) => r.job.job_name,
              }}
            />
          </Disclosure>
        ) : null}
      </Stack>
    </Pane>
  );
}

/** Attempts, facts, the graph's source, the timeline and the table of jobs: the console's extras, folded (Q-R6). */
function MoreAboutRun({
  run,
  now,
  onAttempt,
}: {
  run: RunItem;
  now: number;
  onAttempt: (a: number) => void;
}) {
  const navigate = useNavigate();
  const view = runRows(run, now, (j) => void navigate(jobPath(j.id)));
  return (
    <Pane
      title="More about this run"
      fold={{
        summary:
          run.attempts.length > 1
            ? `${run.attempts.length} attempts, facts, timeline and forecast`
            : 'Facts, timeline and forecast',
      }}
    >
      <Stack>
        {run.attempts.length > 1 ? (
          <Tabs
            label="Attempts of this run"
            tabs={run.attempts.map((a) => ({ id: String(a), label: `Attempt ${a}` }))}
            current={String(run.attempt)}
            onChange={(a) => onAttempt(Number(a))}
          />
        ) : null}
        <Facts
          items={[
            {
              name: 'Repository',
              value: <TextLink to={repoPath(run.repository)}>{run.repository}</TextLink>,
            },
            { name: 'Branch', value: run.branch },
            { name: 'Task', value: taskOf(run) },
            { name: 'Commit and event', value: sourceWords(run) },
            {
              name: 'Pull request',
              value: run.pull_request
                ? `#${run.pull_request}${run.pull_request_title ? `, ${run.pull_request_title}` : ''}`
                : 'none',
            },
            {
              name: 'Started',
              value: formatDateTime(run.started_at ?? run.created_at),
            },
            ...(run.started_next.length > 0
              ? [
                  {
                    name: 'Started next',
                    value: (
                      <Stack>
                        {run.started_next.map((f) => (
                          <Text key={f.run_id}>
                            <TextLink to={`/pool/now/runs/${f.run_id}`}>
                              {f.workflow_name}
                            </TextLink>
                            {followUpWords(f).slice(f.workflow_name.length)}
                          </Text>
                        ))}
                      </Stack>
                    ),
                  },
                ]
              : []),
            ...(run.eta
              ? [
                  {
                    name: 'Should end',
                    value: `${etaWords(run.eta)}, ${basisFor(run)}`,
                  },
                ]
              : []),
          ]}
        />
        <Text tone="muted">{graphSource(run)}</Text>
        <Waterfall
          label={`Jobs of run ${run.id}`}
          rows={view.rows}
          totalSec={view.totalSec}
          {...(view.nowSec !== undefined ? { nowSec: view.nowSec } : {})}
          emptyText="This run has no jobs."
          altTable={RUN_JOBS_ID}
        />
        {run.jobs.length > 0 ? (
          <RunJobsTable
            run={run}
            now={now}
            onOpen={(j) => void navigate(jobPath(j.id))}
          />
        ) : null}
        <SavingsPane runId={run.id} />
      </Stack>
    </Pane>
  );
}

/** The run's earlier attempts as one line with a link each (Q-R6: an "Earlier attempts" line). */
function EarlierAttempts({ run }: { run: RunItem }) {
  const earlier = run.attempts.filter((a) => a < run.attempt);
  if (earlier.length === 0) return null;
  return (
    <Text>
      Earlier attempts:{' '}
      {earlier.map((a, i) => (
        <span key={a}>
          {i > 0 ? ', ' : ''}
          <TextLink to={`/pool/now/runs/${run.id}?attempt=${a}`}>attempt {a}</TextLink>
        </span>
      ))}
      .
    </Text>
  );
}

function RunBody({
  run,
  onAttempt,
  onChanged,
}: {
  run: RunItem;
  onAttempt: (a: number) => void;
  onChanged: () => void;
}) {
  const [dialog, setDialog] = useState<'rerun' | 'stop' | 'force' | null>(null);
  const [said, setSaid] = useState('');
  const [stopped, setStopped] = useState(false);
  const now = Date.now();
  const live = isLive(run);
  const kind = runKind(run);
  const failed = failedOf(run);
  const first = failed[0];
  const problem = failureLine(run);
  const banner = waitBanner(run);
  const url = run.html_url.startsWith('https://') ? run.html_url : undefined;
  const data = actionRun(run);
  return (
    <Stack>
      <PageHeader title={titleOf(run)} lead={leadLine(run)} />
      <Text>
        <Status kind={RUN_STATUS[kind]} word={kind} />{' '}
        {run.overall_state === 'follow_up_running' ? (
          <Status kind="running" word={FOLLOW_UP_RUNNING} />
        ) : null}{' '}
        {whenLine(run, now)}
        {countsLine(run) ? ` · ${countsLine(run)}` : ''}
      </Text>
      <EarlierAttempts run={run} />
      {problem && first ? (
        <Message
          tone="problem"
          action={
            <LinkButton
              to={jobPath(
                first.id,
                first.failed_step
                  ? { step: first.failed_step.number, line: 1 }
                  : undefined,
              )}
            >
              Open the log at the error
            </LinkButton>
          }
        >
          {problem}
        </Message>
      ) : null}
      {first ? <WhatWentWrong job={first} /> : null}
      {banner ? <Message tone="needs-you">{banner}</Message> : null}
      <WaitingForLayer run={run} onChanged={onChanged} />
      <JobsPane run={run} now={now} />
      <AnnotationsPane runId={run.id} />
      <ArtifactsPane runId={run.id} />
      <MoreAboutRun run={run} now={now} onAttempt={onAttempt} />
      <Disclosure summary="More facts of the run">
        <Stack>
          <Text>
            Checks of this commit:{' '}
            <TextLink to={checksPath(run)}>
              all checks of {shortSha(run.head_sha)}
            </TextLink>
          </Text>
          <Text>GitHub run id {run.id}</Text>
        </Stack>
      </Disclosure>
      <ActionBar
        status={statusLine(run, stopped, said)}
        secondary={
          <>
            {live && stopped ? (
              <Button
                kind="stop"
                onPress={() => setDialog('force')}
                reason="Use it when Stop did not end the run."
              >
                Force stop
              </Button>
            ) : null}
            {url ? <ExternalButton href={url}>Open on GitHub</ExternalButton> : null}
          </>
        }
        primary={
          live ? (
            <Button
              kind="stop"
              disabled={stopped}
              reason="Stop asked"
              onPress={() => setDialog('stop')}
            >
              Stop the run
            </Button>
          ) : (
            <Button kind="primary" onPress={() => setDialog('rerun')}>
              {failed.length
                ? `Re-run ${failed.length} failed ${failed.length === 1 ? 'job' : 'jobs'}`
                : 'Re-run all jobs'}
            </Button>
          )
        }
      />
      {dialog === 'rerun' ? (
        <RerunDialog
          run={data}
          onClose={() => setDialog(null)}
          onDone={(s) => {
            setSaid(s);
            setDialog(null);
            onChanged();
          }}
        />
      ) : null}
      {dialog === 'stop' || dialog === 'force' ? (
        <StopDialog
          run={data}
          force={dialog === 'force'}
          onClose={() => setDialog(null)}
          onDone={(s) => {
            setSaid(s);
            setStopped(true);
            setDialog(null);
            onChanged();
          }}
        />
      ) : null}
    </Stack>
  );
}
