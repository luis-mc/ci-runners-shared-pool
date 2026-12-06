// Reads and changes of the insights API for the screens: every hook calls the controller, so a real pool never shows sample data.
import { useLoad, type Loaded } from '../../api/hooks';
import type { ApiClient } from '@crsp/contract';
import { unwrap, useClient, type Schemas } from '../../api/api';

type Hook<T> = { result: Loaded<T>; reload: () => void };
type S = Schemas;

export const useFindings = (
  repositoryId: number | undefined,
  state?: 'open' | 'resolved' | 'hidden',
): Hook<S['InsightFindingList']> => {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/insights/findings', {
          params: {
            query: {
              ...(repositoryId === undefined ? {} : { repository_id: repositoryId }),
              ...(state ? { state } : {}),
            },
          },
        }),
      ),
    [repositoryId, state],
  );
};

export const useFinding = (id: number): Hook<S['InsightFinding']> => {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/insights/findings/{findingId}', {
          params: { path: { findingId: id } },
        }),
      ),
    [id],
  );
};

export const useInsightSummary = (): Hook<S['InsightSummary']> => {
  const client = useClient();
  return useLoad(() => unwrap(client.GET('/api/v1/insights/summary')), []);
};

export const useDigests = (): Hook<S['InsightDigestList']> => {
  const client = useClient();
  return useLoad(() => unwrap(client.GET('/api/v1/insights/digests')), []);
};

export const usePoolSizing = (days: 7 | 14 | 30): Hook<S['PoolSizing']> => {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(client.GET('/api/v1/insights/pool-sizing', { params: { query: { days } } })),
    [days],
  );
};

export const useTests = (view: string): Hook<S['TestInsightList']> => {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/insights/tests', {
          params: {
            query: { view: view as 'slowest' | 'flaky' | 'duplicated' | 'no_assertions' },
          },
        }),
      ),
    [view],
  );
};

export const useGuardrails = (): Hook<S['GuardrailStatusList']> => {
  const client = useClient();
  return useLoad(() => unwrap(client.GET('/api/v1/insights/guardrails')), []);
};

export const useRunSavings = (runId: number): Hook<S['RunSavings']> => {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/runs/{runId}/savings', {
          params: { path: { runId: String(runId) } },
        }),
      ),
    [runId],
  );
};

/** CPU and memory of one job, with its measured peaks (OPS66). */
export function useJobResources(jobId: number): Hook<S['JobResources']> {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/jobs/{jobId}/resources', { params: { path: { jobId } } }),
      ),
    [jobId],
  );
}

export const useWorkflowChecks = (repositoryId: number): Hook<S['WorkflowCheckList']> => {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/workflow-checks', {
          params: { path: { repositoryId } },
        }),
      ),
    [repositoryId],
  );
};

/** The plan of a finding's setup change (nothing changes until it is started). */
export const planFor = (
  client: ApiClient,
  findingId: number,
): Promise<S['InsightPlan']> =>
  unwrap(
    client.POST('/api/v1/insights/findings/{findingId}/plans', {
      params: { path: { findingId } },
    }),
  );

/** Starts the plan; the answer is the plan as the controller holds it. */
export const startPlan = (
  client: ApiClient,
  plan: S['InsightPlan'],
): Promise<S['InsightPlan']> =>
  unwrap(
    client.POST('/api/v1/insights/plans/{planId}/start', {
      params: { path: { planId: plan.id } },
    }),
  );

/** Hides a finding for 7 days (owner decision D17); it comes back if it is still true. */
export const dismissFinding = (
  client: ApiClient,
  findingId: number,
): Promise<S['InsightFinding']> =>
  unwrap(
    client.POST('/api/v1/insights/findings/{findingId}/dismiss', {
      params: { path: { findingId } },
    }),
  );

/** The plan as the controller holds it now (the state of a change that is running). */
export const getPlan = (client: ApiClient, planId: string): Promise<S['InsightPlan']> =>
  unwrap(client.GET('/api/v1/insights/plans/{planId}', { params: { path: { planId } } }));

/** Shows a hidden finding again (P9). */
export const unhideFinding = (
  client: ApiClient,
  findingId: number,
): Promise<S['InsightFinding']> =>
  unwrap(
    client.POST('/api/v1/insights/findings/{findingId}/unhide', {
      params: { path: { findingId } },
    }),
  );
