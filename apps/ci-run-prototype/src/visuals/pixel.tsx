// LOOK120: the Pixel visual, "Yard": a row per machine with its sprite, block meters and one bay per slot (a bot at work
// in a held bay, the free-bay sprite in an empty one), then the layout's own "Where the jobs are" board. The parts are
// Pixel's own (`layouts/pixel/overview`), imported by relative path; adopting this would need them exported from @crsp/ui.
import { Link } from 'react-router-dom';
import { PixelBoard } from '../../../../packages/ui/src/layouts/pixel/overview/Board';
import {
  BlockMeter,
  Bot,
  Panel,
  Sprite,
  StateCell,
  TextLink,
  type Look,
} from '../../../../packages/ui/src/layouts/pixel/overview/parts';
import type { SimJob, SimMachine } from '../pool';
import type { LayoutVisual, VisualProps } from './types';

function Bays({
  m,
  jobs,
  jobPath,
}: {
  m: SimMachine;
  jobs: readonly SimJob[];
  jobPath: (id: number) => string;
}) {
  return (
    <span
      className="px-bays"
      role="group"
      aria-label={`${m.name}: ${m.used} of ${m.slots.length}`}
    >
      {m.slots.map((s) => {
        const job = jobs.find((j) => j.id === s.jobId);
        const failed = job?.state === 'failed';
        return (
          <span
            key={s.n}
            className="px-bay"
            data-role={!m.online ? 'off' : job ? (failed ? 'problem' : 'ok') : 'off'}
          >
            {!m.online ? (
              <Sprite name="machine-off" size={3} />
            ) : job ? (
              <Link to={jobPath(job.id)} title={`${job.name}: ${job.line}`}>
                <Bot pose={failed ? 'problem' : 'work'} size={3} />
              </Link>
            ) : (
              <Sprite name="slot-free" size={3} />
            )}
          </span>
        );
      })}
    </span>
  );
}

function Yard({ pool, jobPath, machinePath }: VisualProps) {
  return (
    <Panel id="l120-yard" title="Yard" count={pool.machines.length}>
      <ul className="px-yard">
        {pool.machines.map((m) => {
          const over = m.cpu > m.cpuBudget;
          const failing = pool.jobs.some(
            (j) =>
              j.machineId === m.id &&
              j.state === 'failed' &&
              j.endedAt !== undefined &&
              pool.nowMs - j.endedAt < 120_000,
          );
          const look: Look = !m.online
            ? { pose: 'off', glyph: '○', role: 'off' }
            : over || failing
              ? { pose: 'problem', glyph: '✗', role: 'problem' }
              : m.used > 0
                ? { pose: 'work', glyph: '●', role: 'ok' }
                : { pose: 'idle', glyph: '·', role: 'muted' };
          const word = !m.online
            ? 'Offline'
            : over
              ? 'Over its CPU budget'
              : m.used > 0
                ? 'Running'
                : 'Idle';
          return (
            <li key={m.id} className="px-yard__row" data-role={look.role}>
              <span className="px-yard__sprite">
                <Sprite name={m.online ? 'machine' : 'machine-off'} size={4} />
              </span>
              <span className="px-yard__name">
                <strong>{m.name}</strong>
              </span>
              <span className="px-yard__state">
                <StateCell look={look} word={word} tint={over} />
              </span>
              <span className="px-yard__meters">
                <BlockMeter
                  label="CPU"
                  text={`${Math.round(m.cpu)}%`}
                  percent={m.cpu}
                  budget={m.cpuBudget}
                  over={over}
                />
                <BlockMeter
                  label="Memory"
                  text={`${Math.round(m.memory)}%`}
                  percent={m.memory}
                  budget={m.memoryBudget}
                />
              </span>
              <Bays m={m} jobs={pool.jobs} jobPath={jobPath} />
              <span className="px-yard__link">
                <TextLink to={machinePath(m.id)}>Open {m.name}</TextLink>
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function PixelYard(props: VisualProps) {
  const board = props.data.view?.board;
  return (
    <>
      <Yard {...props} />
      {board ? <PixelBoard board={board} /> : null}
    </>
  );
}

export const visual: LayoutVisual = {
  name: 'Yard',
  path: 'yard',
  lead: 'Each machine as a yard row: sprite, block meters and one bay per slot with a bot in the busy ones. Below, every job in the step it is in.',
  plain: undefined,
  Component: PixelYard,
};
