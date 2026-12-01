// What a repository needs (CRSP498, github-integration R5.131): the pool's scan of the workflow files, the status
// words of Pool setup, the "What this repository needs" pane of a repository's page and the result the Turn on
// wizard shows at Done. The page passes data; the shared parts draw (UX-4, UX-6, UX-13, UX-30, UX-38, CORE-1 to
// CORE-7). The words are in content.md, "Repository needs words".
import {
  Button,
  CappedList,
  Cluster,
  Empty,
  Facts,
  LinkButton,
  Message,
  Pane,
  Stack,
  Status,
  Table,
  Text,
  formatPast,
  useNow,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';

export type NeedsStatus = Schemas['RepositoryNeedsStatus'];
export type RepositoryNeeds = Schemas['RepositoryNeeds'];
export type RepositoryNeed = Schemas['RepositoryNeed'];

const WORDS: Record<NeedsStatus, { kind: StatusKind; word: string }> = {
  ready: { kind: 'ok', word: 'ready' },
  needs_runner: { kind: 'failed', word: 'needs a runner' },
  needs_fix: { kind: 'failed', word: 'needs a fix' },
  not_served: { kind: 'info', word: 'runs on GitHub only' },
  not_scanned: { kind: 'off', word: 'not scanned' },
};

/** The status of one repository's needs; a server that sends none has not scanned it. */
export function needsWord(status: NeedsStatus | undefined): {
  kind: StatusKind;
  word: string;
} {
  return WORDS[status ?? 'not_scanned'];
}

/** Whether the repository's jobs can really run in the pool. */
export const canRunJobs = (r: { needs_status?: NeedsStatus | undefined }): boolean =>
  r.needs_status === 'ready';

const SYSTEMS = { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as const;

/** What one need asks for, as one line: system, architecture, size, container backend and labels. */
export function needText(n: RepositoryNeed): string {
  if (n.unresolved) return `Could not tell: ${n.unresolved}`;
  const parts = [
    n.os ? SYSTEMS[n.os] : undefined,
    n.arch,
    n.size,
    n.container ? 'container backend' : undefined,
    n.labels.length > 0 ? `labels ${n.labels.join(', ')}` : undefined,
  ].filter((x): x is string => Boolean(x));
  const text = parts.length > 0 ? parts.join(', ') : 'any runner';
  return n.hosted ? `GitHub-hosted runner: ${text}` : text;
}

/** The address of a repository's page, at its needs pane. */
export const needsPath = (fullName: string) => `/setup/pool/${fullName}#needs`;

/** The address of the Add runners wizard with what the need asks for filled in as first values. */
export function addRunnerPath(a: NonNullable<RepositoryNeed['add_runner']>): string {
  const q = new URLSearchParams({ os: a.os });
  if (a.machine_id) q.set('machine', a.machine_id);
  q.set('count', String(Math.max(1, a.count)));
  if (a.labels.length > 0) q.set('labels', a.labels.join(','));
  if (a.kind) q.set('kind', a.kind);
  return `/setup/runners/add?${q.toString()}`;
}

/** The repair wizard for one repository, coming back to its needs pane. */
export const repairPath = (repositoryId: number, fullName: string) =>
  `/setup/pool/change?to=repair&repo=${repositoryId}&return=${encodeURIComponent(needsPath(fullName))}`;

export function NextStep({
  n,
  r,
}: {
  n: RepositoryNeed;
  r: { id: number; fullName: string };
}) {
  const navigate = useNavigate();
  const session = useSession();
  const admin = session.can('admin');
  switch (n.action) {
    case 'add_runner':
      return n.add_runner ? (
        <LinkButton to={addRunnerPath(n.add_runner)}>Add this runner</LinkButton>
      ) : (
        <LinkButton to="/setup/runners/add">Add this runner</LinkButton>
      );
    case 'add_machine':
      return <LinkButton to="/setup/machines/add">Add a machine</LinkButton>;
    case 'fix_variables':
      return (
        <Button
          disabled={!admin}
          reason={session.whyNot('admin')}
          onPress={() => void navigate(repairPath(r.id, r.fullName))}
        >
          Fix the labels and variables
        </Button>
      );
    case 'fix_runner':
      return <LinkButton to="/setup/runners">Open Runners</LinkButton>;
    case 'change_workflow':
      return (
        <Button onPress={() => void navigate({ hash: '#runs-on-pr' })}>
          Open Switch to crsp runners
        </Button>
      );
    case 'hosted_fallback':
      return (
        <Button onPress={() => void navigate({ hash: '#hosted-fallback' })}>
          Open Hosted fallback
        </Button>
      );
    default:
      return null;
  }
}

/** Scroll to the pane the address ends in, once the page has drawn it (the doctor links to `#needs`). */
export function useHashScroll(ready: boolean) {
  const { hash } = useLocation();
  useEffect(() => {
    if (!ready || hash.length < 2) return;
    document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'start' });
  }, [ready, hash]);
}

/** The "What this repository needs" pane: when it was scanned, Scan again, the error and the table of needs. */
export function NeedsPane({
  repositoryId,
  fullName,
  onScanned,
}: {
  repositoryId: number;
  fullName: string;
  /** The needs changed (a scan ran): the page may read the repository again. */
  onScanned?: (() => void) | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const now = useNow();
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
  const scan = useCommand(async () => {
    const out = await unwrap(
      client.POST('/api/v1/repositories/{repositoryId}/needs/scan', {
        params: { path: { repositoryId } },
      }),
    );
    setFresh(out);
    onScanned?.();
  });
  const admin = session.can('admin');
  const again = (
    <Button
      onPress={() => void scan.run()}
      busy={scan.busy}
      busyLabel="Scanning"
      disabled={!admin}
      reason={session.whyNot('admin')}
    >
      Scan again
    </Button>
  );
  const who: { id: number; fullName: string } = { id: repositoryId, fullName };
  const cols: Column<RepositoryNeed>[] = [
    {
      id: 'needs',
      header: 'Needs',
      cell: (n) => needText(n),
      sort: (n) => needText(n),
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
      id: 'served',
      header: 'Served by',
      cell: (n) => (n.served_by.length > 0 ? n.served_by.join(', ') : 'Nobody'),
      kind: 'grow',
    },
    {
      id: 'status',
      header: 'Status',
      cell: (n) => <Status {...needsWord(n.status)} />,
    },
    {
      id: 'problem',
      header: 'Why',
      cell: (n) => n.problem ?? '',
      kind: 'grow',
      grow: 2,
      secondary: true,
    },
    {
      id: 'next',
      header: 'Next step',
      cell: (n) => <NextStep n={n} r={who} />,
    },
  ];
  return (
    <Pane title="What this repository needs" id="needs">
      <Load result={result} what="what the repository needs" reload={reload}>
        {(loaded) => {
          const data = fresh ?? loaded;
          return (
            <Stack>
              <Cluster>
                <Status {...needsWord(data.status)} />
                <Text tone="muted">
                  {data.scanned_at
                    ? `Scanned ${formatPast(data.scanned_at, now)}.`
                    : 'Not scanned yet.'}
                </Text>
              </Cluster>
              {data.error ? (
                <Message tone="problem">
                  {`The last scan could not read the workflow files. ${data.error}`}
                </Message>
              ) : null}
              {scan.error ? (
                <Message tone="problem">{`Could not scan. ${scan.error}`}</Message>
              ) : null}
              {data.status === 'not_scanned' && data.items.length === 0 ? (
                <Empty
                  title="This repository has not been scanned yet. Scan it to read its workflow files and see what its jobs need."
                  action={again}
                />
              ) : (
                <>
                  {data.items.length === 0 ? (
                    <Text>No job in the workflow files asks for a runner.</Text>
                  ) : (
                    <Table
                      caption={`What ${data.full_name} needs`}
                      columns={cols}
                      rows={data.items}
                      rowKey={(n) => n.id}
                    />
                  )}
                  {again}
                </>
              )}
            </Stack>
          );
        }}
      </Load>
    </Pane>
  );
}

/** One line per repository at Done of Turn on the pool: where it stands now, and the way to its needs when not ready. */
export function NeedsResult({ ids }: { ids: readonly number[] }) {
  const client = useClient();
  const key = ids.join(',');
  const { result, reload } = useLoad(
    () =>
      Promise.all(
        ids.map((id) =>
          unwrap(
            client.GET('/api/v1/repositories/{repositoryId}/needs', {
              params: { path: { repositoryId: id } },
            }),
          ).catch(() => undefined),
        ),
      ),
    [key],
  );
  if (ids.length === 0) return null;
  return (
    <Pane title="What the pool can run now">
      <Load result={result} what="what the repositories need" reload={reload}>
        {(all) => {
          const read = all.filter((x): x is RepositoryNeeds => x !== undefined);
          const notReady = read.filter((x) => x.status !== 'ready');
          const unread = all.length - read.length;
          return (
            <Stack>
              {unread > 0 ? (
                <Message tone="note">
                  {`Could not read what ${unread === 1 ? 'one repository needs' : `${unread} repositories need`}. Open it in Pool setup to scan again.`}
                </Message>
              ) : null}
              {read.length > 0 && notReady.length === 0 ? (
                <Message tone="done">
                  {read.length === 1
                    ? 'This repository can run its jobs.'
                    : 'These repositories can run their jobs.'}
                </Message>
              ) : null}
              {notReady.length > 0 ? (
                <Message tone="needs-you">
                  {`${notReady.length} of ${read.length} cannot run all their jobs yet. Open one to see the next step.`}
                </Message>
              ) : null}
              <Facts
                items={read.map((x) => ({
                  name: x.full_name,
                  value: (
                    <Cluster>
                      <Status {...needsWord(x.status)} />
                      {x.status === 'ready' ? null : (
                        <LinkButton to={needsPath(x.full_name)}>
                          See what it needs
                        </LinkButton>
                      )}
                    </Cluster>
                  ),
                }))}
              />
            </Stack>
          );
        }}
      </Load>
    </Pane>
  );
}
