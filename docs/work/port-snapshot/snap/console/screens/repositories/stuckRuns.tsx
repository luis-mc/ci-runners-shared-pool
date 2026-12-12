// The runs that waited for the old labels (CRSP505, github-integration R5.119): after a label fix at a Needs step the
// part says how many runs of this repository were waiting, behind one button the owner presses. Nothing starts
// without the press. The server lists the runs and runs them again; the page passes data (CORE-1 to CORE-7, UX-4,
// UX-6, UX-13, UX-30, UX-38). The words are in content.md, "Run them again words".
import {
  Button,
  Cluster,
  Disclosure,
  Message,
  Stack,
  Table,
  formatPast,
  useNow,
  type Column,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { errorText, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { GrantGuide } from '../GrantGuide';

export type StuckRun = Schemas['StuckRun'];
export type RunResult = Schemas['RerunStuckRunResult']['result'];

/** Why a run did not start, in a few words (content.md, Run them again words). */
export const RESULT_WORDS: Record<RunResult, string> = {
  started: 'Started',
  not_offered: 'Could not be run again: it is no longer waiting for these labels.',
  not_stopped: 'Could not be run again: GitHub did not stop the run in time.',
  refused: 'Could not be run again: GitHub did not accept the re-run.',
  needs_permission: 'Could not be run again: crsp may not run workflows again.',
};

/** The sentence that offers the runs. */
export const offerWords = (n: number): string =>
  n === 1
    ? '1 run was waiting for these labels.'
    : `${n} runs were waiting for these labels.`;

/** The sentence that says every run started. */
export const startedWords = (n: number): string =>
  n === 1 ? '1 run started again.' : `All ${n} runs started again.`;

/** The sentence that says some runs did not start. */
export const leftWords = (left: number, all: number): string =>
  `${left} of ${all} runs could not be run again. Run them on GitHub, or press Run them again to try once more.`;

/**
 * The offer after a label fix: one sentence, one button, the runs behind a details control and a result per run.
 * `onLeft` says how many runs are offered and not started, and whether a press already failed for some of them, so
 * the page never shows a green Done over a failed re-run.
 */
export function StuckRunsOffer({
  repositoryId,
  onLeft,
}: {
  repositoryId: number;
  onLeft?: ((left: number, failed: boolean) => void) | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const now = useNow();
  const { result, reload } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/stuck-runs', {
          params: { path: { repositoryId } },
          signal,
        }),
      ),
    [repositoryId],
  );
  const [results, setResults] = useState<Record<number, RunResult>>({});
  const [needsActions, setNeedsActions] = useState(false);
  const list = result.state === 'ready' ? result.data : undefined;
  const runs = list?.runs ?? [];
  const open = runs.filter((r) => results[r.run_id] !== 'started');
  const tried = Object.keys(results).length > 0;
  const press = useCommand(async () => {
    const out = await unwrap(
      client.POST('/api/v1/repositories/{repositoryId}/stuck-runs/rerun', {
        params: { path: { repositoryId } },
        body: { run_ids: open.map((r) => r.run_id) },
      }),
    );
    setResults((prev) => ({
      ...prev,
      ...Object.fromEntries(out.runs.map((r) => [r.run_id, r.result])),
    }));
    setNeedsActions(out.permission === 'actions');
  });
  useEffect(() => {
    onLeft?.(open.length, tried && open.length > 0);
    // The page's callback may change on every render; the runs left are what matter.
  }, [open.length, tried]);

  if (result.state === 'failed')
    return (
      <Stack>
        <Message tone="problem">{`Could not look for runs that were waiting. ${errorText(result.error)}`}</Message>
        <Button onPress={reload}>Try again</Button>
      </Stack>
    );
  if (!list || runs.length === 0) return null;

  const admin = session.can('admin');
  const cols: Column<StuckRun>[] = [
    {
      id: 'repo',
      header: 'Repository',
      cell: () => list.repository,
      kind: 'grow',
      grow: 2,
    },
    {
      id: 'workflow',
      header: 'Workflow',
      cell: (r) => r.workflow,
      kind: 'grow',
      grow: 2,
    },
    {
      id: 'branch',
      header: 'Branch',
      cell: (r) => r.branch,
      kind: 'grow',
      middle: (r) => r.branch,
    },
    { id: 'age', header: 'Age', cell: (r) => formatPast(r.created_at, now) },
    {
      id: 'result',
      header: 'Result',
      cell: (r) => {
        const x = results[r.run_id];
        return x ? RESULT_WORDS[x] : '';
      },
      kind: 'grow',
      grow: 2,
    },
  ];
  const allStarted = open.length === 0;
  return (
    <Stack>
      {allStarted ? (
        <Message tone="done">{startedWords(runs.length)}</Message>
      ) : (
        <Message tone="needs-you">
          {tried ? leftWords(open.length, runs.length) : offerWords(runs.length)}
        </Message>
      )}
      {needsActions ? (
        <Stack>
          <Message tone="needs-you">
            crsp may not run workflows again. Give the GitHub App the Actions permission,
            Read and write, and accept it on the installation. Then press Run them again.
          </Message>
          <GrantGuide permissions={['actions']} repositoryId={repositoryId} />
        </Stack>
      ) : null}
      {press.error ? (
        <Message tone="problem">{`Could not run them again. ${press.error}`}</Message>
      ) : null}
      {allStarted ? null : (
        <Cluster>
          <Button
            onPress={() => void press.run()}
            busy={press.busy}
            busyLabel="Starting the runs"
            disabled={!admin}
            reason={session.whyNot('admin')}
          >
            {open.length === 1 ? 'Run it again' : 'Run them again'}
          </Button>
        </Cluster>
      )}
      <Disclosure summary="Show the runs">
        <Table
          caption="Runs that were waiting for these labels"
          columns={cols}
          rows={runs}
          rowKey={(r) => String(r.run_id)}
        />
      </Disclosure>
    </Stack>
  );
}
