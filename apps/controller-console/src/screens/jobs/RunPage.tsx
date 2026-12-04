// One run : every job of the run as a waterfall (queue wait, then the run) and as a graph.
import {
  ActionBar,
  Badge,
  Breadcrumbs,
  Cluster,
  ExternalButton,
  Facts,
  JobGraph,
  Page,
  PageHeader,
  Section,
  Stack,
  Status,
  Tabs,
  Text,
  TextLink,
  Waterfall,
  formatDateTime,
  formatDuration,
  formatNumber,
  useLayout,
  type RunScreenData,
  useMachineCardForm,
} from '@crsp/ui';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SavingsPane } from '../insights/JobInsights';
import { Load } from '../common';
import type { Schemas } from '../../api/api';
import { LAYER_WORDS, LayerStep } from '../repositories/layerStep';
import { useRun } from './api';
import { edgesOf, graphNodes, runRows } from './runViews';
import { RunBoard } from './RunBoard';
import { RunBoardTemplated } from './RunBoardTemplated';
import { RUN_JOBS_ID, RunJobsTable } from './RunJobs';
import { basisFor, graphSource } from './runBasis';
import {
  FOLLOW_UP_RUNNING,
  etaWords,
  followUpWords,
  jobStatus,
  ranSeconds,
  jobsSummary,
  repoPath,
  sourceWords,
  taskOf,
  waitShort,
} from './words';

type RunItem = Schemas['RunItem'];

/** What a layout's step board of the run reads: each job, its state and one line of what it is doing. */
export function runScreenData(run: RunItem, now: number): RunScreenData {
  return {
    id: run.id,
    repository: run.repository,
    jobs: run.jobs.map((j) => {
      const took = ranSeconds(j, now);
      const time = took === undefined ? '' : formatDuration(Math.round(took));
      const machine = j.runner?.machine_name;
      const update =
        j.state === 'running'
          ? `running${time ? ` ${time}` : ''}${machine ? ` on ${machine}` : ''}`
          : j.state === 'queued'
            ? (waitShort(j) ?? '')
            : `${jobStatus(j).word}${time ? ` after ${time}` : ''}`;
      return {
        id: j.id,
        name: j.job_name,
        state: j.state,
        result: j.result,
        waitReason: j.wait_reason,
        update,
        machineId: j.runner?.machine_id ?? j.machine_id ?? undefined,
      };
    }),
  };
}

export function RunPage() {
  const { runId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const attempt = Number(params.get('attempt')) || undefined;
  // The list the reader came from, with its filters (Details keeps them in `back`, CRSP521).
  const back = params.get('back') ?? '';
  const list = /^\?[\w=%&.~-]*$/.test(back) ? back : '';
  const { result, reload } = useRun(Number(runId), attempt, true);
  const run = result.state === 'ready' ? result.data : undefined;
  const url = run?.html_url.startsWith('https://') ? run.html_url : undefined;
  // Mission Control (CRSP546): the run is the board of its jobs, full width; its facts, graph and timeline stay on Jobs.
  const board = useMachineCardForm() === 'unit';
  // LOOK96: a layout with its own run arrangement (Gate Board) draws the machine rack beside the same board.
  const own = useLayout().screens?.run;
  if (board)
    return (
      <Page>
        <PageHeader
          title="Run"
          lead="Every job of one run, each in its step. Nothing to configure here."
        />
        <Load result={result} what="the run" reload={reload}>
          {(r) =>
            own ? (
              <RunBoardTemplated
                Template={own}
                run={r}
                data={runScreenData(r, Date.now())}
              />
            ) : (
              <RunBoard run={r} now={Date.now()} />
            )
          }
        </Load>
      </Page>
    );
  return (
    <Page>
      <Breadcrumbs
        trail={[
          { to: `/pool/jobs${list}`, label: 'Jobs' },
          ...(run
            ? [
                {
                  to: `/pool/jobs?repository=${encodeURIComponent(run.repository)}`,
                  label: run.repository,
                },
                { label: `Run #${run.id}, attempt ${run.attempt}` },
              ]
            : [{ label: 'Run' }]),
        ]}
      />
      {run ? null : (
        <PageHeader title="Run" lead="One workflow run and all of its jobs." />
      )}
      <Load result={result} what="the run" reload={reload}>
        {(r) => (
          <RunBody
            run={r}
            onAttempt={(a) =>
              setParams({ attempt: String(a), ...(list ? { back: list } : {}) })
            }
            onChanged={reload}
          />
        )}
      </Load>
      {url ? (
        <ActionBar
          primary={
            <ExternalButton href={url} kind="primary">
              Open the run on GitHub
            </ExternalButton>
          }
        />
      ) : null}
    </Page>
  );
}

/** The layers the queued jobs of a run wait for, once each (CRSP522): the line and the same button as the Needs row. */
function WaitingForLayer({ run, onChanged }: { run: RunItem; onChanged: () => void }) {
  const seen = new Map<string, NonNullable<RunItem['jobs'][number]['wait_layer']>>();
  for (const j of run.jobs)
    if (j.state === 'queued' && j.wait_reason === 'missing_layer' && j.wait_layer)
      seen.set(`${j.wait_layer.repository_id}/${j.wait_layer.need_id}`, j.wait_layer);
  if (seen.size === 0) return null;
  return (
    <Section title="Why it waits">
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
    </Section>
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
  const navigate = useNavigate();
  // CRSP508: a layout may arrange the run its own way, over the same head, facts, graph, timeline and jobs table.
  const Template = useLayout().screens?.run;
  const now = Date.now();
  const open = (j: { id: number }) => void navigate(`/pool/jobs/${j.id}`);
  const view = runRows(run, now, open);
  const { kind, word } = jobStatus(run);
  const state = (
    <Cluster>
      <Status kind={kind} word={word} />
      {run.overall_state === 'follow_up_running' ? (
        <Status kind="running" word={FOLLOW_UP_RUNNING} />
      ) : null}
      {run.attempts.length > 1 ? (
        <Badge>{`${run.attempts.length} attempts`}</Badge>
      ) : null}
    </Cluster>
  );
  const head = (
    <>
      <PageHeader
        title={`${run.workflow} on ${run.branch}`}
        lead={`${run.repository}, run ${formatNumber(run.id)}, attempt ${run.attempt}. This run has ${run.jobs.length} ${run.jobs.length === 1 ? 'job' : 'jobs'}; ${run.jobs.length === 1 ? 'the job has steps' : 'each job has steps'}.`}
      />
      {state}
    </>
  );
  const details = (
    <>
      <WaitingForLayer run={run} onChanged={onChanged} />
      <Section title="Run">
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
                value: (
                  <TextLink to={repoPath(run.repository)}>{run.repository}</TextLink>
                ),
              },
              { name: 'Branch', value: run.branch },
              { name: 'Task', value: taskOf(run) },
              ...(run.worktree !== run.branch
                ? [{ name: 'Worktree', value: run.worktree ?? 'not reported' }]
                : []),
              { name: 'Commit and event', value: sourceWords(run) },
              {
                name: 'Pull request',
                value: run.pull_request ? `#${run.pull_request}` : 'none',
              },
              {
                name: 'Started',
                value: formatDateTime(run.started_at ?? run.created_at),
              },
              { name: 'Result', value: <Status kind={kind} word={word} /> },
              { name: 'Jobs', value: jobsSummary(jobsCounts(run)) },
              ...(run.attempts.length > 1
                ? [
                    {
                      name: 'Attempts',
                      value: `${run.attempts.length}: this is attempt ${run.attempt}; the tabs above show the others`,
                    },
                  ]
                : []),
              ...(run.started_next.length > 0
                ? [
                    {
                      name: 'Started next',
                      value: (
                        <Stack>
                          {run.started_next.map((f) => (
                            <Text key={f.run_id}>
                              <TextLink to={`/pool/runs/${f.run_id}`}>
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
        </Stack>
      </Section>
      <Section
        title="Job graph"
        hint="An arrow means the job on its right needs the job on its left. The thick path is the longest chain. The table under Jobs says the same in words."
      >
        <Stack>
          <Text tone="muted">{graphSource(run)}</Text>
          <JobGraph
            label={`Jobs of run ${run.id}`}
            nodes={graphNodes(run, now, open)}
            edges={edgesOf(run)}
            emptyText="This run has no jobs."
            altTable={RUN_JOBS_ID}
          />
        </Stack>
      </Section>
      <SavingsPane runId={run.id} />
      <Section
        title="Timeline"
        hint="Each job waits in the queue (light part), then runs. A bracket is the forecast of the end. The table under Jobs says the same in words."
      >
        <Waterfall
          label={`Jobs of run ${run.id}`}
          rows={view.rows}
          totalSec={view.totalSec}
          {...(view.nowSec !== undefined ? { nowSec: view.nowSec } : {})}
          emptyText="This run has no jobs."
          altTable={RUN_JOBS_ID}
        />
      </Section>
      {run.jobs.length > 0 ? (
        <Section
          title="Jobs"
          hint="Every job of the run once, with the critical path marked."
        >
          <RunJobsTable run={run} now={now} onOpen={open} />
        </Section>
      ) : null}
    </>
  );
  const page = (
    <Stack>
      {head}
      {details}
    </Stack>
  );
  if (!Template) return page;
  return (
    <Template
      title={`${run.workflow} on ${run.branch}`}
      lead={`${run.repository}, run ${formatNumber(run.id)}`}
      data={runScreenData(run, now)}
      slots={{ head, state, details }}
    >
      {page}
    </Template>
  );
}

/** The counts of a run's jobs by result, for the one line "3 jobs: 1 passed, 1 failed, 1 skipped". */
function jobsCounts(run: RunItem) {
  const done = run.jobs.filter((j) => j.state === 'done');
  const by = (r: string) => done.filter((j) => j.result === r).length;
  return {
    jobsTotal: run.jobs.length,
    jobsDone: done.length,
    jobsPassed: by('success'),
    jobsFailed: done.filter((j) =>
      ['failure', 'timed_out', 'lost'].includes(j.result ?? ''),
    ).length,
    jobsCancelled: by('cancelled'),
    jobsSkipped: by('skipped'),
  };
}
