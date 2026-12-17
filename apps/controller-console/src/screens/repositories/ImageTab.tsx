// LOOK411 (owner D765, D766), LOOK429: the Image tab of a repository page is read only. One table says what the pool image holds,
// one row per layer and per tool: what it adds and why it is there. The person picks nothing: crsp detects the layers from the
// repository. The rows come from the repository's image profile (`getRepositoryImageProfile`). The quiet heal history of the
// prototype waits for its own route (a gap named in the pull request).
import { Pane, Stack, Table, Text, type Column } from '@crsp/ui';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { REPO_WORDS as W } from '../crsp/setup/repositories/repoWords';

interface Layer {
  name: string;
  adds: string;
  why: string;
}

function useLayers(repositoryId: number) {
  const client = useClient();
  const load = useLoad(async (): Promise<Layer[]> => {
    const d = await unwrap(
      client.GET('/api/v1/repositories/{repositoryId}/image-profile', {
        params: { path: { repositoryId } },
      }),
    );
    const why =
      d.chosen === '' ? W.layerDetected(d.profile.title) : W.layerPicked(d.profile.title);
    return [
      ...d.profile.layers.map((l) => ({ name: l.name, adds: l.purpose, why })),
      ...d.profile.toolchains.map((t) => ({ name: t.tool, adds: t.version, why })),
    ];
  }, [client, repositoryId]);
  return load;
}

/** How many layers the image holds, for the Overview line; undefined while it is read. */
export function useImageLayerCount(repositoryId: number): number | undefined {
  const { result } = useLayers(repositoryId);
  return result.state === 'ready' ? result.data.length : undefined;
}

const columns: Column<Layer>[] = [
  {
    id: 'layer',
    header: W.layerColumn,
    cell: (l) => l.name,
    kind: 'grow',
    grow: 2,
    sort: (l) => l.name,
  },
  {
    id: 'adds',
    header: W.addsColumn,
    cell: (l) => l.adds,
    kind: 'grow',
    grow: 3,
    line: 2,
  },
  { id: 'why', header: W.whyColumn, cell: (l) => l.why, kind: 'grow', grow: 3, line: 2 },
];

export function ImageTab({ repositoryId }: { repositoryId: number }) {
  const { result, reload } = useLayers(repositoryId);
  return (
    <Load result={result} what="the image layers" reload={reload}>
      {(layers) => (
        <Stack>
          <Pane title={W.imageTitle} count={layers.length}>
            <Stack>
              <Text>{W.imageLead}</Text>
              <Table
                caption={W.imageTitle}
                columns={columns}
                rows={layers}
                rowKey={(l) => `${l.name}${l.adds}`}
                fold="lines"
              />
            </Stack>
          </Pane>
        </Stack>
      )}
    </Load>
  );
}
