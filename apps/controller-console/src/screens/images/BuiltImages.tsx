// The images one machine holds (IMG9, caches R5.55, web-console R5.197): key, layers, crsp version, size and state of
// each, with Rebuild now and Delete unused. The page passes data; the shared parts draw it.
import {
  Button,
  Cluster,
  Empty,
  Message,
  Section,
  Stack,
  Status,
  Table,
  Text,
  formatSize,
  useNow,
  type Column,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { BUILT_KIND, builtLayers, builtWord, hasUnused } from './labels';

type Image = Schemas['Image'];
type Built = Schemas['ImageBuilt'];

export function BuiltImages({
  image,
  machine,
  onChanged,
}: {
  image: Image;
  machine: string;
  onChanged: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const now = useNow();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const items = image.built_images ?? [];
  const names = new Map(image.layers.map((l) => [l.id, l.name]));
  const building = items.some((b) => b.state === 'building');
  const act = useCommand(async (action: 'rebuild' | 'delete_unused') => {
    await unwrap(
      client.POST('/api/v1/images/{imageId}/actions', {
        params: { path: { imageId: image.id } },
        body: { action },
      }),
    );
    onChanged();
  });
  // Why a button is off: the first reason that applies, said in words (UX-4).
  const offReason = !admin
    ? why
    : image.can_act === false
      ? 'The machine is offline or its agent is too old to do this.'
      : undefined;

  const columns: Column<Built>[] = [
    { id: 'key', header: 'Image', cell: (b) => b.short_id, sort: (b) => b.short_id },
    {
      id: 'layers',
      header: 'Layers',
      cell: (b) => builtLayers(b, names),
      kind: 'grow',
    },
    { id: 'version', header: 'crsp version', cell: (b) => b.version ?? 'unknown' },
    {
      id: 'size',
      header: 'Size',
      cell: (b) =>
        b.state === 'building' || b.state === 'failed' ? '' : formatSize(b.size_bytes),
      sort: (b) => b.size_bytes,
    },
    {
      id: 'state',
      header: 'State',
      cell: (b) => <Status kind={BUILT_KIND[b.state]} word={builtWord(b, now)} />,
      long: (b) => (b.error ? { full: b.error } : null),
    },
  ];

  return (
    <Section title={`Images on ${machine}`} count={items.length}>
      <Stack>
        {items.length === 0 ? (
          <Empty title="Nothing built on this machine yet. The first runner builds its image." />
        ) : (
          <Table
            caption={`Images on ${machine}`}
            columns={columns}
            rows={items}
            rowKey={(b) => `${b.key}:${b.state}`}
            expandLabel="Why"
            rowLabel={(b) => `Image ${b.short_id}`}
          />
        )}
        <Cluster>
          <Button
            kind="primary"
            onPress={() => void act.run('rebuild')}
            busy={act.busy || building}
            busyLabel={building ? 'Building' : 'Rebuilding'}
            disabled={offReason !== undefined}
            reason={offReason}
          >
            Rebuild now
          </Button>
          <Button
            onPress={() => void act.run('delete_unused')}
            busy={act.busy}
            busyLabel="Deleting"
            disabled={offReason !== undefined || !hasUnused(items)}
            reason={
              offReason ??
              (hasUnused(items) ? undefined : 'Every image is in use or the newest.')
            }
          >
            Delete unused
          </Button>
        </Cluster>
        {building ? (
          <Text tone="muted">
            The new image builds beside the running one. The pool switches to it when it
            is idle.
          </Text>
        ) : null}
        {act.error ? (
          <Message tone="problem">{`Could not do that. ${act.error}`}</Message>
        ) : null}
      </Stack>
    </Section>
  );
}
