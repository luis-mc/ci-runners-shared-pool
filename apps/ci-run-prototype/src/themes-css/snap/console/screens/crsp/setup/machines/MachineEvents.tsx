// LOOK385 (owner D680): the Events tab of one machine: the audit rows that name this machine, newest first. Shared parts only;
// the words are in content.md ("Machine page tab words"). A new row shows without a reload (the audit stream).
import { DateTime, Pane, Table, Text, type Column } from '@snap/ui';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { Load } from '../../../common';
import { MACHINE_TAB_WORDS as W } from '../../../runnermodel/words';

type Event = Schemas['AuditEvent'];

const COLUMNS: Column<Event>[] = [
  { id: 'at', header: W.eventsWhen, cell: (e) => <DateTime value={e.at} />, sort: (e) => e.at, line: 2 },
  { id: 'what', header: W.eventsWhat, grow: 3, cell: (e) => e.sentence, line: 1, wrap: true },
];

export function MachineEvents({ machineId, name }: { machineId: string; name: string }) {
  const client = useClient();
  const v = useVersion('audit');
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/audit', { params: { query: { kind: 'all', limit: 100 } } })),
    [client, v],
  );
  return (
    <Pane title={W.eventsTitle}>
      <Load result={result} what="the events" reload={reload}>
        {(page) => {
          const rows = page.items.filter((e) => e.target_id === machineId);
          return rows.length === 0 ? (
            <Text>{W.eventsEmpty}</Text>
          ) : (
            <Table<Event>
              caption={W.eventsCaption(name)}
              columns={COLUMNS}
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
