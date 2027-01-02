// The Images tab of the Images page (CRSP768, prototype `ImagesTab`, D346): one table of the image versions the
// registry holds, with the build of each folded into its row. Replace opens the replace wizard of a version that has a
// newer one; every other row opens its image page (layers, machines, scan, delete).
import {
  Code,
  Empty,
  Message,
  Pane,
  RowMenu,
  Status,
  Text,
  Table,
  formatNumber,
  formatPast,
  formatSize,
  useNow,
  type Column,
} from '@snap/ui';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../../../auth/session';
import { useCommand } from '../../../api/hooks';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useVersion } from '../../../live/LiveProvider';
import { Load } from '../../common';
import { imageName, shortKey, stateOf, type Summary } from '../../registry/words';
import { SCAN_WORD, buildWord } from '../imagesWords';
import { WindowsBasePane } from '../WindowsBasePane';

type Build = Schemas['ImageBuild'];

/** The newest build of each key: the one the Build column shows. */
export function newestBuilds(builds: readonly Build[]): Map<string, Build> {
  const out = new Map<string, Build>();
  for (const b of builds) {
    const had = out.get(b.key);
    if (!had || had.queued_at < b.queued_at) out.set(b.key, b);
  }
  return out;
}

export function ImagesTab() {
  const client = useClient();
  const v = useVersion('registry');
  const { result, reload } = useLoad(
    (signal) =>
      Promise.all([
        unwrap(client.GET('/api/v1/registry/overview', { signal })),
        unwrap(client.GET('/api/v1/registry/images', { signal })),
        // The Build cell is extra: when the builds do not load, the images still show (the Builds tab says why).
        unwrap(client.GET('/api/v1/registry/builds', { signal })).catch(() => ({
          items: [] as Build[],
        })),
      ]),
    [],
    [v],
  );
  return (
    <Load result={result} what="the images" reload={reload}>
      {([overview, list, builds]) => (
        <ImagesBody
          where={overview.where}
          shareBytes={overview.budgets.reduce((n, b) => n + b.limit_bytes, 0)}
          images={list.items}
          builds={newestBuilds(builds.items)}
        />
      )}
    </Load>
  );
}

function ImagesBody({
  where,
  shareBytes,
  images,
  builds,
}: {
  where: Schemas['RegistryWhere'];
  shareBytes: number;
  images: readonly Summary[];
  builds: ReadonlyMap<string, Build>;
}) {
  const now = useNow();
  const navigate = useNavigate();
  const client = useClient();
  const session = useSession();
  const clean = useCommand(async () => {
    await unwrap(client.POST('/api/v1/registry/cleanup'));
  });
  /** LOOK416 (D784): up to date means no newer one found and nothing refused or waiting. */
  const upToDate = images.filter(
    (i) => !i.update_found && i.state !== 'refused' && i.state !== 'staged',
  ).length;
  const cols: Column<Summary>[] = [
    {
      id: 'name',
      header: 'Image',
      grow: 3,
      cell: (i) => imageName(i),
      title: (i) => `${i.name}, ${imageName(i)}`,
      sort: (i) => i.profile,
      line: 1,
    },
    {
      id: 'key',
      header: 'Key',
      cell: (i) => <Code>{`${shortKey(i.key)} ${i.arch}`}</Code>,
      sort: (i) => i.key,
      line: 1,
      end: true,
    },
    {
      id: 'state',
      header: 'State',
      cell: (i) => <Status {...stateOf(i, { unusedDays: i.unused_days })} />,
      sort: (i) => i.state,
      line: 2,
      // LOOK338: a long state ("variant of Branch cache-warm, merged 2 days ago") wraps, so the table fits its frame.
      wrap: true,
    },
    {
      id: 'size',
      header: 'Size',
      cell: (i) => formatSize(i.size_bytes),
      sort: (i) => i.size_bytes,
      secondary: true,
    },
    {
      id: 'pulls',
      header: 'Pulls 7 d',
      cell: (i) =>
        i.last_pull_at
          ? `${formatNumber(i.pulls_7_days)}, last ${formatPast(i.last_pull_at, now)}`
          : formatNumber(i.pulls_7_days),
      sort: (i) => i.pulls_7_days,
      secondary: true,
      wrap: true,
    },
    {
      id: 'used',
      header: 'Used by',
      grow: 2,
      cell: (i) => i.source_repository ?? '—',
      secondary: true,
    },
    {
      id: 'build',
      header: 'Build',
      cell: (i) => {
        const w = buildWord(builds.get(i.key), now);
        return w ? <Status {...w} /> : '—';
      },
      line: 2,
    },
    {
      id: 'scan',
      header: 'Scan',
      cell: (i) => <Status {...SCAN_WORD[i.scan_state]} />,
      sort: (i) => i.scan_state,
      line: 2,
    },
    {
      id: 'menu',
      header: 'More',
      line: 3,
      end: true,
      cell: (i) => (
        <RowMenu
          label="More"
          name={`${imageName(i)} ${shortKey(i.key)}`}
          items={[
            { value: 'clean', label: 'Clean up unused images' },
            { value: 'wipe', label: 'Wipe this image' },
          ]}
          disabled={!session.can('admin')}
          reason={session.whyNot('admin')}
          onPick={(v) => {
            if (v === 'clean') void clean.run();
            else void navigate(`/pool/configuration/registry/${i.id}`);
          }}
        />
      ),
    },
  ];
  return (
    <>
      {!where.running ? (
        <Message tone="problem">
          {`The registry is not running. ${where.why_not ?? 'Machines build their images themselves until it runs.'}`}
        </Message>
      ) : null}
      {where.read_only ? (
        <Message tone="note">
          The registry is cleaning up. Machines can pull; new images wait until it ends.
        </Message>
      ) : null}
      {clean.busy ? <Message tone="note">Cleaning up the images nobody uses.</Message> : null}
      {clean.error ? <Message tone="problem">{`Could not clean up. ${clean.error}`}</Message> : null}
      <WindowsBasePane />
      <Text tone="muted">
        {`${upToDate} of ${images.length} images up to date. crsp keeps images and caches in ${formatSize(shareBytes)} of the controller's disk and removes the least used first.`}
      </Text>
      <Pane title="Images in the registry" count={images.length}>
        {images.length === 0 ? (
          <Empty title="No images yet. The first machine that builds a job image pushes it here." />
        ) : (
          <Table
            caption="Images"
            columns={cols}
            rows={images}
            rowKey={(i) => i.id}
            fold="lines"
            rowLabel={(i) => `${imageName(i)} ${shortKey(i.key)}`}
            action={{
              label: 'Open',
              wide: true,
              name: (i) => `${imageName(i)} ${shortKey(i.key)}`,
              press: (i) =>
                i.update_found
                  ? {
                      label: 'Replace',
                      onPress: () =>
                        void navigate(`/pool/configuration/registry/${i.id}/replace`),
                    }
                  : { onPress: () => void navigate(`/pool/configuration/registry/${i.id}`) },
            }}
          />
        )}
      </Pane>
    </>
  );
}
