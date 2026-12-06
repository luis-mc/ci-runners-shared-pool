// Now page, folded Machines pane (LOOK164): one plain line per machine, the fullest one named in the fold summary.
import { Pane, Stack, Text, TextLink, formatTime } from '@crsp/ui';
import type { Schemas } from '../../api/api';
import { NOW_WORDS, machinePath } from './nowWords';

type Machine = Schemas['Machine'];

const archWord = (m: Machine): string => (m.arch === 'arm64' ? 'arm64' : 'x64');
const osWord = (m: Machine): string => m.os_label ?? m.os;
const names = (ms: readonly Machine[]): string => ms.map((m) => m.name).join(', ');

export function machineLine(m: Machine): string {
  if (!m.online)
    return `offline since ${m.last_seen_at ? formatTime(m.last_seen_at) : 'a while ago'}, ${m.state_reason ?? 'the machine is not reachable'}.`;
  const load = m.load;
  const mem = load?.memory_known
    ? `${Math.round(load.memory_pct ?? 0)}%`
    : 'not measured';
  const cpu = load?.cpu_known ? `${Math.round(load.cpu_pct ?? 0)}%` : 'not measured';
  const drain = m.state === 'draining' || m.state === 'drained' ? 'draining, ' : '';
  return `${drain}memory ${mem} of ${m.settings.budget_memory_pct}%, CPU ${cpu} of ${m.settings.budget_cpu_pct}%, ${m.slots_used} of ${m.settings.job_slots} slots busy.`;
}

export function foldSummary(
  machines: readonly Machine[],
  takers: readonly Machine[],
  draining: readonly Machine[],
  offline: readonly Machine[],
): string {
  const fullest = [...takers]
    .filter((m) => m.load?.memory_known)
    .sort((a, b) => (b.load?.memory_pct ?? 0) - (a.load?.memory_pct ?? 0))[0];
  return `${takers.length} of ${machines.length} take jobs${draining.length ? `, ${names(draining)} draining` : ''}${offline.length ? `, ${names(offline)} offline` : ''}.${fullest ? ` Fullest: ${fullest.name}, memory ${Math.round(fullest.load?.memory_pct ?? 0)}% of ${fullest.settings.budget_memory_pct}%.` : ''}`;
}

export function NowMachinesFold({
  machines,
  takers,
  draining,
  offline,
}: {
  machines: readonly Machine[];
  takers: readonly Machine[];
  draining: readonly Machine[];
  offline: readonly Machine[];
}) {
  return (
    <Pane
      title={NOW_WORDS.machinesPane}
      count={machines.length}
      fold={{ summary: foldSummary(machines, takers, draining, offline) }}
    >
      <Stack gap="tight">
        {machines.map((m) => (
          <Text key={m.id}>
            <TextLink to={machinePath(m.id)}>{m.name}</TextLink> ({osWord(m)},{' '}
            {archWord(m)}): {machineLine(m)}
          </Text>
        ))}
      </Stack>
    </Pane>
  );
}
