// LOOK177: the head of the machine page: crumbs, title, one lead by state and the line that switches to another
// machine (prototype `MachineScreen`). Q-M1: the crumbs read Machines > name.
import type { ReactNode } from 'react';
import { machinePath } from '../../crsp/common/paths';
import { PageHeader, Strong, Text, TextLink, formatTime } from '@crsp/ui';
import type { Schemas } from '../../../api/api';
import { useMachines } from '../../../api/machines';
import { OS_NAME } from '../machineHealth';
import { leadOf, switchLine } from './machineView';

type Machine = Schemas['Machine'];

/** Q-M8: "expected back" only for a restart or update the controller planned (it has a deadline); never a guess. */
function plannedBack(m: Machine): string | undefined {
  const c = m.pending_change;
  return !m.online && c?.deadline_at ? formatTime(c.deadline_at) : undefined;
}

/** `action` is the page's menu at the end of the title row (LOOK430: Restart the agent, Remove from the pool). LOOK387 (owner, 15 Dec):
 * the Setup machine page shows no switch line (`switcher={false}`). */
export function MachineHead({
  m,
  switcher = true,
  action,
}: {
  m: Machine;
  switcher?: boolean;
  action?: ReactNode;
}) {
  const machines = useMachines();
  const others =
    machines.result.state === 'ready' || machines.result.state === 'failed'
      ? (machines.result.data?.items ?? [])
      : [];
  const host = m.os_label ?? OS_NAME[m.os] ?? m.os;
  return (
    <>
      <PageHeader
        title={m.name}
        lead={leadOf(m, host, formatTime, plannedBack(m))}
        action={action}
      />
      {switcher && others.length > 1 ? (
        <Text>
          Machines:{' '}
          {switchLine(others, m.id).map((o, i) => (
            <span key={o.id}>
              {i ? ' · ' : ''}
              {o.current ? (
                <Strong>{o.name}</Strong>
              ) : (
                <TextLink to={machinePath(o.id)}>{o.name}</TextLink>
              )}
              {o.note}
            </span>
          ))}
        </Text>
      ) : null}
    </>
  );
}
