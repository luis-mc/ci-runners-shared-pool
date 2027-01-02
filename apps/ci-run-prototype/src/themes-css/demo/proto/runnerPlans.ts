// LOOK383: the fake controller side of the runner plans Add runners uses (POST /api/v1/runner-plans, then apply, read and
// stop). A plan has one add_runner step for each runner asked for; once applied, one step finishes every 1.2 seconds.
// Mock data only: nothing is added to the pool.
import type { Mock } from '../fixtures';
import type { Schemas } from '../../snap/console/api/api';
import { addRunnerDemo, type SizeName } from './runnerState';

type Plan = Schemas['Plan'];
type Step = Schemas['PlanStep'];
interface Body {
  os?: string;
  machine_id?: string;
  count?: number;
  /** LOOK393: the size of the persistent runners and the labels they carry (not in the contract yet). */
  size?: string;
  labels?: string[];
}
const STEP_MS = 1200;
const made = new Map<
  string,
  {
    plan: Plan;
    started?: number;
    stopped?: boolean;
    machineId: string;
    size: SizeName;
    labels: string[];
    added: number;
  }
>();
let seq = 0;

function now(id: string): Plan | undefined {
  const rec = made.get(id);
  if (!rec) return undefined;
  if (rec.plan.state !== 'applying' || rec.started === undefined) return rec.plan;
  const elapsed = Date.now() - rec.started;
  const done = rec.stopped ? 0 : Math.floor(elapsed / STEP_MS);
  const steps: Step[] = rec.plan.steps.map((s, i): Step => {
    if (i < done) return { ...s, state: 'done' };
    if (i === done && !rec.stopped)
      return {
        ...s,
        state: 'running',
        detail: `Registering runner ${i + 1} with GitHub`,
      };
    return { ...s, state: 'planned' };
  });
  // LOOK393: each runner joins the machine as its step is done, so every list counts it from then on.
  const sure = Math.min(done, steps.length);
  while (rec.added < sure) {
    rec.added += 1;
    addRunnerDemo(rec.machineId, rec.size, rec.labels);
  }
  const finished = done >= steps.length;
  rec.plan = { ...rec.plan, state: finished ? 'done' : 'applying', steps };
  return rec.plan;
}

export function installRunnerPlans(mock: Mock): void {
  mock
    .on('POST', '/api/v1/runner-plans', (c: { body?: Body }) => {
      seq += 1;
      const id = `runp-look383-${seq}`;
      const count = Math.max(0, Number(c.body?.count ?? 1));
      const where = c.body?.machine_id ?? 'the machine';
      const plan: Plan = {
        id,
        area: 'runners',
        state: 'planned',
        created_at: new Date().toISOString(),
        created_by: 'luis',
        steps: Array.from({ length: count }, (_, i): Step => ({
          id: `s${i + 1}`,
          action: 'add_runner',
          text: `Add persistent ${c.body?.os ?? ''} runner ${i + 1} of ${count} on ${where}`.replace(
            '  ',
            ' ',
          ),
          target: where,
          needs_yes: false,
          state: 'planned',
        })),
      };
      const size = c.body?.size;
      made.set(id, {
        plan,
        machineId: c.body?.machine_id ?? '',
        size: size === 'small' || size === 'large' ? size : 'medium',
        labels: (c.body?.labels ?? []).filter((l) => l !== 'self-hosted'),
        added: 0,
      });
      return plan;
    })
    .on(
      'POST',
      '/api/v1/runner-plans/:id/apply',
      (_c: unknown, p: Record<string, string>) => {
        const rec = made.get(p.id ?? '');
        if (!rec)
          return { status: 404, error: { code: 'not_found', message: 'No such plan' } };
        rec.started = Date.now();
        rec.plan = { ...rec.plan, state: 'applying' };
        return now(p.id ?? '');
      },
    )
    .on(
      'GET',
      '/api/v1/runner-plans/:id',
      (_c: unknown, p: Record<string, string>) =>
        now(p.id ?? '') ?? {
          status: 404,
          error: { code: 'not_found', message: 'No such plan' },
        },
    )
    .on(
      'POST',
      '/api/v1/runner-plans/:id/stop',
      (_c: unknown, p: Record<string, string>) => {
        const rec = made.get(p.id ?? '');
        const cur = now(p.id ?? '');
        if (!rec || !cur || cur.state !== 'applying')
          return {
            status: 409,
            error: { code: 'conflict', message: 'The plan has ended.' },
          };
        rec.plan = {
          ...cur,
          state: 'stopped',
          steps: cur.steps.map((s): Step =>
            s.state === 'done' ? s : { ...s, state: 'skipped' },
          ),
        };
        return rec.plan;
      },
    );
}
