// "What now?" on Done of Turn on the pool (CRSP497 E): for each repository turned on, the check for the pool
// (settings saved, a runner online, the labels match), the way to the pool queue, and the next thing
// to do: push a commit or re-run a job, then watch it in Pool > Queue. Each repository links to its GitHub Actions
// page, an address the controller builds (CRSP502, CRSP506); the page passes it on. A repository whose needs wait
// for a fix shows no runner and label ticks: it says the repository waits for the fix and draws the shared Needs
// part, with the same button and Scan again (CRSP512 C).
import {
  Cluster,
  ExternalButton,
  Facts,
  LinkButton,
  Loading,
  Message,
  Pane,
  Stack,
  Status,
  Text,
} from '@crsp/ui';
import { useEffect, useRef, useState } from 'react';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { allRepositories } from './plans';
import { poolCheck } from './planSummary';
import { RepositoryCheck, openFix } from './check';

const yes = (ok: boolean, good: string, bad: string) => (
  <Status kind={ok ? 'ok' : 'waiting'} word={ok ? good : bad} />
);

/** What waits before the jobs can start: open fixes per repository, and the repositories whose needs were not read. */
export interface Waiting {
  open: Record<number, number>;
  unread: number[];
  /** Per repository: its jobs, and how many name only GitHub's own runners (the pool serves none of them). */
  jobs: Record<number, { total: number; hosted: number }>;
}

export function WhatNow({
  ids,
  back,
  onWaiting,
}: {
  ids: readonly number[];
  back?: string;
  /** Told each time the open fixes change, so Done says one true sentence (CRSP514). */
  onWaiting?: ((w: Waiting) => void) | undefined;
}) {
  const client = useClient();
  // Open fixes per repository as the Needs part last read them; it starts from the needs read here.
  const [open, setOpen] = useState<Record<number, number>>({});
  // A repository whose Needs part was shown keeps it after its last fix, so the fix's own words and the Ready row
  // stay on the page (CRSP514): the part never vanishes under the press that fixed it.
  const shown = useRef(new Set<number>());
  const { result } = useLoad(async () => {
    const [repos, runners, needs] = await Promise.all([
      allRepositories(client, { pool: 'on' }),
      unwrap(client.GET('/api/v1/runners')),
      Promise.all(
        ids.map((id) =>
          unwrap(
            client.GET('/api/v1/repositories/{repositoryId}/needs', {
              params: { path: { repositoryId: id } },
            }),
          ).catch(() => undefined),
        ),
      ),
    ]);
    const actions = new Map<number, string>();
    const waiting = new Map<number, number>();
    const jobs = new Map<number, { total: number; hosted: number }>();
    for (const n of needs) {
      if (n?.actions_url) actions.set(n.repository_id, n.actions_url);
      if (n) {
        waiting.set(n.repository_id, n.items.filter(openFix).length);
        jobs.set(n.repository_id, {
          total: n.items.length,
          hosted: n.items.filter((i) => i.status === 'not_served').length,
        });
      }
    }
    return {
      repos: repos.items.filter((r) => ids.includes(r.id)),
      runners: runners.items,
      actions,
      waiting,
      jobs,
    };
  }, [client, ids.join(',')]);
  const ready = result.state === 'ready' ? result.data : undefined;
  const failed = result.state === 'failed' && !ready;
  useEffect(() => {
    if (failed) onWaiting?.({ open: {}, unread: [...ids], jobs: {} });
    if (!ready) return;
    const all: Record<number, number> = {};
    const unread: number[] = [];
    for (const id of ids) {
      const n = open[id] ?? ready.waiting.get(id);
      if (n === undefined) unread.push(id);
      else all[id] = n;
    }
    onWaiting?.({ open: all, unread, jobs: Object.fromEntries(ready.jobs) });
    // The page's callback may change on every render; the counts are what matter.
  }, [ready, open, failed]);
  if (result.state === 'loading') return <Loading what="Checking the repositories" />;
  if (result.state === 'failed' && !('data' in result))
    return (
      <Text tone="muted">
        Could not read the check for the pool. Open Pool setup to see each repository.
      </Text>
    );
  const data = 'data' in result ? result.data : undefined;
  if (!data) return null;
  return (
    <Pane title="What now?">
      <Stack>
        {data.repos.some((r) => (open[r.id] ?? data.waiting.get(r.id) ?? 0) === 0) ? (
          <Text>
            Push a commit, or re-run a job, in a repository below. Its jobs that ask for
            the pool run on your machines. You can watch them in Pool, Repositories.
          </Text>
        ) : null}
        {data.repos.map((r) => {
          const c = poolCheck(r, data.runners);
          const fixes = open[r.id] ?? data.waiting.get(r.id) ?? 0;
          const jobs = data.jobs.get(r.id);
          const noJobUses = !!jobs && jobs.total > 0 && jobs.hosted === jobs.total;
          const check = (
            <RepositoryCheck
              repositoryId={r.id}
              fullName={r.full_name}
              back={back ?? `/pool/repositories/${r.full_name}#needs`}
              onNeeds={(x) => setOpen((m) => ({ ...m, [x.repositoryId]: x.open.length }))}
            />
          );
          if (fixes > 0 || noJobUses) shown.current.add(r.id);
          // One shape for every state, so the Needs part keeps its place (and its words) when the last fix lands.
          return (
            <Stack key={r.id} gap="tight">
              {fixes > 0 ? (
                <Message tone="needs-you">
                  {`${r.full_name} waits for ${fixes === 1 ? 'a fix' : `${fixes} fixes`} before its jobs can start. A push now gives a run that never starts.`}
                </Message>
              ) : null}
              {shown.current.has(r.id) ? check : null}
              {fixes > 0 ? null : (
                <Facts
                  items={[
                    { name: 'Repository', value: r.full_name },
                    {
                      name: 'Settings',
                      value: yes(c.settings, 'saved', 'not saved yet'),
                    },
                    {
                      name: 'Runner',
                      value: yes(c.online, 'online', 'none online yet'),
                    },
                    {
                      name: 'Labels',
                      value: noJobUses
                        ? 'no job asks for them'
                        : yes(c.labels, 'match', 'no runner has them yet'),
                    },
                  ]}
                />
              )}
              {fixes === 0 && data.actions.get(r.id) ? (
                <Cluster>
                  <ExternalButton href={data.actions.get(r.id) ?? ''}>
                    Open its Actions page on GitHub
                  </ExternalButton>
                </Cluster>
              ) : null}
            </Stack>
          );
        })}
        <LinkButton to="/repositories">Open Pool, Repositories</LinkButton>
      </Stack>
    </Pane>
  );
}
