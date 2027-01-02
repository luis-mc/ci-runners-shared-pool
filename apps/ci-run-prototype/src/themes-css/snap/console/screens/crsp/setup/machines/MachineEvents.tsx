// LOOK385 (owner D680), LOOK388 (owner 15 Dec, "are these not events too?"): the Events tab of one machine is its ONE timeline,
// newest first: the times it took no jobs (offline, or online and took no jobs, with Lasted and Why) and the audit rows that
// name this machine (paused, resumed, settings saved, runners added, restarted, joined). One shared table part
// (`TimelineTable`). Words are in content.md ("Machine page tab words"). A new audit row shows without a reload.
import { Pane, Text } from '@snap/ui';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { Load } from '../../../common';
import {
  TimelineTable,
  periodRows,
  type TimelineRow,
} from '../../../machines/MachineUptime';
import { MACHINE_TAB_WORDS as W } from '../../../runnermodel/words';

type Event = Schemas['AuditEvent'];

const actionRow = (e: Event): TimelineRow => ({
  key: `a-${e.id}`,
  at: e.at,
  what: e.sentence,
  lasted: '',
  why: e.actor,
});

export function MachineEvents({ machineId, name }: { machineId: string; name: string }) {
  const client = useClient();
  const v = useVersion('audit');
  const vm = useVersion('machines');
  const { result, reload } = useLoad(async () => {
    const [audit, up] = await Promise.all([
      unwrap(
        client.GET('/api/v1/audit', { params: { query: { kind: 'all', limit: 100 } } }),
      ),
      unwrap(
        client.GET('/api/v1/machines/{machineId}/uptime', {
          params: { path: { machineId } },
        }),
      ),
    ]);
    return { audit, up };
  }, [client, v, vm, machineId]);
  return (
    <Pane title={W.eventsTitle}>
      <Load result={result} what="the events" reload={reload}>
        {({ audit, up }) => {
          const rows = [
            ...periodRows(up.periods),
            ...audit.items.filter((e) => e.target_id === machineId).map(actionRow),
          ].sort((a, b) => b.at.localeCompare(a.at));
          return rows.length === 0 ? (
            <Text>{W.eventsEmpty}</Text>
          ) : (
            <>
              <Text>{W.eventsNote}</Text>
              <TimelineTable caption={W.eventsCaption(name)} rows={rows} />
            </>
          );
        }}
      </Load>
    </Pane>
  );
}
