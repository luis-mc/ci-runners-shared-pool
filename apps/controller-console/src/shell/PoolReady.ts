// How many runners can take a job now (CRSP665). The header says it next to the machines that are online, because a
// machine can be online while its container engine is down and none of its runners can run a job.
import { unwrap, useClient, type Schemas } from '../api/api';
import { useRefreshTick } from '../api/machines';
import { useLoad } from '../api/hooks';
import { useVersion } from '../live/LiveProvider';

type Runner = Pick<Schemas['Runner'], 'state' | 'removal'>;

export interface PoolReady {
  ready: number;
  total: number;
}

/** Runners that take or run a job are ready; a runner being removed is not counted at all. */
export function poolReady(runners: readonly Runner[]): PoolReady {
  const counted = runners.filter(
    (r) => r.state !== 'removing' && !(r.removal && r.removal.state !== 'done'),
  );
  return {
    ready: counted.filter((r) => r.state === 'idle' || r.state === 'busy').length,
    total: counted.length,
  };
}

export const READY_WORDS = {
  count: (p: PoolReady) =>
    `${p.ready} of ${p.total} ${p.total === 1 ? 'runner' : 'runners'} ready`,
  fix: 'See why',
} as const;

export function usePoolReady(): PoolReady | undefined {
  const client = useClient();
  const tick = useRefreshTick();
  const v = useVersion('runners');
  const { result } = useLoad(
    (signal) =>
      unwrap(client.GET('/api/v1/runners', { signal })).then((r) => poolReady(r.items)),
    [client, tick, v],
  );
  return result.state === 'ready' ? result.data : undefined;
}
