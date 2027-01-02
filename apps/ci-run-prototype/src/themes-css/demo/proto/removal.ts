// LOOK363 (owner D626): the fake controller side of "Remove a runner" as a wizard. The controller task CRSP810 adds the
// real removal plan; here a timer fixes the plan (one list of steps, n fixed from the start) and walks it, one step
// every STEP_MS. The record is kept in localStorage so a reload shows the same state (done after reload).
//
// Review switch (the wizard page and the runner page): `?removal=confirm|running|stopped|failed|done|done-after-reload`
// seeds that state for the runner of the address once, when the page loads.
import { REPOS } from '../../../data';
import type { Mock } from '../fixtures';
import { machineOf, runnerByApiId } from './build';

export type StepState = 'waiting' | 'running' | 'done' | 'failed' | 'skipped';
export interface RemovalStep {
  name: string;
  state: StepState;
  detail?: string;
  /** Prototype only: the target is already gone, the step ends done with "already gone". */
  gone?: boolean;
  /** Prototype only: this step fails when it runs (the review state "failed"). */
  fails?: string;
}
export type RemovalStatus = 'running' | 'stopped' | 'failed' | 'done';
interface Rec {
  status: RemovalStatus;
  steps: RemovalStep[];
  reason?: string;
  stop?: boolean;
  /** Prototype only: a held review state does not move on its own. */
  hold?: boolean;
}

const KEY = 'proto.removals';
const STEP_MS = 1600;

const load = (): Record<string, Rec> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Rec>;
  } catch {
    return {};
  }
};
let recs = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(recs));

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** What goes with a runner: its registrations (one per repository), the service of each, its files, its cache. */
function inventory(id: string) {
  const def = runnerByApiId(id);
  if (!def) return undefined;
  const h = hash(id);
  const n = 1 + (h % 3);
  const repos = Array.from(
    { length: n },
    (_, i) => REPOS[(h + i * 7) % REPOS.length] ?? 'octo/app',
  );
  const unique = [...new Set(repos)];
  return { def, id, repos: unique };
}

function planOf(id: string): RemovalStep[] {
  const inv = inventory(id);
  if (!inv) return [];
  const steps: RemovalStep[] = [{ name: 'Stop new jobs', state: 'waiting' }];
  inv.repos.forEach((repo, i) => {
    steps.push({ name: `Stop and delete the service for ${repo}`, state: 'waiting' });
    steps.push({
      name: `Unregister on GitHub from ${repo}`,
      state: 'waiting',
      ...(i === inv.repos.length - 1 && inv.repos.length > 1 ? { gone: true } : {}),
    });
  });
  steps.push({ name: 'Delete files', state: 'waiting' });
  steps.push({ name: 'Delete the record', state: 'waiting' });
  return steps;
}

const SERVICE = (os: string, repo: string, name: string) =>
  os === 'windows'
    ? `actions.runner.${repo.replace('/', '-')}.${name}`
    : `actions.runner.${repo.replace('/', '-')}.${name}.service`;

/** The reply of GET /runners/:id/removal: the plan, its state and what a removal takes away. */
function reply(id: string) {
  const inv = inventory(id);
  const rec = recs[id];
  if (!inv && !rec) return undefined;
  const steps = rec?.steps ?? planOf(id);
  const k = Math.min(
    steps.length,
    steps.filter((s) => s.state === 'done' || s.state === 'skipped').length +
      (rec && rec.status !== 'done' ? 1 : 0),
  );
  const m = inv ? machineOf(inv.def.machineId) : undefined;
  const os = m?.os ?? 'linux';
  const name = id;
  return {
    runner_id: id,
    name,
    machine_name: m?.name ?? '',
    os,
    status: rec?.status ?? 'confirm',
    stopping: rec?.stop === true && rec.status === 'running',
    registrations: (
      inv?.repos ??
      steps
        .filter((s) => s.name.startsWith('Unregister'))
        .map((s) => s.name.replace('Unregister on GitHub from ', ''))
    ).map((repository) => ({ repository, service: SERVICE(os, repository, name) })),
    files: {
      path:
        os === 'windows' ? `C:\\crsp\\runners\\${name}` : `/var/lib/crsp/runners/${name}`,
    },
    cache_bytes: 1_240_000_000 + (hash(id) % 900) * 1_000_000,
    steps: steps.map(({ name: n, state, detail }) => ({
      name: n,
      state,
      ...(detail ? { detail } : {}),
    })),
    total: steps.length,
    step: rec ? k : 0,
    ...(rec?.reason ? { reason: rec.reason } : {}),
  };
}

/** The runner of the API as the removal changes it: gone when done, 'removing' with its summary while it goes. */
export function removalOf(id: string): Rec | undefined {
  return recs[id];
}
export function removalSummary(id: string) {
  const r = recs[id];
  if (!r || r.status === 'done') return undefined;
  const k = Math.min(
    r.steps.length,
    r.steps.filter((s) => s.state === 'done' || s.state === 'skipped').length + 1,
  );
  return { status: r.status, step: k, total: r.steps.length };
}
export const isRemoved = (id: string) => recs[id]?.status === 'done';

function tick() {
  let changed = false;
  for (const rec of Object.values(recs)) {
    if (rec.status !== 'running' || (rec.hold && !rec.stop)) continue;
    const i = rec.steps.findIndex((s) => s.state === 'running');
    if (i >= 0) {
      const s = rec.steps[i] as RemovalStep;
      if (s.fails) {
        s.state = 'failed';
        s.detail = s.fails;
        rec.reason = s.fails;
        rec.status = 'failed';
        delete rec.stop;
        changed = true;
        continue;
      }
      s.state = 'done';
      if (s.gone) s.detail = 'already gone';
    }
    const next = rec.steps.findIndex((s) => s.state === 'waiting');
    if (next < 0) rec.status = 'done';
    else if (rec.stop) {
      rec.status = 'stopped';
      delete rec.stop;
    } else (rec.steps[next] as RemovalStep).state = 'running';
    changed = true;
  }
  if (changed) save();
}

function start(id: string) {
  const steps = planOf(id);
  if (steps.length === 0) return;
  (steps[0] as RemovalStep).state = 'running';
  recs[id] = { status: 'running', steps };
  save();
}
function resume(id: string) {
  const rec = recs[id];
  if (!rec) return;
  const i = rec.steps.findIndex((s) => s.state === 'failed' || s.state === 'waiting');
  if (i < 0) return;
  const s = rec.steps[i] as RemovalStep;
  s.state = 'running';
  delete s.detail;
  delete s.fails;
  delete rec.reason;
  delete rec.stop;
  delete rec.hold;
  rec.status = 'running';
  save();
}

/** `?removal=` on the address of the runner or its wizard: sets that state once, as the page loads. */
function seed() {
  const u = new URL(window.location.href);
  const which = u.searchParams.get('removal');
  const m = /\/pool\/runners\/([^/]+)/.exec(u.pathname);
  if (!which || !m) return;
  const id = decodeURIComponent(m[1] ?? '');
  const steps = planOf(id);
  if (steps.length === 0) return;
  const upTo = (n: number) =>
    steps.forEach((s, i) => {
      if (i < n) {
        s.state = 'done';
        if (s.gone) s.detail = 'already gone';
      }
    });
  if (which === 'confirm') delete recs[id];
  else if (which === 'running') {
    upTo(2);
    (steps[2] as RemovalStep).state = 'running';
    recs[id] = { status: 'running', steps, hold: true };
  } else if (which === 'stopped') {
    upTo(3);
    recs[id] = { status: 'stopped', steps };
  } else if (which === 'failed') {
    upTo(3);
    const reason =
      'GitHub did not accept the request: the token of crsp has no right to remove runners there. Give it the right, then retry.';
    (steps[3] as RemovalStep).state = 'failed';
    (steps[3] as RemovalStep).detail = reason;
    recs[id] = { status: 'failed', steps, reason };
  } else if (which === 'done' || which === 'done-after-reload') {
    upTo(steps.length);
    recs[id] = { status: 'done', steps };
  }
  save();
}

type Call = { query: URLSearchParams };
const notFound = { status: 404, error: { code: 'not_found', message: 'No such runner' } };

export function installRemoval(mock: Mock): void {
  seed();
  setInterval(tick, STEP_MS);
  const idOf = (p: Record<string, string>) => decodeURIComponent(p.id ?? '');
  mock
    .on(
      'GET',
      '/api/v1/runners/:id/removal',
      (_c: Call, p: Record<string, string>) => reply(idOf(p)) ?? notFound,
    )
    .on('POST', '/api/v1/runners/:id/removal', (_c: Call, p: Record<string, string>) => {
      const id = idOf(p);
      if (!recs[id]) start(id);
      return reply(id) ?? notFound;
    })
    .on(
      'POST',
      '/api/v1/runners/:id/removal/stop',
      (_c: Call, p: Record<string, string>) => {
        const id = idOf(p);
        const rec = recs[id];
        if (rec?.status === 'running') {
          rec.stop = true;
          save();
        }
        return reply(id) ?? notFound;
      },
    )
    .on(
      'POST',
      '/api/v1/runners/:id/removal/resume',
      (_c: Call, p: Record<string, string>) => {
        const id = idOf(p);
        resume(id);
        return reply(id) ?? notFound;
      },
    );
}
