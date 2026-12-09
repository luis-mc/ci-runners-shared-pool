// CRSP734 (prototype `setup6.RepoSetupScreen`), tabs by CRSP772, parity by LOOK233: Setup > Repositories > one repository.
// The head is the prototype's: the short name with one line of state, what needs the person (the Problem table and the
// repository's own problem), the live line. The rest is in the prototype's five tabs, at `?tab=` (none for Overview):
//   Overview  where its jobs go, what crsp checks live, the rollout, repair, its last jobs, the webhook notice
//   runs-on   who changes the runs-on line (the pull request), the job sizes
//   Rules     policy, runner type, the GitHub-hosted fallback, the pool mode, guardrails, how jobs are routed, Stop using
//             the pool, and the one Save
//   Runners   what the repository needs (the needs table with its next steps), its extra packages, its image
//   Advice N  the CI checks of its workflow files and the job slots advice
import { cloneElement, isValidElement } from 'react';
import { Message, PageHeader, Pane, Text, formatTime, useNow } from '@crsp/ui';
import type { Schemas } from '../../../../api/api';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { onRepository, ElementProblems } from '../../../doctor/ElementProblems';
import { useWorkflowChecks, useFindings } from '../../../insights/api';
import {
  RepositoryDetail,
  type RepositoryHeadParts,
  type RepositoryRestParts,
} from '../../../repositories/Repositories';
import { poolOffWhy } from '../../../repositories/Repositories';
import { needNotMet } from '../../../repositories/needs';
import { RunsOnPrPane } from '../../../repositories/RunsOnPr';
import { QueryTabs, useQueryTab, type QueryTab } from '../../common/queryTab';
import {
  OverviewPanes,
  RepositoryFacts,
  stuckNeed,
  useRepositoryJobs,
  useRepositoryNeeds,
} from './RepositoryOverview';
import { RepositoryRouting } from './RepositoryRouting';
import { REPO_PAGE as W } from './repoPageWords';

export const REPO_TABS = ['overview', 'runs-on', 'rules', 'runners', 'advice'] as const;
export type RepoTab = (typeof REPO_TABS)[number];

/** The tab that holds the part an old address ends in (the Doctor and the needs link to these). */
const HASH_TAB: Readonly<Record<string, RepoTab>> = {
  needs: 'runners',
  'hosted-fallback': 'rules',
  'runs-on-pr': 'runs-on',
};

/** How many findings of the Doctor are about this repository. */
function useRepositoryProblems(fullName: string): number {
  const client = useClient();
  const v = useVersion('doctor');
  const { result } = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [v],
  );
  return result.state === 'ready'
    ? result.data.items.filter(onRepository(fullName)).length
    : 0;
}

/** The advice the Advice tab holds: the workflow checks to fix and the job slots advice. */
function useAdviceCount(repositoryId: number): number {
  const checks = useWorkflowChecks(repositoryId).result;
  const slots = useFindings(repositoryId).result;
  const fails =
    checks.state === 'ready'
      ? checks.data.items.filter((c) => c.status === 'fail').length
      : 0;
  const advice =
    slots.state === 'ready'
      ? slots.data.items.filter((f) => f.kind === 'repo.slots').length
      : 0;
  return fails + advice;
}

function RepositoryTabs({
  r,
  heads,
  parts,
}: {
  r: Schemas['Repository'];
  heads: RepositoryHeadParts;
  parts: RepositoryRestParts;
}) {
  const needs = useRepositoryNeeds(r.id);
  const jobs = useRepositoryJobs(r.id);
  const found = useRepositoryProblems(r.full_name);
  const advice = useAdviceCount(r.id);
  const now = useNow();
  const problems = found + (r.problem ? 1 : 0);
  const unmet = needs ? needs.items.some((n) => n.status === 'needs_fix') : needNotMet(r);
  const stuck = needs ? needs.items.some(stuckNeed) : false;
  const tabs: QueryTab<RepoTab>[] = [
    {
      id: 'overview',
      label: 'Overview',
      tone: problems > 0 || unmet ? 'problem' : undefined,
    },
    { id: 'runs-on', label: 'runs-on', tone: stuck ? 'problem' : undefined },
    { id: 'rules', label: 'Rules' },
    { id: 'runners', label: 'Runners' },
    { id: 'advice', label: `Advice ${advice}` },
  ];
  const [tab, setTab] = useQueryTab(tabs, HASH_TAB);
  const state = r.pool_on ? W.uses : W.notUsing;
  const why =
    problems > 0
      ? problems === 1
        ? W.oneProblem
        : W.problems(problems)
      : unmet || needNotMet(r)
        ? (r.needs_why?.problem ?? W.jobsWait)
        : W.nothingNeeds;
  const at = formatTime(now);
  // UX-4: the screen's one primary is Use pool on the Overview of a repository that is off; the other tabs keep their own Save.
  const offPoolButton = isValidElement<{ kind?: string }>(heads.poolButton)
    ? cloneElement(heads.poolButton, { kind: tab === 'overview' ? 'primary' : 'default' })
    : heads.poolButton;
  return (
    <>
      <PageHeader
        title={r.name}
        lead={`${state} ${why}`}
        live={{ at, text: W.live(at) }}
      />
      <ElementProblems match={onRepository(r.full_name)} repo={r.full_name} />
      {heads.problem}
      {r.pool_on ? null : (
        <Message tone="problem" action={offPoolButton}>
          {`${W.offLead(r.name)}${poolOffWhy(r) ? ` ${poolOffWhy(r)}` : ''}`}
        </Message>
      )}
      <QueryTabs
        label={`${r.name} sections`}
        tabs={tabs}
        current={tab}
        onChange={setTab}
      />
      {tab === 'overview' ? (
        <>
          <OverviewPanes r={r} needs={needs} jobs={jobs} />
          {parts.notice}
        </>
      ) : null}
      {tab === 'runs-on' ? (
        <>
          {/* Not `parts.runsOnPr`: that one steps aside while the needs draw their own Switch pane in the Runners tab. */}
          {r.pool_on ? <RunsOnPrPane repositoryId={r.id} /> : null}
          {parts.jobSizes}
        </>
      ) : null}
      {tab === 'rules' ? (
        <>
          {parts.form(
            <>
              {parts.policy}
              {parts.cloud}
            </>,
          )}
          {parts.rollout}
          {parts.guardrails}
          <RepositoryRouting r={r} needs={needs} />
          {r.pool_on ? (
            <Pane title={W.stopTitle} actions={heads.poolButton}>
              <Text>{W.stopLead}</Text>
            </Pane>
          ) : null}
          {parts.bar}
        </>
      ) : null}
      {tab === 'runners' ? (
        <>
          {heads.needs}
          {parts.form(parts.packages)}
          {parts.imageProfile}
          {parts.bar}
        </>
      ) : null}
      {tab === 'advice' ? (
        <>
          {parts.ciChecks}
          {parts.jobSlots}
        </>
      ) : null}
      <RepositoryFacts r={r} jobs={jobs} />
      {parts.dialogs}
    </>
  );
}

export function RepositoryPage() {
  return (
    <RepositoryDetail
      compose={({ r, parts, heads }) => (
        <RepositoryTabs r={r} heads={heads} parts={parts} />
      )}
    />
  );
}
