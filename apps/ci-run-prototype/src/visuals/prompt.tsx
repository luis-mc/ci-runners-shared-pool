// LOOK120: the Prompt visual, "Session": the pool as shell output. The four counts as the layout's tiles, then one
// command block per machine (`crsp ps <machine>`) listing the jobs on its slots as tagged lines that open the Job screen.
// The parts are Prompt's own (`layouts/prompt/overview/parts`), imported by relative path; adopting this would need
// them exported from @crsp/ui.
import {
  Lnk,
  Out,
  Tag,
  Tiles,
  type TileSpec,
} from '../../../../packages/ui/src/layouts/prompt/overview/parts';
import type { SimJob } from '../pool';
import type { LayoutVisual, VisualProps } from './types';

const TONE: Record<SimJob['state'], 'ok' | 'info' | 'warn' | 'problem'> = {
  waiting: 'warn',
  running: 'info',
  passed: 'ok',
  failed: 'problem',
};
const WORD: Record<SimJob['state'], string> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'passed',
  failed: 'failed',
};

function Session({ pool, jobPath, machinePath }: VisualProps) {
  const n = (s: SimJob['state']) => pool.jobs.filter((j) => j.state === s).length;
  const tiles: TileSpec[] = [
    {
      id: 'running',
      tone: 'info',
      label: 'Running',
      value: String(n('running')),
      link: {
        label: 'Open the first running job',
        to: jobPath(pool.jobs.find((j) => j.state === 'running')?.id ?? 0),
      },
    },
    {
      id: 'waiting',
      tone: 'warn',
      label: 'Waiting',
      value: String(n('waiting')),
      link: { label: 'Open the queue', to: '/pool/now' },
    },
    {
      id: 'passed',
      tone: 'ok',
      label: 'Passed',
      value: String(n('passed')),
      link: { label: 'Open the runs', to: '/pool/now' },
    },
    {
      id: 'failed',
      tone: 'problem',
      label: 'Failed',
      value: String(n('failed')),
      link: { label: 'Open the runs', to: '/pool/now' },
    },
  ];
  const waiting = pool.jobs.filter((j) => j.state === 'waiting');
  return (
    <>
      <Out title="The pool" cli="crsp pool status">
        <Tiles tiles={tiles} big />
      </Out>
      {pool.machines.map((m) => {
        const jobs = pool.jobs.filter((j) => j.machineId === m.id);
        return (
          <Out
            key={m.id}
            title={`${m.name}  ${m.used} of ${m.slots.length} slots`}
            cli={`crsp ps ${m.name}`}
            count={jobs.length}
            bad={!m.online || jobs.some((j) => j.state === 'failed')}
          >
            <ul>
              {jobs.map((j) => (
                <li key={j.id}>
                  <Tag tone={TONE[j.state]}>{WORD[j.state]}</Tag>{' '}
                  <Lnk to={jobPath(j.id)} arrow={false}>
                    {j.name} #{j.runNumber}
                  </Lnk>{' '}
                  slot {j.slot ?? '-'} {j.line}
                </li>
              ))}
            </ul>
            <Lnk to={machinePath(m.id)} dim>
              Open {m.name}
            </Lnk>
          </Out>
        );
      })}
      {waiting.length > 0 ? (
        <Out
          title="Waiting for a slot"
          cli="crsp queue"
          count={waiting.length}
          tone="warn"
        >
          <ul>
            {waiting.map((j) => (
              <li key={j.id}>
                <Tag tone="warn">waiting</Tag>{' '}
                <Lnk to={jobPath(j.id)} arrow={false}>
                  {j.name} #{j.runNumber}
                </Lnk>{' '}
                {j.waitWhy ?? j.line}
              </li>
            ))}
          </ul>
        </Out>
      ) : null}
    </>
  );
}

export const visual: LayoutVisual = {
  name: 'Session',
  path: 'session',
  lead: 'The pool as shell output: the counts, then one command block per machine with its jobs as lines. Open a line for its job.',
  plain: undefined,
  Component: Session,
};
