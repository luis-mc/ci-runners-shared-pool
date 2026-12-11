// The Images tab of the Images page (CRSP768, prototype `ImagesTab`, D346): one table of the image versions the
// registry holds, with the build of each folded into its row. Replace opens the replace wizard of a version that has a
// newer one; every other row opens its image page (layers, machines, scan, delete).
import {
  Code,
  Empty,
  Message,
  Pane,
  Status,
  Table,
  formatNumber,
  formatPast,
  formatSize,
  useNow,
  type Column,
} from '@snap/ui';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useVersion } from '../../../live/LiveProvider';
import { Load } from '../../common';
import { imageName, shortKey, stateOf, type Summary } from '../../registry/words';
import { SCAN_WORD, buildWord } from '../imagesWords';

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
          images={list.items}
          builds={newestBuilds(builds.items)}
        />
      )}
    </Load>
  );
}

function ImagesBody({
  where,
  images,
  builds,
}: {
  where: Schemas['RegistryWhere'];
  images: readonly Summary[];
  builds: ReadonlyMap<string, Build>;
}) {
  const now = useNow();
  const navigate = useNavigate();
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
