// Switch to crsp runners (github-integration R5.113, web-console R5.110). One pane on a repository's page and one on
// the Repositories list. It shows the files and the diff of the runs-on change, opens the pull request only when
// the owner presses the button, then links to it. Nothing here merges, and nothing opens a pull request by itself.
import { Button, CodeBlock, ExternalButton, Message, Pane, Stack, Text } from '@crsp/ui';
import { useEffect, useState } from 'react';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { GrantGuide } from '../GrantGuide';

type Preview = Schemas['RunsOnPullRequestPreview'];
type Result = Schemas['RunsOnPullRequestResult'];

/** The permissions the pull request needs; it edits files under .github/workflows (CRSP640). */
const NEEDS = ['workflows_write', 'contents_write', 'pull_requests_write'] as const;
const NEEDS_WORDS =
  'crsp needs permission to change workflow files. Give the GitHub App Workflows, Contents and Pull requests at write, and accept them on the installation.';

/** The words of one preview line (content.md, Runs-on pull request words). */
export function previewLine(p: Preview): string {
  switch (p.state) {
    case 'change':
      return `${p.files.length} ${p.files.length === 1 ? 'file changes' : 'files change'} in ${p.full_name}.`;
    case 'nothing_to_change':
      return `Nothing to change in ${p.full_name}.`;
    case 'not_owned':
      return `${p.full_name} is not yours, so crsp opens no pull request there.`;
    default:
      return `Could not read ${p.full_name}. ${p.message ?? ''}`.trim();
  }
}

/** The words of one result line. */
export function resultLine(r: Result): string {
  switch (r.state) {
    case 'opened':
      return `Pull request opened on ${r.full_name}.`;
    case 'existing':
      return `A pull request is already open on ${r.full_name}.`;
    case 'nothing_to_change':
      return `Nothing to change in ${r.full_name}.`;
    case 'not_owned':
      return `${r.full_name} is not yours, so crsp opens no pull request there.`;
    default:
      return `Could not open the pull request on ${r.full_name}. ${r.message ?? ''}`.trim();
  }
}

export function RunsOnPrPane({
  repositoryId,
  id,
  needed = false,
}: {
  repositoryId?: number;
  /** The pane's id; on a repository's page it is runs-on-pr. */
  id?: string | undefined;
  /** The Needs part draws it: a need of this repository asks for the switch, so the pane says why (CRSP512 G). */
  needed?: boolean | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const all = repositoryId === undefined;
  const [previews, setPreviews] = useState<Preview[] | undefined>(undefined);
  const [results, setResults] = useState<Result[] | undefined>(undefined);

  const preview = useCommand(async () => {
    setResults(undefined);
    const r = await unwrap(
      client.GET('/api/v1/runs-on-pr', {
        params: { query: all ? {} : { repository_id: repositoryId } },
      }),
    );
    setPreviews(r.items);
  });
  // The grant is read before the press, so a missing permission is said first (UX-38).
  const [refused, setRefused] = useState(false);
  const open = useCommand(async () => {
    setRefused(false);
    try {
      const r = await unwrap(
        client.POST('/api/v1/runs-on-pr', {
          body: all ? { all: true } : { repository_id: repositoryId },
        }),
      );
      setPreviews(undefined);
      setResults(r.items);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'needs_permission') {
        setRefused(true);
        return;
      }
      throw e;
    }
  });

  // A repository's page asks first, and offers the switch only when a runs-on line does not reach crsp (LOOK117).
  // A read that fails leaves the offer in place.
  const probes = !all && !needed;
  const [probe, setProbe] = useState<'reading' | 'offer' | 'none'>(
    probes ? 'reading' : 'offer',
  );
  useEffect(() => {
    if (!probes) return;
    let live = true;
    unwrap(
      client.GET('/api/v1/runs-on-pr', {
        params: { query: { repository_id: repositoryId } },
      }),
    )
      .then((r) => {
        const p = r.items[0];
        if (live)
          setProbe(
            p?.state === 'nothing_to_change' && p.skipped.length === 0 ? 'none' : 'offer',
          );
      })
      .catch(() => {
        if (live) setProbe('offer');
      });
    return () => {
      live = false;
    };
  }, [client, probes, repositoryId]);

  const why = session.whyNot('admin');
  const changing = (previews ?? []).filter((p) => p.state === 'change');
  const grant = useLoad(
    () =>
      changing.length > 0 && why === undefined
        ? unwrap(
            client.GET('/api/v1/github/grant', {
              params: {
                query: {
                  permissions: NEEDS.join(','),
                  ...(repositoryId ? { repository_id: repositoryId } : {}),
                },
              },
            }),
          )
        : Promise.resolve(undefined),
    [changing.length, why, repositoryId],
  );
  const grantRead = grant.result.state === 'ready' ? grant.result.data : undefined;
  const lacking = refused || (grantRead !== undefined && !grantRead.ready);
  const busy = preview.busy || open.busy;
  const action = all ? 'Switch all to crsp runners' : 'Switch to crsp runners';

  if (probe === 'reading') return null;
  if (probe === 'none' && results === undefined)
    return <Text>All jobs run on crsp.</Text>;

  return (
    <Pane title="Switch to crsp runners" {...(all ? {} : { id: id ?? 'runs-on-pr' })}>
      <Stack>
        {needed ? (
          <Message tone="needs-you">
            The workflows of this repository name runner labels in runs-on, so the pool
            cannot send their jobs to your runners. Switch to crsp runners to change those
            lines.
          </Message>
        ) : null}
        <Text>
          {all
            ? 'crsp opens one pull request on each repository with the pool on. It changes each routed runs-on line to its own runner label. You review and merge it; crsp never merges.'
            : 'crsp opens one pull request on this repository. It changes each routed runs-on line to its own runner label. You review and merge it; crsp never merges.'}
        </Text>
        {previews === undefined && results === undefined ? (
          <Button
            onPress={() => void preview.run()}
            busy={preview.busy}
            busyLabel="Reading the workflows"
            disabled={why !== undefined}
            reason={why}
          >
            {action}
          </Button>
        ) : null}
        {preview.error ? (
          <Message tone="problem">Could not read the change. {preview.error}</Message>
        ) : null}
        {previews !== undefined ? (
          <Stack>
            {previews.length === 0 ? (
              <Message tone="note">No repository has the pool on.</Message>
            ) : null}
            {previews.map((p) => (
              <Stack key={p.repository_id}>
                <Text>{previewLine(p)}</Text>
                {p.state === 'change' ? (
                  <CodeBlock text={p.diff} label={`Change in ${p.full_name}`} />
                ) : null}
                {p.skipped.length > 0 ? (
                  <Message tone="note">
                    Not changed (runs-on is not on one line): {p.skipped.join(', ')}
                  </Message>
                ) : null}
              </Stack>
            ))}
            {changing.length > 0 ? (
              <Button
                onPress={() => void open.run()}
                busy={open.busy}
                busyLabel="Opening"
                disabled={busy || lacking}
                {...(lacking
                  ? { reason: 'crsp needs permission to change workflow files' }
                  : {})}
              >
                {changing.length === 1
                  ? 'Open the pull request'
                  : 'Open the pull requests'}
              </Button>
            ) : null}
            {changing.length > 0 && lacking ? (
              <Stack>
                <Message tone="needs-you">{NEEDS_WORDS}</Message>
                <GrantGuide
                  permissions={NEEDS}
                  repositoryId={repositoryId}
                  onReady={() => {
                    setRefused(false);
                    grant.reload();
                  }}
                />
              </Stack>
            ) : null}
          </Stack>
        ) : null}
        {open.error && !refused ? (
          <Message tone="problem">Could not open the pull request. {open.error}</Message>
        ) : null}
        {results !== undefined
          ? results.map((r) => (
              <Message
                key={r.repository_id}
                tone={r.state === 'error' ? 'problem' : 'done'}
                action={
                  r.url ? (
                    <ExternalButton href={r.url}>Open on GitHub</ExternalButton>
                  ) : undefined
                }
              >
                {resultLine(r)}
              </Message>
            ))
          : null}
      </Stack>
    </Pane>
  );
}
