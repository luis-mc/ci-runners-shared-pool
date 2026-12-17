// CRSP734 (prototype `setup6.RepoSetupScreen`), LOOK336: Setup > Repositories > one repository is ONE page, everything
// open, no tabs. The head is the prototype's: the short name with one line of state, what needs the person (the problem
// table and the repository's own problem). Then, in this order: where its jobs go with the checks, rollout and its runs;
// what it needs; the runs-on pull request and the job sizes; the one form (policy, the GitHub-hosted fallback, extra
// packages) with its one Save bar; the image; the guardrails; how its jobs are routed; Stop using the pool; the CI
// checks and job slots advice; the facts. Old `?tab=` addresses are ignored; the parts keep their `#anchors`
// (`#needs`, `#runs-on-pr`, `#hosted-fallback`). D599: no live data on this page.
import { Message, PageHeader, Pane, Text } from '@crsp/ui';
import type { Schemas } from '../../../../api/api';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { onRepository, ElementProblems } from '../../../doctor/ElementProblems';
import {
  RepositoryDetail,
  type RepositoryHeadParts,
  type RepositoryRestParts,
} from '../../../repositories/Repositories';
import { poolOffWhy } from '../../../repositories/Repositories';
import { needNotMet } from '../../../repositories/needs';
import { OverviewPanes, RepositoryFacts, useRepositoryNeeds } from './RepositoryOverview';
import { RepositoryRouting } from './RepositoryRouting';
import { REPO_PAGE as W } from './repoPageWords';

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

function RepositorySections({
  r,
  heads,
  parts,
}: {
  r: Schemas['Repository'];
  heads: RepositoryHeadParts;
  parts: RepositoryRestParts;
}) {
  const needs = useRepositoryNeeds(r.id);
  const found = useRepositoryProblems(r.full_name);
  const problems = found + (r.problem ? 1 : 0);
  const unmet = needs ? needs.items.some((n) => n.status === 'needs_fix') : needNotMet(r);
  const state = r.pool_on ? W.uses : W.notUsing;
  const why =
    problems > 0
      ? problems === 1
        ? W.oneProblem
        : W.problems(problems)
      : unmet || needNotMet(r)
        ? (r.needs_why?.problem ?? W.jobsWait)
        : W.nothingNeeds;
  return (
    <>
      <PageHeader
        title={r.name}
        subtitle={r.full_name.split('/')[0] ?? ''}
        lead={`${state} ${why}`}
      />
      <ElementProblems match={onRepository(r.full_name)} repo={r.full_name} />
      {heads.problem}
      {r.pool_on ? null : (
        <Message tone="problem" action={heads.poolButton}>
          {`${W.offLead(r.name)}${poolOffWhy(r) ? ` ${poolOffWhy(r)}` : ''}`}
        </Message>
      )}
      <OverviewPanes r={r} needs={needs} />
      {heads.needs}
      {parts.notice}
      {parts.runsOnPr}
      {parts.jobSizes}
      {parts.form(
        <>
          {parts.policy}
          {parts.cloud}
          {parts.packages}
        </>,
      )}
      {parts.rollout}
      {parts.imageProfile}
      {parts.guardrails}
      <RepositoryRouting r={r} needs={needs} />
      {r.pool_on ? (
        <Pane title={W.stopTitle} actions={heads.poolButton}>
          <Text>{W.stopLead}</Text>
        </Pane>
      ) : null}
      {parts.ciChecks}
      {parts.jobSlots}
      {parts.bar}
      <RepositoryFacts r={r} />
      {parts.dialogs}
    </>
  );
}

export function RepositoryPage() {
  return (
    <RepositoryDetail
      compose={({ r, parts, heads }) => (
        <RepositorySections r={r} heads={heads} parts={parts} />
      )}
    />
  );
}
