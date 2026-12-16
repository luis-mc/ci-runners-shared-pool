// LOOK393 (owner D712): making persistent runners on a machine, for the Add form of the Runners tab and for Add a machine. One plan
// (the plan of runners R5.1: one add_runner step for each runner), applied and read until it ends.
import type { ApiClient } from '@snap/contract';
import { TIMING } from '../../timing';
import { unwrap, type Schemas } from '../../api/api';
import { needsYes, type Plan } from '../repositories/plans';
import type { SizeName } from '../runnermodel/words';

export interface KeptRequest {
  os: Schemas['OS'];
  machineId: string;
  count: number;
  size: SizeName;
  labels?: readonly string[];
}

/**
 * Plans, applies and reads the plan until it ends. `sleep` is the page's (it ends the wait when the page goes away, then this
 * returns undefined). `onPlan` sees every read, so the page can show "Adding runner 2 of 3".
 */
export async function makeKeptRunners(
  client: ApiClient,
  req: KeptRequest,
  sleep: (ms: number) => Promise<boolean>,
  onPlan: (p: Plan) => void,
): Promise<Plan | undefined> {
  // The size is not in the contract types yet (LOOK393), so the body is built apart and handed over as the contract's own type.
  const body = {
    os: req.os,
    kind: 'persistent',
    machine_id: req.machineId,
    count: req.count,
    keep_dependencies: true,
    ...(req.labels && req.labels.length > 0 ? { labels: [...req.labels] } : {}),
    size: req.size,
  } as Schemas['PlanRunnersRequest'];
  let p = await unwrap(client.POST('/api/v1/runner-plans', { body }));
  if (p.steps.length === 0) return p;
  onPlan(p);
  p = await unwrap(
    client.POST('/api/v1/runner-plans/{planId}/apply', {
      params: { path: { planId: p.id } },
      body: { approved_steps: needsYes(p) },
    }),
  );
  onPlan(p);
  while (p.state === 'applying' || p.state === 'planned') {
    if (!(await sleep(TIMING.planPollMs))) return undefined;
    p = await unwrap(
      client.GET('/api/v1/runner-plans/{planId}', { params: { path: { planId: p.id } } }),
    );
    onPlan(p);
  }
  return p;
}
