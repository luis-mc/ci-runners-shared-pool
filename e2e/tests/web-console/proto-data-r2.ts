// LOOK128 (parity harness): the round 2 prototype's deterministic data (LOOK119 `d39fc0e8`, `apps/ci-run-prototype`)
// answered by the mocked controller, so a screenshot pair shows the same pool, settings, audit log, Doctor problems and
// Analytics series on both sides. `proto-data-r2.json` is written by `scripts/design/parity/dump-proto-data.mjs` (the
// prototype's `SETTING_DEFS`, initial audit log, Doctor problems per preset, seeded Analytics series, fleet and
// scenario); this file maps it to the controller's API shapes the way `proto-data.ts` does for the older data.
// No production code reads it. A page the console does not have yet makes no call here, so it shows as missing.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Mock } from './fixtures';

export type RangeId = '24h' | '7d' | '14d' | '30d' | '90d';

interface RWindow {
  from: number;
  to: number;
  state: 'offline' | 'draining';
  why: string;
}
interface RMachine {
  id: string;
  name: string;
  os: 'windows' | 'macos' | 'linux';
  arch: string;
  hardware: string;
  cores: number;
  memoryGb: number;
  slots: number;
  memoryBudget: number;
  cpuBudget: number;
  windows: RWindow[];
}
interface RProblem {
  id: string;
  /** 'failed', 'waiting', 'warn', or another kind the prototype adds. */
  kind: string;
  word: string;
  title: string;
  detail: string;
  fix: { label: string; audit?: string } | null;
  link: { to: string; label: string } | null;
  leftover: boolean;
  outside: { summary: string } | null;
}
interface RSuggestion {
  id: string;
  title: string;
  why: string;
  minutes: number;
  to?: { to: string; label: string };
}
interface RAnalytics {
  range: { id: RangeId; label: string; days: number; words: string };
  labels: string[];
  repoTrends: {
    repo: string;
    series: number[];
    now: number;
    change: number;
    flaky: number;
    runs: number;
  }[];
  waitBySystem: unknown[];
  failures: unknown;
  savings: unknown;
  suggestions: RSuggestion[];
  elsewhere: unknown[];
}
export interface ProtoR2 {
  source: string;
  defaultT: number;
  presets: { id: string; label: string; t: number; note: string }[];
  settings: {
    key: string;
    group: string;
    name: string;
    why: string;
    effect: string;
    field: Record<string, unknown>;
    value: string;
    shown: string;
  }[];
  audit: {
    id: string;
    at: string;
    who: string;
    kind: 'person' | 'machine';
    text: string;
    code: string;
  }[];
  doctor: Record<
    string,
    {
      t: number;
      problems: RProblem[];
      checks: { id: string; name: string; ok: boolean; fact: string }[];
    }
  >;
  analytics: Record<RangeId, RAnalytics>;
  fleet: RMachine[];
  scenario: {
    id: number;
    repo: string;
    title: string;
    jobs: { id: number; name: string; machine?: string }[];
  }[];
}

export const R2: ProtoR2 = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'proto-data-r2.json'),
    'utf8',
  ),
) as ProtoR2;

/** The prototype's day, `2026-11-29`; its clock `t` is seconds from the demo's start (07:53:32). */
const DAY = '2026-11-29';
const START = Date.parse(`${DAY}T07:53:32Z`);
export const atT = (t: number): string => new Date(START + t * 1000).toISOString();

/** "Today 08:02:10" and "Yesterday 22:10" as the instants the prototype means. */
const auditAt = (s: string): string => {
  const yesterday = s.startsWith('Yesterday ');
  const day = yesterday
    ? new Date(Date.parse(`${DAY}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
    : DAY;
  const time = s.replace(/^(Today|Yesterday) /, '');
  return `${day}T${time.length === 5 ? `${time}:00` : time}Z`;
};

/** The state of a fleet machine at second `t`, from its offline and draining windows. */
export function fleetState(m: RMachine, t: number): 'online' | 'draining' | 'offline' {
  const w = m.windows.find((x) => t >= x.from && t < x.to);
  return w ? w.state : 'online';
}

/** The prototype's five machines at the preset's clock, as the controller's `Machine`. */
export function protoFleet(t: number) {
  return R2.fleet.map((m) => {
    const state = fleetState(m, t);
    return {
      id: m.id,
      name: m.name,
      os: m.os,
      arch: m.arch,
      state: state === 'draining' ? 'drained' : 'active',
      online: state !== 'offline',
      accepting: state === 'online',
      taking: {
        taking_jobs: state === 'online',
        ...(state === 'draining' ? { reason: 'draining' } : {}),
      },
      is_controller: false,
      facts: {
        cpu_model: m.hardware,
        cores: m.cores,
        memory_bytes: m.memoryGb * 2 ** 30,
      },
      backends: [
        { name: 'docker', present: true, usable: true, allowed: true, version: '27' },
      ],
      settings: {
        budget_memory_pct: m.memoryBudget,
        budget_cpu_pct: m.cpuBudget,
        job_slots: m.slots,
        light_slots: m.slots,
        heavy_slots: 0,
        allowed_backends: ['docker'],
        drain_timeout_minutes: 30,
        windows_symlink_right: false,
      },
      load: { memory_known: false, cpu_known: false, stale: state === 'offline' },
      slots_used: 0,
      last_seen_at: atT(state === 'offline' ? Math.max(0, t - 60) : t),
      running_jobs: [],
    };
  });
}

const SEVERITY: Record<string, string> = {
  failed: 'fail',
  waiting: 'warn',
  warn: 'warn',
};

/** The Doctor problems of a preset as `GET /api/v1/doctor/findings`. */
export function protoFindings(preset: string) {
  const d = R2.doctor[preset] ?? R2.doctor.default;
  if (!d) return { items: [], last_run_at: atT(0) };
  return {
    items: d.problems.map((p) => ({
      check: p.id,
      subject: { kind: 'machine', id: p.id, name: p.title.split(' ')[0] ?? p.id },
      severity: SEVERITY[p.kind] ?? 'warn',
      title: p.title,
      detail: p.detail,
      fix: p.fix
        ? { text: p.fix.label, ...(p.link ? { link: p.link.to } : {}) }
        : p.outside
          ? { text: p.outside.summary }
          : // CRSP772: `fix` is required by the contract; a problem with no fix in the prototype says what it is.
            { text: p.title },
      needs_admin: false,
      milestone: 1,
      checked_at: atT(d.t),
    })),
    last_run_at: atT(d.t),
  };
}

/**
 * The initial audit log as `GET /api/v1/audit`: each row's sentence is the prototype's text, and `kind` follows owner
 * decision D196 (a machine's report and crsp's own work are `machine`, so the default view lists people only).
 */
export function protoAudit(kind?: string | null) {
  const items = R2.audit.map((a, i) => ({
    id: R2.audit.length - i,
    at: auditAt(a.at),
    actor: a.who,
    source: a.kind === 'machine' ? 'agent' : a.who === 'crsp' ? 'system' : 'web',
    kind:
      a.kind === 'machine' || a.who === 'crsp'
        ? ('machine' as const)
        : ('person' as const),
    action: a.code.split(' ')[0] ?? 'event',
    target_type: 'settings',
    target_id: a.id,
    summary: a.text,
    sentence: a.text,
    result: 'done',
  }));
  return { items: kind ? items.filter((i) => i.kind === kind) : items };
}

/** The Analytics series of a range as the jobs statistics the console draws (one point per label). */
export function protoStats(range: RangeId) {
  const a = R2.analytics[range];
  const n = a.labels.length;
  const total = a.repoTrends.reduce((s, r) => s + r.runs, 0);
  return {
    days: a.labels.map((label, i) => {
      const run =
        a.repoTrends.reduce((s, r) => s + (r.series[i] ?? 0), 0) /
        Math.max(1, a.repoTrends.length);
      return {
        day: label,
        jobs: Math.max(1, Math.round(total / Math.max(1, n))),
        failed: i % 7 === 3 ? 1 : 0,
        wait_p50: Math.round(run / 20),
        wait_p90: Math.round(run / 8),
        run_p50: Math.round(run),
        run_p90: Math.round(run * 1.4),
      };
    }),
    hours: [],
    forecast_points: [],
  };
}

/** The prototype's suggestions of a range as `GET /api/v1/insights/findings`. */
export function protoInsights(range: RangeId) {
  const items = R2.analytics[range].suggestions.map((s, i) => ({
    id: i + 1,
    kind: 'workflow.timeout',
    scope: 'repo',
    repository_id: 1,
    repository: 'luis-mc/moobable',
    area: 'workflows',
    title: s.title,
    fix: s.why,
    evidence: {},
    minutes_saved_week: s.minutes,
    first_seen: atT(-3000),
    last_seen: atT(0),
  }));
  return { items, total: items.length };
}

/** Layers the round 2 data on a mock: the fleet at the preset's clock, Doctor findings, audit log, settings, range. */
export function protoDataR2(
  mock: Mock,
  opts: { preset?: string; range?: RangeId } = {},
): Mock {
  const preset = opts.preset ?? 'default';
  const range = opts.range ?? '14d';
  const t = R2.doctor[preset]?.t ?? R2.defaultT;
  const fleet = protoFleet(t);
  mock.on('GET', '/api/v1/machines', { items: fleet });
  mock.on(
    'GET',
    '/api/v1/machines/:id',
    (_c: unknown, p: Record<string, string>) =>
      fleet.find((m) => m.id === p.id) ?? fleet[0],
  );
  mock.on('GET', '/api/v1/doctor/findings', protoFindings(preset));
  mock.on('GET', '/api/v1/audit', (c: { query: URLSearchParams }) =>
    protoAudit(c.query.get('kind')),
  );
  mock.on('GET', '/api/v1/jobs/stats', protoStats(range));
  mock.on('GET', '/api/v1/insights/findings', protoInsights(range));
  const num = (key: string) => Number(R2.settings.find((s) => s.key === key)?.value ?? 0);
  mock.on('GET', '/api/v1/settings/pool', {
    budget_memory_pct: num('memory'),
    budget_cpu_pct: num('cpu'),
    size_slots_from_machine: true,
    default_job_slots: 2,
    drain_timeout_minutes: 30,
  });
  return mock;
}
