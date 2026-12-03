// LOOK101: the pool's four counts as the Prompt draws them: one block, The pool, with the four tiles.
import { Out, Tiles, type TileSpec } from '../overview/parts';
import { OVERVIEW_WORDS as W, PROMPT_OVERVIEW_WORDS as P } from '../overview/words';

export interface PoolCountsData {
  readonly running: number;
  readonly starting: number;
  readonly queued: number;
  readonly noRunner: number;
}

export function PoolTiles({ counts }: { counts: PoolCountsData }) {
  const tiles: TileSpec[] = [
    {
      id: 'running',
      tone: 'ok',
      label: 'Running',
      value: String(counts.running),
      link: { label: W.tiles.running, to: '/pool/jobs?state=running' },
    },
    {
      id: 'starting',
      tone: 'info',
      label: 'Starting',
      value: String(counts.starting),
      link: { label: W.tiles.starting, to: '/pool/jobs?state=running' },
    },
    {
      id: 'queued',
      tone: 'warn',
      label: 'Queued',
      value: String(counts.queued),
      link: { label: W.tiles.queued, to: '/pool/queue' },
    },
    {
      id: 'no-runner',
      tone: 'problem',
      label: 'No runner fits',
      value: String(counts.noRunner),
      link: { label: W.tiles.noRunner, to: '/pool/queue' },
    },
  ];
  return (
    <Out title={P.pool} className="pov-out--tiles">
      <Tiles tiles={tiles} big />
    </Out>
  );
}
