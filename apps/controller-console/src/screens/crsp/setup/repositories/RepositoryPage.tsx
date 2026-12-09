// CRSP734 (prototype `setup6.RepoSetupScreen`), tabs by CRSP772: Setup > Repositories > one repository. The head is the
// prototype's: the title with its state, what is wrong (the problem and what the repository needs, with the rescan of
// CRSP709) and the facts. The rest is in the prototype's five tabs, at `?tab=` (none for Overview):
//   Overview  its runs, the rollout, the webhook notice
//   runs-on   who changes the runs-on line (the pull request), the job sizes
//   Rules     policy, runner type, the GitHub-hosted fallback, guardrails and the one Save
//   Runners   its extra packages and the image its runners use
//   Advice    the CI checks of its workflow files and the job slots advice
import { Pane, Text, TextLink } from '@crsp/ui';
import type { ReactNode } from 'react';
import type { Schemas } from '../../../../api/api';
import {
  RepositoryDetail,
  type RepositoryRestParts,
} from '../../../repositories/Repositories';
import { repoRunsPath } from '../../common/links';
import { QueryTabs, useQueryTab, type QueryTab } from '../../common/queryTab';

export const REPO_TABS = ['overview', 'runs-on', 'rules', 'runners', 'advice'] as const;
export type RepoTab = (typeof REPO_TABS)[number];

/** The tab that holds the part an old address ends in (the Doctor and the needs link to these). */
const HASH_TAB: Readonly<Record<string, RepoTab>> = {
  needs: 'overview',
  'hosted-fallback': 'rules',
  'runs-on-pr': 'runs-on',
};

function RepositoryTabs({
  r,
  head,
  parts,
}: {
  r: Schemas['Repository'];
  head: ReactNode;
  parts: RepositoryRestParts;
}) {
  const tabs: QueryTab<RepoTab>[] = [
    { id: 'overview', label: 'Overview', tone: r.problem ? 'problem' : undefined },
    { id: 'runs-on', label: 'runs-on' },
    { id: 'rules', label: 'Rules' },
    { id: 'runners', label: 'Runners' },
    { id: 'advice', label: 'Advice' },
  ];
  const [tab, setTab] = useQueryTab(tabs, HASH_TAB);
  return (
    <>
      {head}
      <QueryTabs
        label={`${r.name} sections`}
        tabs={tabs}
        current={tab}
        onChange={setTab}
      />
      {tab === 'overview' ? (
        <>
          <Pane title="Its runs">
            <Text>
              <TextLink to={repoRunsPath(r.full_name)}>Runs now</TextLink> and{' '}
              <TextLink to={repoRunsPath(r.full_name, true)}>finished runs</TextLink> of{' '}
              {r.name}.
            </Text>
          </Pane>
          {parts.rollout}
          {parts.notice}
        </>
      ) : null}
      {tab === 'runs-on' ? (
        <>
          {parts.runsOnPr}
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
          {parts.guardrails}
        </>
      ) : null}
      {tab === 'runners' ? (
        <>
          {parts.form(parts.packages)}
          {parts.imageProfile}
        </>
      ) : null}
      {tab === 'advice' ? (
        <>
          {parts.ciChecks}
          {parts.jobSlots}
        </>
      ) : null}
      {/* UX-4, UX-71: the one bar and its one primary stand under every tab, as the page had them before the tabs. */}
      {parts.bar}
      {parts.dialogs}
    </>
  );
}

export function RepositoryPage() {
  return (
    <RepositoryDetail
      compose={({ head, r, parts }) => <RepositoryTabs r={r} head={head} parts={parts} />}
    />
  );
}
