// The Check step of Turn on the pool (CRSP506, web-console 4.1): for each repository turned on, the scan answer
// as rows (Ready, Fixable, Missing a runner, Not served, Can't tell), one press to set a stale runs-on variable
// (CRSP505), and the Add runners wizard prefilled for a missing runner, coming back here. The server does every
// GitHub call; the page passes data and the shared parts draw (CORE-1 to CORE-7, UX-4, UX-6, UX-13, UX-30, UX-38).
// The words are in content.md, "Repository check words".
import {
  Button,
  CappedList,
  ExternalButton,
  LinkButton,
  Message,
  Pane,
  Stack,
  Status,
  Table,
  Text,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { GrantGuide } from '../GrantGuide';
import {
  NextStep,
  addRunnerPath,
  needText,
  type RepositoryNeed,
  type RepositoryNeeds,
} from './needs';

export type NeedFixResult = Schemas['RepositoryNeedFixResult'];

/** The row of one need at the Check step: its word, and the kind of its status mark. */
export type CheckRow = 'ready' | 'fixable' | 'missing' | 'not-served' | 'cant-tell';

export const CHECK_WORDS: Record<CheckRow, { kind: StatusKind; word: string }> = {
  ready: { kind: 'ok', word: 'Ready' },
  fixable: { kind: 'waiting', word: 'Fixable' },
  missing: { kind: 'failed', word: 'Missing a runner' },
  'not-served': { kind: 'info', word: 'Not served' },
  'cant-tell': { kind: 'off', word: "Can't tell" },
};

/** Which row a need is. A runs-on the scan could not read is "Can't tell", never a guess. */
export function checkRow(n: RepositoryNeed): CheckRow {
  if (n.unresolved && n.labels.length === 0) return 'cant-tell';
  switch (n.status) {
    case 'ready':
      return 'ready';
    case 'needs_runner':
      return 'missing';
    case 'not_served':
      return 'not-served';
    default:
      return 'fixable';
  }
}

/** The address of the Add runners wizard for a missing runner, coming back to `back` when it is done. */
export function addRunnerAndBack(
  a: NonNullable<RepositoryNeed['add_runner']>,
  back: string,
): string {
  return `${addRunnerPath(a)}&return=${encodeURIComponent(back)}`;
}

/** The words of one fix's answer. */
export function fixWords(r: NeedFixResult): string {
  const runs =
    r.restarted === 0
      ? 'No run was waiting.'
      : r.restarted === 1
        ? '1 waiting run started again.'
        : `${r.restarted} waiting runs started again.`;
  return `${r.variable} is now ${r.value}. ${runs}`;
}

function FixButton({
  n,
  busy,
  locked,
  onFix,
}: {
  n: RepositoryNeed;
  busy: boolean;
  locked: boolean;
  onFix: () => void;
}) {
  const session = useSession();
  const variable = n.fix?.variable ?? n.variable ?? 'the variable';
  return (
    <Button
      onPress={onFix}
      busy={busy}
      busyLabel={`Setting ${variable}`}
      disabled={!session.can('admin') || locked}
      reason={session.can('admin') ? 'Another fix is running.' : session.whyNot('admin')}
    >
      {`Set ${variable}`}
    </Button>
  );
}

/** The Check of one repository: the rows of its needs and the next step of each. */
export function RepositoryCheck({
  repositoryId,
  fullName,
  back,
}: {
  repositoryId: number;
  fullName: string;
  /** Where the Add runners wizard comes back to: this step. */
  back: string;
}) {
  const client = useClient();
  const { result, reload } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/needs', {
          params: { path: { repositoryId } },
          signal,
        }),
      ),
    [repositoryId],
  );
  const [fresh, setFresh] = useState<RepositoryNeeds | undefined>(undefined);
  const [answer, setAnswer] = useState<NeedFixResult | undefined>(undefined);
  const [fixing, setFixing] = useState<string | undefined>(undefined);
  const fix = useCommand(async (needId: string) => {
    setFixing(needId);
    setAnswer(undefined);
    try {
      const out = await unwrap(
        client.POST('/api/v1/repositories/{repositoryId}/needs/{needId}/fix', {
          params: { path: { repositoryId, needId } },
        }),
      );
      setAnswer(out);
      setFresh(out.needs);
    } finally {
      setFixing(undefined);
    }
  });
  const who = { id: repositoryId, fullName };
  const cols: Column<RepositoryNeed>[] = [
    {
      id: 'needs',
      header: 'Needs',
      cell: (n) => needText(n),
      kind: 'grow',
      grow: 2,
    },
    {
      id: 'jobs',
      header: 'Jobs',
      cell: (n) => (
        <CappedList items={n.jobs.map((j) => `${j.workflow}:${j.line} ${j.job}`)} />
      ),
      kind: 'grow',
      grow: 2,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (n) => <Status {...CHECK_WORDS[checkRow(n)]} />,
    },
    {
      id: 'why',
      header: 'Why',
      cell: (n) => n.problem ?? '',
      kind: 'grow',
      grow: 2,
      secondary: true,
    },
    {
      id: 'next',
      header: 'Next step',
      cell: (n) => {
        if (n.action === 'set_variable')
          return (
            <FixButton
              n={n}
              busy={fixing === n.id}
              locked={fixing !== undefined && fixing !== n.id}
              onFix={() => void fix.run(n.id)}
            />
          );
        if (n.action === 'add_runner' && n.add_runner)
          return (
            <LinkButton to={addRunnerAndBack(n.add_runner, back)}>
              Add this runner
            </LinkButton>
          );
        return <NextStep n={n} r={who} />;
      },
    },
  ];
  return (
    <Pane title={`Check ${fullName}`}>
      <Load result={result} what="what the repository needs" reload={reload}>
        {(loaded) => {
          const data = fresh ?? loaded;
          const rows = data.items.map(checkRow);
          const allReady = rows.length > 0 && rows.every((r) => r === 'ready');
          return (
            <Stack>
              {data.error ? (
                <Message tone="problem">
                  {`The last scan could not read the workflow files. ${data.error}`}
                </Message>
              ) : null}
              {data.status === 'not_scanned' ? (
                <Message tone="note">
                  {
                    "Can't tell yet: this repository has not been scanned. Open it in Pool setup and press Scan again."
                  }
                </Message>
              ) : null}
              {allReady ? (
                <Message tone="done">Every job of this repository has a runner.</Message>
              ) : null}
              {answer?.outcome === 'fixed' ? (
                <Message tone="done">{fixWords(answer)}</Message>
              ) : null}
              {answer?.outcome === 'needs_permission' ? (
                <Stack>
                  <Message tone="needs-you">
                    {`crsp may not change this repository's variables. Give the GitHub App the Variables permission, Read and write, and accept it on the installation. Then press Set ${answer.variable} again.`}
                  </Message>
                  <GrantGuide
                    permissions={['actions_variables']}
                    repositoryId={repositoryId}
                  />
                </Stack>
              ) : null}
              {answer?.outcome === 'fixed' && answer.permission === 'actions' ? (
                <Stack>
                  <Message tone="needs-you">
                    {`${answer.left === 1 ? '1 run still waits' : `${answer.left} runs still wait`} with the old labels: crsp may not restart runs. Re-run them on GitHub, or give the GitHub App the Actions permission, Read and write.`}
                  </Message>
                  <GrantGuide permissions={['actions']} repositoryId={repositoryId} />
                </Stack>
              ) : null}
              {fix.error ? (
                <Message tone="problem">{`Could not set the variable. ${fix.error}`}</Message>
              ) : null}
              {data.items.length === 0 && data.status !== 'not_scanned' ? (
                <Text>No job in the workflow files asks for a runner.</Text>
              ) : null}
              {data.items.length > 0 ? (
                <Table
                  caption={`What ${data.full_name} needs`}
                  columns={cols}
                  rows={data.items}
                  rowKey={(n) => n.id}
                />
              ) : null}
              {data.actions_url ? (
                <ExternalButton href={data.actions_url}>
                  Open its Actions page on GitHub
                </ExternalButton>
              ) : null}
            </Stack>
          );
        }}
      </Load>
    </Pane>
  );
}
