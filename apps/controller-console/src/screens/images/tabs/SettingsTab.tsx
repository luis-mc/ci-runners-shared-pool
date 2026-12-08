// The Settings tab of the Images page (CRSP768, prototype `SettingsTab`): where the registry runs (machine, folder,
// running or read-only), the weekly cleanup and the last 7 days. The folder, days and budgets are changed on the
// Retention tab, the mirror on the Mirror tab.
import {
  Code,
  FactGrid,
  Message,
  Pane,
  formatDate,
  formatDuration,
  formatNumber,
  formatSize,
} from '@crsp/ui';
import { unwrap, useClient } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useVersion } from '../../../live/LiveProvider';
import { Load } from '../../common';
import { cleanupWhen } from '../imagesWords';

export function SettingsTab() {
  const client = useClient();
  const v = useVersion('registry');
  const { result, reload } = useLoad(
    (signal) =>
      Promise.all([
        unwrap(client.GET('/api/v1/registry/overview', { signal })),
        unwrap(client.GET('/api/v1/registry/settings', { signal })),
      ]),
    [],
    [v],
  );
  return (
    <Load result={result} what="the registry settings" reload={reload}>
      {([o, s]) => (
        <>
          {!o.where.running ? (
            <Message tone="problem">
              {`The registry is not running. ${o.where.why_not ?? 'Machines build their images themselves until it runs.'}`}
            </Message>
          ) : null}
          <Pane title="Where it runs">
            <FactGrid
              dense
              items={[
                { name: 'Machine', value: `${o.where.host}, the controller` },
                { name: 'Folder', value: <Code>{s.folder}</Code> },
                ...(s.folder_pending
                  ? [{ name: 'New folder', value: <Code>{s.folder_pending}</Code> }]
                  : []),
                {
                  name: 'State',
                  value: !o.where.running
                    ? 'not running'
                    : o.where.read_only
                      ? 'read-only while it cleans up'
                      : 'running',
                },
                { name: 'Weekly cleanup', value: cleanupWhen(s) },
                ...(o.next_cleanup_at
                  ? [{ name: 'Next cleanup', value: formatDate(o.next_cleanup_at) }]
                  : []),
              ]}
            />
          </Pane>
          <Pane title="Last 7 days">
            <FactGrid
              dense
              items={[
                { name: 'Pulls', value: formatNumber(o.last_7_days.pulls) },
                {
                  name: 'Builds avoided',
                  value: formatNumber(o.last_7_days.builds_avoided),
                },
                {
                  name: 'Time saved',
                  value: formatDuration(o.last_7_days.saved_seconds),
                },
                {
                  name: 'Pulled from the internet',
                  value: formatSize(o.last_7_days.bytes_pulled),
                },
              ]}
            />
          </Pane>
        </>
      )}
    </Load>
  );
}
