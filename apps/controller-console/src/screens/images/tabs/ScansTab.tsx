// The Scans tab of the Images page (CRSP768, prototype `ScansTab`): how many image versions are scanned, waiting or
// failed, and the scan state of each. The API sends one scan state per image; the prototype's list of
// vulnerabilities (severity, id, package, fixed in, images) needs a findings list the API does not have yet, so the
// tab shows the states only (gap listed in the feature spec).
import {
  Code,
  Empty,
  FactGrid,
  Pane,
  Status,
  Table,
  formatPast,
  useNow,
  type Column,
} from '@crsp/ui';
import { unwrap, useClient } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useVersion } from '../../../live/LiveProvider';
import { Load } from '../../common';
import { imageName, shortKey, type Summary } from '../../registry/words';
import { SCAN_WORD } from '../imagesWords';

export function ScansTab() {
  const client = useClient();
  const now = useNow();
  const v = useVersion('registry');
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/registry/images', { signal })),
    [],
    [v],
  );
  const cols: Column<Summary>[] = [
    {
      id: 'name',
      header: 'Image',
      grow: 3,
      cell: (i) => imageName(i),
      sort: (i) => i.profile,
      line: 1,
    },
    {
      id: 'key',
      header: 'Key',
      cell: (i) => <Code>{`${shortKey(i.key)} ${i.arch}`}</Code>,
      line: 1,
      end: true,
    },
    {
      id: 'scan',
      header: 'Scan',
      cell: (i) => <Status {...SCAN_WORD[i.scan_state]} />,
      sort: (i) => i.scan_state,
      line: 2,
    },
    {
      id: 'pushed',
      header: 'Pushed',
      cell: (i) => formatPast(i.pushed_at, now),
      sort: (i) => i.pushed_at,
      secondary: true,
    },
  ];
  return (
    <Load result={result} what="the scans" reload={reload}>
      {(list) => {
        const count = (s: Summary['scan_state'][]) =>
          String(list.items.filter((i) => s.includes(i.scan_state)).length);
        return (
          <Pane title="Scans" count={list.items.length}>
            <FactGrid
              dense
              items={[
                { name: 'Scanned', value: count(['done']) },
                {
                  name: 'Not scanned yet',
                  value: count(['not_scanned', 'queued', 'scanning']),
                },
                { name: 'Scan failed', value: count(['failed']) },
              ]}
            />
            {list.items.length === 0 ? (
              <Empty title="No images yet. Builds are not pushed to the registry yet, so each machine keeps the images it builds." />
            ) : (
              <Table
                caption="Scans"
                columns={cols}
                rows={list.items}
                rowKey={(i) => i.id}
                fold="lines"
                action={{
                  label: 'Open',
                  name: (i) => `${imageName(i)} ${shortKey(i.key)}`,
                  to: (i) => `/pool/configuration/registry/${i.id}`,
                }}
              />
            )}
          </Pane>
        );
      }}
    </Load>
  );
}
