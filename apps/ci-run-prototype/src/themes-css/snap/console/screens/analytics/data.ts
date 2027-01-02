// CRSP746: the reads of the Analytics pages. Every page reads the controller (never sample data) and sends the one
// Analytics range as `days`.
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useVersion } from '../../live/LiveProvider';
import type { RangeDays } from './range';

export function useTrends(days: RangeDays) {
  const client = useClient();
  return useLoad(
    () => unwrap(client.GET('/api/v1/insights/trends', { params: { query: { days } } })),
    [client, days],
  );
}

export function useCauses(days: RangeDays) {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/insights/failure-causes', { params: { query: { days } } }),
      ),
    [client, days],
  );
}

export function useWaits(days: RangeDays, group: 'os_arch' | 'label') {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/insights/waits', { params: { query: { days, group } } }),
      ),
    [client, days, group],
  );
}

export function useMachineList() {
  const client = useClient();
  const v = useVersion('machines');
  return useLoad(() => unwrap(client.GET('/api/v1/machines')), [client], [v]);
}

/** `bucket: 'hour'` (24 h only, CRSP761) asks for 24 hourly points; left out, a point is a day. */
export function useJobStats(days: RangeDays, bucket?: 'hour') {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/jobs/stats', {
          params: { query: { days, ...(bucket === undefined ? {} : { bucket }) } },
        }),
      ),
    [client, days, bucket],
  );
}

export function useSavings(days: RangeDays) {
  const client = useClient();
  return useLoad(
    () => unwrap(client.GET('/api/v1/savings', { params: { query: { days } } })),
    [client, days],
  );
}

export function useElsewhere(days: RangeDays) {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(client.GET('/api/v1/insights/elsewhere', { params: { query: { days } } })),
    [client, days],
  );
}

export function useWorkflowFailures(days: RangeDays) {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/insights/workflow-failures', { params: { query: { days } } }),
      ),
    [client, days],
  );
}

/** The jobs waiting for a runner now; it follows the live jobs events. */
export function useWaitingNow() {
  const client = useClient();
  const v = useVersion('jobs');
  return useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/jobs', {
          params: { query: { state: 'queued', limit: 1 } },
          signal,
        }),
      ).then((p) => p.total ?? p.items.length),
    [client],
    [v],
  );
}
