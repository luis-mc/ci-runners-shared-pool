// LOOK233 (prototype `setup6.RepoSetupScreen`, Overview tab): where the jobs of the repository go, what crsp checks live,
// the rollout, the repair line, the last jobs and the facts row. The panes read the console's own data (the needs of the
// repository, its jobs and machines); the shared parts draw them. The words are in `repoPageWords.ts`.
import {
  CardGrid,
  FactGrid,
  JobList,
  LinkButton,
  Message,
  Pane,
  StatusRow,
  StatusRows,
  Text,
  TextLink,
  formatDuration,
  formatTime,
  type JobRowData,
  type StatusKind,
} from '@crsp/ui';
import { useEffect } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { TIMING } from '../../../../timing';
import { useVersion } from '../../../../live/LiveProvider';
import { repoRunsPath, runPath } from '../../common/paths';
import { waitWords } from '../../../jobs/words';
import { needNotMet, repairPath, repoPath } from '../../../repositories/needs';
import { variableStatus } from '../../../repositories/Repositories';
import { learnedBy } from '../../../repositories/webhookHealth';
import { openFix } from '../../../repositories/check';
import { REPO_PAGE as W } from './repoPageWords';

type Repository = Schemas['Repository'];
type Need = Schemas['RepositoryNeed'];
type Job = Schemas['Job'];

/** The needs of the repository, read again as the Needs pane reads them (the server rescans on its own). */
export function useRepositoryNeeds(repositoryId: number) {
  const client = useClient();
  const v = useVersion('plans');
  const load = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/needs', {
          params: { path: { repositoryId }, query: {} },
          signal,
        }),
      ),
    [repositoryId, v],
  );
  const { reload } = load;
  useEffect(() => {
    const t = setInterval(reload, TIMING.needsReadMs);
    return () => clearInterval(t);
  }, [reload]);
  return load.result.state === 'loading' || load.result.data === undefined
    ? undefined
    : load.result.data;
}

/** The jobs of the repository, the latest first, and how many there are. */
export function useRepositoryJobs(repositoryId: number) {
  const client = useClient();
  const v = useVersion('jobs');
  const { result } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/jobs', {
          params: { query: { repository_id: repositoryId, limit: 25 } },
        }),
      ),
    [repositoryId, v],
  );
  if (result.state === 'loading' || result.data === undefined) return undefined;
  const at = (j: Job) =>
    j.completed_at ?? j.started_at ?? j.queued_at ?? j.created_at ?? '';
  return {
    total: result.data.total ?? result.data.items.length,
    items: [...result.data.items].sort((a, b) => at(b).localeCompare(at(a))),
  };
}

/** `runs-on: [self-hosted, linux]`, the line a workflow carries. */
export const runsOnLine = (labels: readonly string[]): string =>
  `runs-on: [self-hosted${labels.length ? `, ${labels.join(', ')}` : ''}]`;

const workflowName = (file: string): string => file.replace('.github/workflows/', '');

/** The jobs of one need as `ci.yml (build, test, 2 more)`, per workflow file. */
function jobsLine(n: Need): string {
  const by = new Map<string, string[]>();
  for (const j of n.jobs) by.set(j.workflow, [...(by.get(j.workflow) ?? []), j.job]);
  return [...by]
    .map(([file, jobs]) => {
      const shown = jobs.slice(0, 3).join(', ');
      return `${workflowName(file)} (${shown}${jobs.length > 3 ? `, ${W.moreJobs(jobs.length - 3)}` : ''})`;
    })
    .join('; ');
}

/** A need that no online runner serves: its jobs wait. */
export const stuckNeed = (n: Need): boolean =>
  !n.hosted && n.status !== 'getting_ready' && n.served_by.length === 0;

/** "Where its jobs go": one line per runs-on line the workflows carry, with who serves it. */
export function WhereJobsGo({
  needs,
}: {
  needs: Schemas['RepositoryNeeds'] | undefined;
}) {
  const items = needs?.items ?? [];
  return (
    <Pane title={W.whereTitle} count={items.length}>
      {items.length === 0 ? (
        <Text tone="muted">{W.whereNone}</Text>
      ) : (
        <StatusRows label={W.whereTitle}>
          {items.map((n) => {
            const stuck = stuckNeed(n);
            return (
              <StatusRow
                key={n.id}
                kind={n.hosted ? 'info' : stuck ? 'failed' : 'ok'}
                word={n.hosted ? W.hostedWord : stuck ? W.noRunner : W.served}
                title={runsOnLine(n.labels)}
                detail={`in ${jobsLine(n)}. ${
                  n.hosted
                    ? W.hostedLine
                    : stuck
                      ? W.noMachine
                      : W.runsOn(n.served_by.join(' or '))
                }`}
              />
            );
          })}
        </StatusRows>
      )}
    </Pane>
  );
}

interface CheckData {
  kind: StatusKind;
  word: string;
  title: string;
  detail: string;
}

/** The checks crsp makes live on one repository, from what the console reads about it. */
export function checksOf(
  r: Repository,
  needs: Schemas['RepositoryNeeds'] | undefined,
): CheckData[] {
  const out: CheckData[] = [];
  const unmet = needs ? needs.items.some(openFix) : needNotMet(r);
  out.push({
    kind: unmet ? 'failed' : 'ok',
    word: unmet ? W.problem : W.ok,
    title: W.checkJobs,
    detail: unmet ? (r.needs_why?.problem ?? W.jobsWait) : W.checkJobsOk,
  });
  const vs = variableStatus(r, needs);
  // One meaning per word (CRSP514): never "ok" for the variables while a need waits for a fix.
  const bad = vs.kind === 'failed';
  const good = vs.kind === 'ok';
  out.push({
    kind: bad ? 'failed' : good ? 'ok' : 'info',
    word: bad ? W.problem : good ? W.ok : vs.word,
    title: W.checkVariables,
    detail: bad
      ? `${vs.word[0]?.toUpperCase()}${vs.word.slice(1)}.`
      : good
        ? W.checkVariablesOk
        : W.checkVariablesWait,
  });
  out.push({ kind: 'ok', word: W.ok, title: W.checkAppTitle, detail: W.checkApp });
  out.push({
    kind: r.policy.allow_fork_pull_requests ? 'info' : 'ok',
    word: W.ok,
    title: W.checkForksTitle,
    detail: r.policy.allow_fork_pull_requests ? W.checkForksOn : W.checkForks,
  });
  const polling = learnedBy(r) === 'polling' || r.webhook?.last_result === 'missed';
  out.push({
    kind: polling ? 'waiting' : 'ok',
    word: polling ? W.polling : W.ok,
    title: W.checkWebhookTitle,
    detail: polling ? W.checkPolling : W.checkWebhook,
  });
  if (r.ephemeral_capacity !== undefined)
    out.push({
      kind: r.ephemeral_capacity ? 'ok' : 'failed',
      word: r.ephemeral_capacity ? W.ok : W.problem,
      title: W.checkCapacityTitle,
      detail: r.ephemeral_capacity ? W.checkCapacity : W.checkNoCapacity,
    });
  return out;
}

/** "Checked live by crsp": each check as ok, problem or polling with its sentence. */
export function CheckedLive({
  r,
  needs,
}: {
  r: Repository;
  needs: Schemas['RepositoryNeeds'] | undefined;
}) {
  const checks = checksOf(r, needs);
  const bad = checks.filter((c) => c.kind === 'failed').length;
  return (
    <Pane
      title={W.checksTitle}
      count={checks.length}
      fold={{
        summary: bad ? W.checksLook(bad, checks.length) : W.checksAllPass(checks.length),
        open: bad > 0,
      }}
    >
      <StatusRows label={W.checksTitle}>
        {checks.map((c) => (
          <StatusRow
            key={c.title}
            kind={c.kind}
            word={c.word}
            title={c.title}
            detail={c.detail}
          />
        ))}
      </StatusRows>
      <Text tone="muted">
        {needs?.scanned_at ? W.checkedAt(formatTime(needs.scanned_at)) : W.notChecked}
      </Text>
    </Pane>
  );
}

/** "Rollout": what is done and what is next before the first job runs on the pool. */
export function RolloutSteps({
  needs,
  jobs,
}: {
  needs: Schemas['RepositoryNeeds'] | undefined;
  jobs: number;
}) {
  const items = needs?.items ?? [];
  const steps = [
    { done: true, text: W.rolloutApp },
    { done: items.length > 0, text: W.rolloutWorkflow },
    {
      done: items.length > 0 && items.every((n) => n.hosted || !stuckNeed(n)),
      text: W.rolloutRunners,
    },
    { done: jobs > 0, text: W.rolloutJob },
  ];
  return (
    <Pane title={W.rolloutTitle}>
      <StatusRows label={W.rolloutTitle}>
        {steps.map((x) => (
          <StatusRow
            key={x.text}
            kind={x.done ? 'ok' : 'off'}
            word={x.done ? W.rolloutDone : W.rolloutNext}
            title={x.text}
          />
        ))}
      </StatusRows>
    </Pane>
  );
}

/** One line: what Repair does, and its button (the repair wizard of the console). */
export function RepairLine({ r }: { r: Repository }) {
  return (
    <Message
      tone="note"
      action={
        <LinkButton
          kind="default"
          to={repairPath(r.id, r.full_name, repoPath(r.full_name))}
        >
          {W.repair}
        </LinkButton>
      }
    >
      {W.repairLead}
    </Message>
  );
}

const STATE: Record<Job['state'], JobRowData['state']> = {
  queued: 'waiting',
  running: 'running',
  done: 'passed',
};

function jobRowOf(j: Job): JobRowData {
  const done = j.state === 'done';
  const state: JobRowData['state'] = !done
    ? STATE[j.state]
    : j.result === 'cancelled'
      ? 'cancelled'
      : j.result === 'skipped'
        ? 'skipped'
        : j.result === 'success' || j.result === undefined
          ? 'passed'
          : 'failed';
  return {
    state,
    name: j.job_name,
    to: runPath(j.run_id, j.id),
    inRun: `#${j.run_id}`,
    line:
      j.state === 'queued'
        ? waitWords(j)
        : state === 'failed'
          ? (j.failure_summary ?? j.workflow ?? '')
          : (j.step_current?.name ?? j.workflow ?? ''),
    where: j.runner_name,
    time:
      j.run_seconds !== undefined
        ? `${done ? 'took' : 'running'} ${formatDuration(j.run_seconds)}`
        : undefined,
  };
}

/** "Its last jobs": the latest three. */
export function LastJobs({
  r,
  jobs,
}: {
  r: Repository;
  jobs: { total: number; items: readonly Job[] } | undefined;
}) {
  const shown = (jobs?.items ?? []).slice(0, 3);
  return (
    <Pane title={W.lastJobs} count={jobs?.total ?? 0}>
      {shown.length ? (
        <JobList jobs={shown.map(jobRowOf)} />
      ) : (
        <Text tone="muted">{W.noJobs}</Text>
      )}
      <Text>
        <TextLink to={repoRunsPath(r.full_name)}>{W.runsNow}</TextLink> {W.and}{' '}
        <TextLink to={repoRunsPath(r.full_name, true)}>{W.finishedRuns}</TextLink> {W.of}{' '}
        {r.name}.
      </Text>
    </Pane>
  );
}

/** The Repository and Machines used row at the end of the page. */
export function RepositoryFacts({
  r,
  jobs,
}: {
  r: Repository;
  jobs: { items: readonly Job[] } | undefined;
}) {
  const client = useClient();
  const { result } = useLoad(() => unwrap(client.GET('/api/v1/machines')), [client]);
  const names = new Map(
    (result.state === 'ready' ? result.data.items : []).map((m) => [m.id, m.name]),
  );
  const used = [
    ...new Set((jobs?.items ?? []).flatMap((j) => (j.machine_id ? [j.machine_id] : []))),
  ].map((id) => names.get(id) ?? id);
  return (
    <FactGrid
      dense
      items={[
        { name: W.factRepository, value: r.full_name },
        { name: W.factMachines, value: used.length ? used.join(', ') : W.noMachines },
      ]}
    />
  );
}

/** The Overview tab: two columns of panes, as the prototype draws them. */
export function OverviewPanes({
  r,
  needs,
  jobs,
}: {
  r: Repository;
  needs: Schemas['RepositoryNeeds'] | undefined;
  jobs: { total: number; items: readonly Job[] } | undefined;
}) {
  return (
    <CardGrid columns={2}>
      <CardGrid columns={1}>
        <WhereJobsGo needs={needs} />
        <RolloutSteps needs={needs} jobs={jobs?.total ?? 0} />
      </CardGrid>
      <CardGrid columns={1}>
        <CheckedLive r={r} needs={needs} />
        {r.pool_on ? <RepairLine r={r} /> : null}
        <LastJobs r={r} jobs={jobs} />
      </CardGrid>
    </CardGrid>
  );
}
