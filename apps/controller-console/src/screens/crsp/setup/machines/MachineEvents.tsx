// LOOK430 (LOOK385, LOOK388): the audit rows that name this machine (paused, resumed, settings saved, runners added, restarted,
// joined), newest first, under the uptime on the Activity tab. One shared table part. A new audit row shows without a reload.
import { Pane, Table, Text, formatDateTime, type Column } from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { Load } from '../../../common';
import { MACHINE_TABS_WORDS as W } from './machineTabWords';

type Event = Schemas['AuditEvent'];

const columns: Column<Event>[] = [
  { id: 'at', header: W.eventsWhen, kind: 'fit', cell: (e) => formatDateTime(e.at) },
  { id: 'what', header: W.eventsWhat, grow: 3, cell: (e) => e.sentence },
  { id: 'who', header: W.eventsWho, cell: (e) => e.actor },
];

export function MachineEvents({ machineId, name }: { machineId: string; name: string }) {
  const client = useClient();
  const v = useVersion('audit');
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/audit', { params: { query: { kind: 'all', limit: 100 } } }),
      ),
    [client, v, machineId],
  );
  return (
    <Pane title={W.eventsTitle}>
      <Load result={result} what="the events" reload={reload}>
        {(audit) => {
          const rows = audit.items
            .filter((e) => e.target_id === machineId)
            .sort((a, b) => b.at.localeCompare(a.at));
          return rows.length === 0 ? (
            <Text>{W.eventsEmpty}</Text>
          ) : (
            <Table
              caption={W.eventsCaption(name)}
              columns={columns}
              rows={rows}
              rowKey={(e) => String(e.id)}
              rowLabel={(e) => e.sentence}
            />
          );
        }}
      </Load>
    </Pane>
  );
}
