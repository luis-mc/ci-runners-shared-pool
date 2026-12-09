// The Caches tab of the Images page (CRSP768, prototype `CachesTab`): the shared cache with its hit rate and budget
// (the hub), then one row per cache of a machine with its size and entries, and Clear (asked first, UX-62), the
// console's existing action (LOOK187), on the tab of the caches.
import {
  Empty,
  Pane,
  Status,
  Table,
  formatNumber,
  formatPast,
  formatSize,
  useNow,
  type Column,
} from '@snap/ui';
import { useEffect, useRef, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useSession } from '../../../auth/session';
import { useLiveStore, useVersion } from '../../../live/LiveProvider';
import { TIMING } from '../../../timing';
import { Ask, Load } from '../../common';
import { useAskFirst } from '../askFirst';
import { CacheHub } from '../CacheHub';
import { cacheName } from '../labels';

type Cache = Schemas['Cache'];

/** The hub's kinds show in the shared cache above, not again per machine. */
const HUB_KINDS: ReadonlySet<string> = new Set([
  'actions_cache',
  'git_mirror',
  'registry_mirror',
]);

export function CachesTab({ nameOf }: { nameOf: (id: string) => string }) {
  const client = useClient();
  const live = useLiveStore();
  const v = useVersion('caches');
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/caches', { signal })),
    [],
    [v],
  );
  const items = result.state === 'ready' ? result.data.items : undefined;
  const anyWiping = items?.some((c) => c.state === 'wiping') ?? false;
  // The list reads the server's state (UX-19); a wipe in progress is asked again until it ends.
  useEffect(() => {
    for (const c of items ?? []) live.trackCache(c);
  }, [items, live]);
  useEffect(() => {
    if (!anyWiping) return;
    const t = setInterval(reload, TIMING.cachePollMs);
    return () => clearInterval(t);
  }, [anyWiping, reload]);
  return (
    <>
      <CacheHub />
      <Load result={result} what="caches" reload={reload}>
        {(list) => (
          <MachineCaches
            caches={list.items.filter((c) => !HUB_KINDS.has(c.kind))}
            nameOf={nameOf}
            onChanged={reload}
          />
        )}
      </Load>
    </>
  );
}

function MachineCaches({
  caches,
  nameOf,
  onChanged,
}: {
  caches: readonly Cache[];
  nameOf: (id: string) => string;
  onChanged: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const live = useLiveStore();
  const now = useNow();
  const admin = session.can('admin');
  const target = useRef<Cache | undefined>(undefined);
  const [pressed, setPressed] = useState<string | undefined>(undefined);
  const wipe = async (confirm: boolean) => {
    const id = target.current?.id ?? '';
    live.trackCache(
      await unwrap(
        client.POST('/api/v1/caches/{cacheId}/wipe', {
          params: {
            path: { cacheId: id },
            ...(confirm ? { query: { confirm: true } } : {}),
          },
        }),
      ),
    );
  };
  const { ask, probe } = useAskFirst({
    probe: () => wipe(false),
    commit: () => wipe(true),
    fallback: () =>
      target.current
        ? [`${cacheName(target.current)}, ${formatSize(target.current.size_bytes)}`]
        : [],
    onDone: onChanged,
  });
  const name = target.current ? cacheName(target.current) : '';
  const cols: Column<Cache>[] = [
    {
      id: 'name',
      header: 'Cache',
      grow: 2,
      cell: (c) => cacheName(c),
      sort: (c) => cacheName(c),
      line: 1,
    },
    {
      id: 'size',
      header: 'Size',
      cell: (c) => formatSize(c.size_bytes),
      sort: (c) => c.size_bytes,
      line: 1,
    },
    {
      id: 'state',
      header: 'State',
      wrap: true,
      cell: (c) =>
        pressed === c.id && probe.error ? (
          `Could not clear it. ${probe.error}`
        ) : c.state === 'wiping' ? (
          <Status kind="running" word="clearing" />
        ) : c.error ? (
          `Could not clear it. ${c.error}`
        ) : (
          <Status kind="info" word="kept" />
        ),
      line: 2,
    },
    {
      id: 'entries',
      header: 'Entries',
      cell: (c) => (c.entry_count !== undefined ? formatNumber(c.entry_count) : '—'),
      sort: (c) => c.entry_count ?? 0,
      line: 2,
    },
    {
      id: 'machine',
      header: 'Machine',
      cell: (c) => nameOf(c.machine_id),
      secondary: true,
    },
    {
      id: 'cleared',
      header: 'Last cleared',
      cell: (c) => (c.last_wiped_at ? formatPast(c.last_wiped_at, now) : '—'),
      secondary: true,
    },
  ];
  return (
    <Pane title="Caches of each machine" count={caches.length}>
      {caches.length === 0 ? (
        <Empty title="No caches yet. Caches show here when a runner has been added." />
      ) : (
        <Table
          caption="Caches of each machine"
          columns={cols}
          rows={caches}
          rowKey={(c) => c.id}
          fold="lines"
          action={{
            label: 'Clear',
            name: (c) => cacheName(c),
            press: (c) => ({
              kind: 'danger',
              onPress: () => {
                target.current = c;
                setPressed(c.id);
                void probe.run();
              },
              busy: (probe.busy && pressed === c.id) || c.state === 'wiping',
              busyLabel: 'Clearing',
              disabled: !admin,
              reason: session.whyNot('admin'),
            }),
          }}
        />
      )}
      <Ask
        title={`Clear ${name}?`}
        action="Clear"
        busyLabel="Clearing"
        q={ask.question}
        busy={ask.busy}
        error={ask.error}
        onCancel={ask.cancel}
        onConfirm={() => void ask.confirm()}
      />
    </Pane>
  );
}
