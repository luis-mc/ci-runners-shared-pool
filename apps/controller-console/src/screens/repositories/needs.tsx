// What a repository needs (CRSP498, github-integration R5.131): the pool's scan of the workflow files, the status
// words of Pool setup, the needs of a repository (drawn by the shared Needs part in check.tsx) and the result the Turn on
// wizard shows at Done. The page passes data; the shared parts draw (UX-4, UX-6, UX-13, UX-30, UX-38, CORE-1 to
// CORE-7). The words are in content.md, "Repository needs words".
import {
  Cluster,
  Facts,
  LinkButton,
  Message,
  Pane,
  Stack,
  Status,
  type StatusKind,
} from '@crsp/ui';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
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
  if (n.layer) return `${n.layer.title} layer`;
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
export const repairPath = (repositoryId: number, fullName: string, back?: string) =>
  `/setup/pool/change?to=repair&repo=${repositoryId}&return=${encodeURIComponent(back ?? needsPath(fullName))}`;

/** Scroll to the pane the address ends in, once the page has drawn it (the doctor links to `#needs`). */
export function useHashScroll(ready: boolean) {
  const { hash } = useLocation();
  useEffect(() => {
    if (!ready || hash.length < 2) return;
    document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'start' });
  }, [ready, hash]);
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
