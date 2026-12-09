// CRSP734 (prototype `setup6.RepoSetupScreen`): Setup > Repositories > one repository. The head is the prototype's: the
// title with its state, what is wrong (the problem and what the repository needs, with the rescan of CRSP709), the
// facts, and the repository's runs. Everything else the console keeps for a repository (policy, the GitHub-hosted
// fallback, extra packages, image profile, CI checks, guardrails, job slots, rollout, runs-on pull request, job sizes,
// webhook and trial words) is in the one More section at the end.
import { MoreSection, Pane, Text, TextLink } from '@snap/ui';
import { ElementProblems, onRepository } from '../../../doctor/ElementProblems';
import { RepositoryDetail } from '../../../repositories/Repositories';
import { repoRunsPath } from '../../common/links';
import { WORDS } from '../../common/words';

export function RepositoryPage() {
  return (
    <RepositoryDetail
      compose={({ head, rest, r }) => (
        <>
          {head}
          <ElementProblems match={onRepository(r.full_name)} repo={r.full_name} />
          <Pane title="Its runs">
            <Text>
              <TextLink to={repoRunsPath(r.full_name)}>Runs now</TextLink> and{' '}
              <TextLink to={repoRunsPath(r.full_name, true)}>finished runs</TextLink> of{' '}
              {r.name}.
            </Text>
          </Pane>
          <MoreSection title={WORDS.more}>{rest}</MoreSection>
        </>
      )}
    />
  );
}
