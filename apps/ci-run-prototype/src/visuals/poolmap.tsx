// LOOK120: Pool Map's visual: the pool rail (`layouts/poolmap/PoolRail`): the pool node on top, one node per machine on
// the rail with its state, its slots (shared `SlotRow`) and the jobs it holds or that wait for it, each a link.
import { Link } from 'react-router-dom';
import { SlotRow, Status } from '@crsp/ui';
import {
  PoolRail,
  type PoolRailNode,
} from '../../../../packages/ui/src/layouts/poolmap/PoolRail';
import type { LayoutVisual, VisualProps } from './types';

function PoolMapVisual({ pool, jobPath, machinePath }: VisualProps) {
  const running = pool.jobs.filter((j) => j.state === 'running');
  const waiting = pool.jobs.filter((j) => j.state === 'waiting');
  const nodes: PoolRailNode[] = pool.machines.map((m) => {
    const mine = running.filter((j) => j.machineId === m.id);
    return {
      key: m.id,
      name: (
        <Link className="ds-link" to={machinePath(m.id)}>
          {m.name}
        </Link>
      ),
      state: !m.online
        ? 'offline'
        : waiting.length
          ? 'busy, jobs wait'
          : m.used
            ? 'busy'
            : 'taking jobs',
      tone: !m.online ? 'problem' : waiting.length ? 'needs' : m.used ? 'note' : 'done',
      detail: (
        <>
          <SlotRow used={m.used} total={m.slots.length} />
          <br />
          <span className="p-machine-line">
            memory {m.memory}% of {m.memoryBudget}%, CPU {m.cpu}% of {m.cpuBudget}%
          </span>

          {[...mine, ...waiting].map((j) => (
            <span key={j.id}>
              <br />
              <Status
                kind={j.state === 'running' ? 'running' : 'waiting'}
                word={j.state}
              />{' '}
              <Link className="ds-link" to={jobPath(j.id)}>
                {j.name}
              </Link>{' '}
              {j.slot ? `slot ${j.slot}` : 'no slot yet'}
            </span>
          ))}
        </>
      ),
    };
  });
  return (
    <PoolRail
      label="The pool as a map"
      pool={
        <>
          <strong>Pool</strong>: {pool.machines.length} machine, {running.length} running,{' '}
          {waiting.length} waiting
        </>
      }
      nodes={nodes}
    />
  );
}

export const visual: LayoutVisual = {
  name: 'Pool map',
  path: 'map',
  lead: 'The pool on top, each machine on the rail under it with its slots and the jobs it holds or that wait for it.',
  Component: PoolMapVisual,
};
