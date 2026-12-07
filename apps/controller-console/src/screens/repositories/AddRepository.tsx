// Add a repository (LOOK189, prototype setup6.tsx AddRepoScreen). Pick the repository, choose who changes its
// runs-on line, press Add repository. Turning the pool on stays the shared wizard (Q-S1); the page then shows the
// runs-on pull request as a progress list with a link to review it on GitHub (Q-S3: crsp never merges), or the line
// the person copies. The route element is exported here; the release's switch task wires the address.
import {
  ActionBar,
  Breadcrumbs,
  Button,
  ChoiceField,
  CodeBlock,
  ExternalButton,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  ProgressList,
  Stack,
  Text,
  TextLink,
} from '@crsp/ui';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { InstallAppButton } from './InstallApp';
import { RepositoryWizard } from './RepositoryWizard';
import { allRepositories, type Repository } from './plans';

type Result = Schemas['RunsOnPullRequestResult'];
type Preview = Schemas['RunsOnPullRequestPreview'];
export type How = 'pr' | 'self';

export const REPOSITORIES_PATH = '/setup/repositories';

/** The two ways to change runs-on (content.md, Add a repository words). */
export const HOW_CHOICES = [
  {
    value: 'pr',
    label: 'Change runs-on for me with a pull request',
    description:
      'crsp opens one pull request that changes the runs-on lines. You review and merge it on GitHub.',
  },
  {
    value: 'self',
    label: "I'll change it myself",
    description: 'crsp shows the exact line to copy and the line to change.',
  },
] as const;

/** Why a repository cannot be picked, or undefined. */
export function whyNotPicked(r: Repository): string | undefined {
  if (r.pool_on) return 'Already on the pool.';
  if (r.archived) return 'Archived on GitHub: it cannot run jobs.';
  return undefined;
}

/** The steps of the pull request, in order, as the prototype says them. */
export const PR_STEPS = [
  'Reading its workflow files',
  'Creating the branch crsp/use-the-pool',
  'Changing the runs-on lines',
  'Opening the pull request',
] as const;

/** How many steps are done, from the phases the controller reports (branch, commit, open). */
export function prAt(result: Result | undefined): number {
  if (!result) return 0;
  if (result.state === 'opened' || result.state === 'existing') return PR_STEPS.length;
  const done = new Set(result.pr?.phases.filter((p) => p.done).map((p) => p.id));
  if (done.has('open')) return PR_STEPS.length;
  if (done.has('commit')) return 3;
  if (done.has('branch')) return 2;
  return 1;
}

/** The pull request of a repository: its steps, its number and the link to review it on GitHub. */
export function PrProgress({
  repositoryId,
  fullName,
}: {
  repositoryId: number;
  fullName: string;
}) {
  const client = useClient();
  const session = useSession();
  const why = session.whyNot('admin');
  const [result, setResult] = useState<Result | undefined>(undefined);
  const open = useCommand(async () => {
    const r = await unwrap(
      client.POST('/api/v1/runs-on-pr', { body: { repository_id: repositoryId } }),
    );
    setResult(r.items[0]);
  });
  const at = prAt(result);
  const url = result?.url ?? result?.pr?.url;
  const number = result?.number ?? result?.pr?.number;
  const opened = at >= PR_STEPS.length;
  return (
    <Stack>
      <ProgressList steps={PR_STEPS} at={result ? at : 0} label="Pull request steps" />
      {result === undefined ? (
        <Button
          onPress={() => void open.run()}
          busy={open.busy}
          busyLabel="Opening"
          disabled={why !== undefined}
          reason={why}
        >
          Open the pull request
        </Button>
      ) : null}
      {open.error ? (
        <Message tone="problem">Could not open the pull request. {open.error}</Message>
      ) : null}
      {result?.state === 'needs_mode' || result?.state === 'not_owned' ? (
        <Message tone="needs-you">{result.message ?? ''}</Message>
      ) : null}
      {result?.state === 'error' ? (
        <Message tone="problem">
          Could not open the pull request on {fullName}. {result.message ?? ''}
        </Message>
      ) : null}
      {result?.state === 'nothing_to_change' ? (
        <Message tone="done">Nothing to change in {fullName}.</Message>
      ) : null}
      {opened ? (
        <Message
          tone="note"
          action={
            url ? (
              <ExternalButton href={url}>Review it on GitHub</ExternalButton>
            ) : undefined
          }
        >
          {number ? `Pull request #${number}` : 'The pull request'} is open on {fullName}.
          Review it on GitHub; crsp never merges it.
        </Message>
      ) : null}
    </Stack>
  );
}

/** The self mode: the exact change to make, read from the same preview the pull request uses. */
export function SelfEdit({
  repositoryId,
  fullName,
}: {
  repositoryId: number;
  fullName: string;
}) {
  const client = useClient();
  const { result } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/runs-on-pr', {
          params: { query: { repository_id: repositoryId } },
        }),
      ),
    [repositoryId],
  );
  const p: Preview | undefined =
    result.state === 'ready' ? result.data.items[0] : undefined;
  return (
    <Stack>
      <Text>In your workflow, change the job's runs-on to the pool's label:</Text>
      {p?.state === 'change' ? (
        <CodeBlock text={p.diff} label="The runs-on change" />
      ) : (
        <Text tone="muted">
          {p?.state === 'nothing_to_change'
            ? `Nothing to change in ${fullName}.`
            : 'Reading its workflow files.'}
        </Text>
      )}
      <Text>crsp sees the change on the next push.</Text>
    </Stack>
  );
}

export function AddRepositoryPage() {
  const client = useClient();
  const [params, setParams] = useSearchParams();
  const { result, reload } = useLoad(() => allRepositories(client), []);
  const [how, setHow] = useState<How>('pr');
  const [choice, setChoice] = useState<string | undefined>(undefined);
  const [done, setDone] = useState(false);
  const rows = result.state === 'ready' ? result.data.items : [];
  const free = rows.filter((r) => !whyNotPicked(r));
  const pickedId = params.get('repo');
  const repo =
    rows.find((r) => String(r.id) === (choice ?? pickedId ?? String(free[0]?.id))) ??
    free[0];
  const wizard = pickedId !== null && !done;

  return (
    <Page>
      <Breadcrumbs
        trail={[
          { to: REPOSITORIES_PATH, label: 'Repositories' },
          { label: 'Add a repository' },
        ]}
        back="Back to {name}"
      />
      <PageHeader
        title="Add a repository"
        lead="Pick the repository, then choose who changes its runs-on line. crsp checks the rest for you."
      />
      {done && repo ? (
        <Pane title={`${repo.name} is on the pool`}>
          <Stack>
            {how === 'pr' ? (
              <PrProgress repositoryId={repo.id} fullName={repo.full_name} />
            ) : (
              <SelfEdit repositoryId={repo.id} fullName={repo.full_name} />
            )}
            <Text>
              You can change this later on the repository's page.{' '}
              <TextLink to={`${REPOSITORIES_PATH}/${repo.owner}/${repo.name}`}>
                Open {repo.name}
              </TextLink>
              .
            </Text>
          </Stack>
        </Pane>
      ) : wizard ? (
        <RepositoryWizard dir="on" pick={false} onDone={() => setDone(true)} />
      ) : (
        <>
          <Pane title="1. Repository">
            <Stack>
              {result.state === 'loading' ? (
                <Text tone="muted">Reading your repositories from GitHub.</Text>
              ) : null}
              {result.state === 'failed' ? (
                <Message tone="problem">Could not read the repositories.</Message>
              ) : null}
              {rows.length > 0 ? (
                <ChoiceField
                  label="Repository"
                  value={repo ? String(repo.id) : ''}
                  onChange={setChoice}
                  choices={rows.map((r) => ({
                    value: String(r.id),
                    label: r.full_name,
                    disabledReason: whyNotPicked(r),
                  }))}
                />
              ) : null}
              <Text>
                The crsp App sees {rows.length}{' '}
                {rows.length === 1 ? 'repository' : 'repositories'}. Missing one?
              </Text>
              <InstallAppButton label="Install the App on more" onReturn={reload} />
            </Stack>
          </Pane>
          <Pane title="2. runs-on">
            <ChoiceField
              label="Who changes runs-on in its workflows"
              value={how}
              onChange={(v) => setHow(v === 'self' ? 'self' : 'pr')}
              choices={HOW_CHOICES}
            />
          </Pane>
          <ActionBar
            label="Add repository"
            status={
              repo
                ? `${repo.name}: ${how === 'pr' ? 'crsp opens a pull request' : 'you change the line'}`
                : 'Pick a repository'
            }
            secondary={<LinkButton to={REPOSITORIES_PATH}>Cancel</LinkButton>}
            primary={
              <Button
                kind="primary"
                disabled={!repo}
                reason={repo ? undefined : 'Pick a repository first'}
                onPress={() => {
                  if (repo) setParams({ repo: String(repo.id) });
                }}
              >
                Add repository
              </Button>
            }
          />
        </>
      )}
    </Page>
  );
}
