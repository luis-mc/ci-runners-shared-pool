// LOOK411 (owner D765, D766): the Image tab of a repository page is read only. One table says what the pool image holds, one row
// per layer: what it adds and why it is there, with its source (a file crsp read, or a heal after a failed job). The person
// picks nothing: crsp detects the layers from the repository and, when a job still fails for a missing tool, adds the package
// and reruns the job once by itself. That heal is quiet: it is one line in the history under the table. A heal that fails is
// a Doctor issue, not a line here.
import { Pane, Stack, Table, Text, type Column } from '@snap/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { REPO_WORDS as W } from '../crsp/setup/repositories/repoWords';

type Layers = Schemas['RepositoryImageLayers'];
type Layer = Layers['layers'][number];
type Line = Layers['history'][number];

function useLayers(repositoryId: number) {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/image-layers', {
          params: { path: { repositoryId } },
        }),
      ),
    [client, repositoryId],
  );
}

/** How many layers the image holds, for the Overview line; undefined while it is read. */
export function useImageLayerCount(repositoryId: number): number | undefined {
  const { result } = useLayers(repositoryId);
  return result.state === 'ready' ? result.data.layers.length : undefined;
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

const historyColumns: Column<Line>[] = [
  {
    id: 'at',
    header: W.historyWhen,
    cell: (l) => new Date(l.at).toLocaleString(),
    kind: 'fit',
  },
  { id: 'text', header: W.historyWhat, cell: (l) => l.text, kind: 'grow' },
];

export function ImageTab({ repositoryId }: { repositoryId: number }) {
  const { result, reload } = useLayers(repositoryId);
  return (
    <Load result={result} what="the image layers" reload={reload}>
      {(d) => (
        <Stack>
          <Pane title={W.imageTitle} count={d.layers.length}>
            <Stack>
              <Text>{W.imageLead}</Text>
              <Table
                caption={W.imageTitle}
                columns={columns}
                rows={d.layers}
                rowKey={(l) => l.name}
                fold="lines"
              />
            </Stack>
          </Pane>
          {d.history.length > 0 ? (
            <Pane title={W.historyTitle}>
              <Table
                caption={W.historyTitle}
                columns={historyColumns}
                rows={d.history}
                rowKey={(l) => `${l.at}${l.text}`}
                fold="lines"
              />
            </Pane>
          ) : null}
        </Stack>
      )}
    </Load>
  );
}
