// Switch to crsp runners (github-integration R5.113, web-console R5.110). One pane on a repository's page and one on
// the Repositories list. It shows the files and the diff of the runs-on change, opens the pull request only when
// the owner presses the button, then links to it. Nothing here merges, and nothing opens a pull request by itself.
import {
  Button,
  CappedList,
  ChoiceChips,
  CodeBlock,
  ExternalButton,
  Message,
  Pane,
  Stack,
  Text,
} from '@snap/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { GrantGuide } from '../GrantGuide';

type Preview = Schemas['RunsOnPullRequestPreview'];
type Result = Schemas['RunsOnPullRequestResult'];
type Mode = Schemas['RunsOnChangeMode'];

/** The two ways the change reaches a repository (content.md, Runs-on pull request words, CRSP707). */
const MODE_CHOICES = [
  { value: 'pr', label: 'Open a pull request' },
  { value: 'copy', label: 'Show the change to copy' },
] as const;
const COPY_MODE_WORDS =
  'This repository is set to show the change to copy by hand. Choose the pull request first.';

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
      return `crsp opens no pull request on ${p.full_name}. ${p.message ?? ''}`.trim();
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
    case 'needs_mode':
    case 'not_owned':
      return r.message || COPY_MODE_WORDS;
    default:
      return `Could not open the pull request on ${r.full_name}. ${r.message ?? ''}`.trim();
  }
}

export function RunsOnPrPane({
  repositoryId,
  id,
  needed = false,
  parts,
  onChanged,
  bare = false,
}: {
  /** LOOK397: drawn inside a step of the repository page, which has its own frame and title. */
  bare?: boolean | undefined;
  repositoryId?: number;
  /** The pane's id; on a repository's page it is runs-on-pr. */
  id?: string | undefined;
  /** The Needs part draws it: a need of this repository asks for the switch, so the pane says why (CRSP512 G). */
  needed?: boolean | undefined;
  /** What the next pull request does, and what the user fixes in crsp instead (CRSP709). */
  parts?: { pullRequest: readonly string[]; inCrsp: readonly string[] } | undefined;
  /** The pull request was opened: the page reads its state again (LOOK397). */
  onChanged?: (() => void) | undefined;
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
  // The mode of each repository as the owner last chose it; the preview says the stored one (CRSP707).
  const [modes, setModes] = useState<Record<number, Mode>>({});
  const modeOf = (p: Preview): Mode => modes[p.repository_id] ?? p.mode;
  const choose = useCommand(async (picks: readonly number[], mode: Mode) => {
    const done: Record<number, Mode> = {};
    for (const id of picks) {
      await unwrap(
        client.PUT('/api/v1/repositories/{repositoryId}/runs-on-change', {
          params: { path: { repositoryId: id } },
          body: { runs_on_change: mode },
        }),
      );
      done[id] = mode;
      setModes((m) => ({ ...m, ...done }));
    }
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
      onChanged?.();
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
  const copying = changing.filter((p) => modeOf(p) === 'copy');
  const openable = changing.filter((p) => modeOf(p) === 'pr');
  const busy = preview.busy || open.busy || choose.busy;
  const action = all ? 'Switch all to crsp runners' : 'Switch to crsp runners';

  if (probe === 'reading') return null;
  if (probe === 'none' && results === undefined)
    return <Text>All jobs run on crsp.</Text>;

  const frame = (body: ReactNode) =>
    bare ? (
      <>{body}</>
    ) : (
      <Pane title="Switch to crsp runners" {...(all ? {} : { id: id ?? 'runs-on-pr' })}>
        {body}
      </Pane>
    );
  return frame(
      <Stack>
        {needed ? (
          <Message tone="needs-you">
            The workflows of this repository name runner labels in runs-on, so the pool
            cannot send their jobs to your runners. Switch to crsp runners to change those
            lines.
          </Message>
        ) : null}
        {needed && parts && parts.pullRequest.length > 0 ? (
          <Stack>
            <Text>The next pull request changes:</Text>
            <CappedList items={[...parts.pullRequest]} />
          </Stack>
        ) : null}
        {needed && parts && parts.inCrsp.length > 0 ? (
          <Stack>
            <Text>
              The pull request does not fix these. You fix them in crsp, not in the
              repository:
            </Text>
            <CappedList items={[...parts.inCrsp]} />
          </Stack>
        ) : null}
        {bare ? null : (
        <Text>
          {all
            ? 'crsp opens one pull request on each repository with the pool on. It changes each routed runs-on line to its own runner label. You review and merge it; crsp never merges.'
            : 'crsp opens one pull request on this repository. It changes each routed runs-on line to its own runner label. You review and merge it; crsp never merges.'}
        </Text>
        )}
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
                  <ChoiceChips
                    label={`How the change reaches ${p.full_name}`}
                    value={modeOf(p)}
                    choices={MODE_CHOICES}
                    onChange={(v) => void choose.run([p.repository_id], v as Mode)}
                  />
                ) : null}
                {p.state === 'change' && p.files.length > 0 ? (
                  p.files.map((f) => (
                    <CodeBlock
                      key={f.path}
                      text={f.diff}
                      label={`${modeOf(p) === 'copy' ? 'Change to copy' : 'Change'} in ${p.full_name}: ${f.path}`}
                    />
                  ))
                ) : p.state === 'change' ? (
                  <CodeBlock text={p.diff} label={`Change in ${p.full_name}`} />
                ) : null}
                {p.skipped.length > 0 ? (
                  <Message tone="note">
                    Not changed (runs-on is not on one line): {p.skipped.join(', ')}
                  </Message>
                ) : null}
              </Stack>
            ))}
            {copying.length > 0 ? (
              <Stack>
                <Message tone="needs-you">
                  {all
                    ? `${copying.length} of ${changing.length} ${changing.length === 1 ? 'repository shows' : 'repositories show'} the change to copy, so Switch all opens no pull request ${copying.length === 1 ? 'there' : 'on them'}: ${copying.map((p) => p.full_name).join(', ')}.`
                    : COPY_MODE_WORDS}
                </Message>
                <Button
                  onPress={() =>
                    void choose.run(
                      copying.map((p) => p.repository_id),
                      'pr',
                    )
                  }
                  busy={choose.busy}
                  busyLabel="Saving"
                  disabled={busy || why !== undefined}
                  reason={why}
                >
                  {copying.length === 1
                    ? 'Choose the pull request'
                    : `Choose the pull request for ${copying.length} repositories`}
                </Button>
              </Stack>
            ) : null}
            {choose.error ? (
              <Message tone="problem">Could not save the choice. {choose.error}</Message>
            ) : null}
            {openable.length > 0 ? (
              <Button
                onPress={() => void open.run()}
                busy={open.busy}
                busyLabel="Opening"
                disabled={busy || lacking}
                {...(lacking
                  ? { reason: 'crsp needs permission to change workflow files' }
                  : {})}
              >
                {openable.length === 1
                  ? 'Open the pull request'
                  : 'Open the pull requests'}
              </Button>
            ) : null}
            {openable.length > 0 && lacking ? (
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
                tone={
                  r.state === 'error'
                    ? 'problem'
                    : r.state === 'needs_mode' || r.state === 'not_owned'
                      ? 'needs-you'
                      : 'done'
                }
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
      </Stack>,
  );
}
