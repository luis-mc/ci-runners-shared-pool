// The prototype's demo data (LOOK76 data.ts, dumped to proto-data.json) served by the e2e mocked controller, so the
// app and the prototype show the same jobs, machines and user in every screenshot pair.
import { readFileSync } from 'node:fs';

import type { Page } from '@playwright/test';
import type { Call, Mock } from '../e2e/tests/web-console/fixtures';
import { machine as baseMachine } from '../e2e/tests/web-console/fixtures';
import { poolApi } from './proto-fixture-pool';
import { setupApi } from './proto-fixture-setup';

export const proto = JSON.parse(readFileSync(new URL('./proto-data.json', import.meta.url), 'utf8'));
/** The prototype's "Data as of 2026-11-29 14:32", as the browser clock (UTC). */
export const NOW = Date.parse('2026-11-29T14:32:00Z');
const iso = (ms: number) => new Date(ms).toISOString();
const MON: Record<string, string> = { Nov: '11', Dec: '12' };
const at = (s: string) => {
  const [d, m, hm] = s.split(' ');
  return Date.parse(`2026-${MON[m!]}-${d!.padStart(2, '0')}T${hm}:00Z`);
};
const RESULT: Record<string, string> = {
  succeeded: 'success',
  failed: 'failure',
  timed_out: 'timed_out',
  lost: 'lost',
  cancelled: 'cancelled',
};
const WHY: Record<string, string> = Object.fromEntries(
  proto.jobsList.rows.map((r: { id: string; why: string | null }) => [r.id, r.why ?? '']),
);

// The prototype writes its Start words by hand ("since 14:29", "finished 04:14"); the app derives them from the times, so
// the times are set to the minute the prototype prints. A time after the clock is the day before.
const START: Record<string, number> = Object.fromEntries(
  proto.jobsList.rows.flatMap((r: { id: string; start: string }) => {
    const m = /(\d\d):(\d\d)$/.exec(r.start);
    if (!m || !/^(since|finished)/.test(r.start)) return [];
    let t = Date.parse(`2026-11-29T${m[1]}:${m[2]}:00Z`);
    if (t > NOW) t -= 86_400_000;
    return [[r.id, t]];
  }),
);

const machineId = (name: string | null) =>
  proto.machines.find((m: { name: string }) => m.name === name)?.id ?? null;

const ORDER: string[] = proto.jobsList.rows.map((r: { id: string }) => r.id);
export const apiJobs = proto.jobs.map((j: any, i: number) => {
  const queued = at(j.queuedAt);
  const id = 4120 - i;
  const waiting = j.state === 'queued' || j.state === 'reserved';
  const base = {
    id,
    repository: j.repository,
    repository_id: 1,
    run_id: j.runId,
    run_attempt: 1,
    github_job_id: id,
    workflow: j.workflow,
    job_name: j.name,
    labels: j.labels,
    branch: j.branch,
    head_sha: 'a1b2c3d4e5f6',
    trigger: 'push',
    node_id: j.name,
    created_at: iso(queued),
    queued_at: iso(queued),
  };
  if (waiting) {
    const eta = j.startsAt ? Date.parse(`2026-11-29T${j.startsAt}:00Z`) - NOW : null;
    return {
      ...base,
      state: 'queued',
      wait_reason: j.state === 'reserved' ? 'reserved' : (j.waitReason ?? 'free_slot'),
      wait_text: (WHY[`j-${id}`] ?? '').replace(/^No runner has the labels? (.*?)\. Check.*$/, '$1'),
      queue_position: j.queuePosition,
      ...(eta === null ? {} : { queue_eta: { p50: eta / 1000, lo: eta / 1000, hi: eta / 1000 } }),
    };
  }
  const runner = j.machine
    ? { runner: { name: `${j.machine}-1`, machine_id: machineId(j.machine), machine_name: j.machine }, machine_id: machineId(j.machine), runner_name: `${j.machine}-1` }
    : {};
  const started = queued + j.waited * 1000;
  if (j.state === 'running' || j.state === 'starting')
    return {
      ...base,
      ...runner,
      state: 'running',
      run_seconds: j.ran ?? 0,
      ...(j.state === 'starting' ? {} : { started_at: iso(START[j.id] ?? NOW - (j.ran ?? 0) * 1000) }),
    };
  return {
    ...base,
    ...runner,
    state: 'done',
    result: RESULT[j.state] ?? 'success',
    backend: 'docker',
    started_at: iso(START[j.id] !== undefined ? START[j.id]! - (j.ran ?? 0) * 1000 : started),
    completed_at: iso(START[j.id] ?? started + (j.ran ?? 0) * 1000),
    github_wait_seconds: j.waited,
    run_seconds: j.ran ?? 0,
  };
}).sort((a: any, b: any) => ORDER.indexOf(`j-${a.id}`) - ORDER.indexOf(`j-${b.id}`));

export const apiMachines = proto.machines.map((m: any) =>
  baseMachine({
    id: m.id,
    name: m.name,
    os: m.os === 'mac' ? 'darwin' : m.os,
    arch: m.arch === 'amd64' ? 'x64' : m.arch,
    online: m.state !== 'offline',
    state: m.state === 'drained' ? 'drained' : 'active',
    slots_used: m.slotsUsed,
    // The machine's own size (what the agent reported): the pool size the prototype shows in the card title.
    facts: m.pool
      ? { threads: m.pool.cpus, cores: m.pool.cpus, memory_bytes: m.pool.memoryGib * 1024 ** 3 }
      : undefined,
    // A machine that takes no jobs has no sample ("not known"), as the prototype shows.
    load:
      m.state === 'drained'
        ? undefined
        : { memory_pct: m.load, cpu_pct: m.load, memory_known: true, cpu_known: true, sampled_at: iso(NOW), stale: false },
    settings: { ...baseMachine().settings, job_slots: m.slotsTotal, budget_memory_pct: m.memoryBudget, budget_cpu_pct: m.loadBudget },
    last_seen_at: iso(Date.parse(`${m.lastSeen.replace(' ', 'T')}Z`)),
    running_jobs: [],
  }),
);

const runningJobs = apiJobs.filter((j: any) => j.state === 'running');
const queuedJobs = apiJobs.filter((j: any) => j.state === 'queued');

/** Answers the jobs, runs, machines and user with the prototype's data. */
export function protoApi(mock: Mock): Mock {
  return setupApi(poolApi(baseApi(mock)));
}

/** The overview data: jobs, runs, machines, user (owned by the overview port). */
function baseApi(mock: Mock): Mock {
  const page = (items: unknown[]) => ({ items, total: items.length, stale: { stale: false } });
  const pick = (call: Call) => {
    const s = call.query.get('state');
    return apiJobs.filter((j: any) => !s || j.state === s);
  };
  return mock
    .on('GET', '/api/v1/me', {
      user: { id: 1, login: proto.nav.user.login, role: proto.nav.user.role, added_at: '2026-11-01T10:00:00Z' },
      csrf: 'tok',
      github_signin: { state: 'active', expires_at: '2026-12-17T18:30:00Z' },
    })
    .on('GET', '/api/v1/me/preferences', {
      layout: process.env.LAYOUT ?? 'pulse',
      theme: 'bulletin-default',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    })
    .on('GET', '/api/v1/jobs', (call: Call) => page(pick(call)))
    .on('GET', '/api/v1/runs', () => page([]))
    .on('GET', '/api/v1/machines', { items: apiMachines })
    .on('GET', '/api/v1/savings', {
      range: 'today',
      from: '2026-11-29T00:00:00Z',
      to: iso(NOW),
      total: { key: 'total', jobs: 48, minutes: 1384, money: 11.07, public_minutes: 0 },
      by_repository: [],
      by_os: [],
      by_machine: [],
      not_priced: 0,
      note: '',
      source_url: '',
      copied_on: '2026-11-01',
      rates_changed: false,
    })
    .on('GET', '/api/v1/github/repositories', {
      items: proto.repositories.map((r: any, i: number) => ({
        id: i + 1,
        full_name: r.fullName,
        owner: r.fullName.split('/')[0],
        name: r.fullName.split('/')[1],
        installation_id: 1,
        visibility: 'private',
        pool_on: r.poolOn,
        user_is_github_admin: true,
        user_admin_known: true,
        variables: [],
        policy: {},
      })),
      stale: { stale: false },
    })
    .on('GET', '/api/v1/timeline', (call: Call) => timelinePage(call))
    .on('GET', '/api/v1/doctor/findings', {
      items: proto.findings.map((f: any) => doctorFinding(f)),
      last_run_at: iso(NOW - 60_000),
    })
    .on('GET', '/api/v1/insights/findings', {
      items: proto.suggestions.rows.map((r: any) => ({
        id: Number(String(r.id).slice(2)),
        kind: 'wait.hold',
        scope: 'repo',
        repository_id: 1,
        repository: r.repository,
        area: 'speed',
        title: r.title,
        fix: r.fix,
        evidence: {},
        minutes_saved_week: r.minutes,
        first_seen: iso(NOW - 86_400_000 * 3),
        last_seen: iso(NOW),
      })),
      total: proto.suggestions.rows.length,
    })
    .on('GET', '/api/v1/overview', {
      machines: apiMachines,
      queued_count: queuedJobs.length,
      queued: queuedJobs,
      running: runningJobs,
      last_event_id: '1',
    });
}

/** The live stream: one snapshot of the prototype's pool, then it stays open (test-only stand-in for EventSource),
 * so the console shows live updates as the prototype does. */
export async function liveEvents(page: Page): Promise<void> {
  const snap = { id: '1', type: 'snapshot', at: iso(NOW), snapshot: { machines: apiMachines, queued_count: queuedJobs.length, queued: queuedJobs, running: runningJobs, last_event_id: '1' } };
  await page.addInitScript((data: string) => {
    class FakeSource {
      onopen: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onmessage: ((e: unknown) => void) | null = null;
      private fns: Record<string, ((e: unknown) => void)[]> = {};
      constructor() {
        setTimeout(() => {
          this.onopen?.({});
          for (const f of this.fns.snapshot ?? []) f({ data, lastEventId: '1' });
        }, 0);
      }
      addEventListener(t: string, f: (e: unknown) => void) {
        (this.fns[t] ??= []).push(f);
      }
      close() {}
    }
    (window as unknown as { EventSource: unknown }).EventSource = FakeSource;
  }, JSON.stringify(snap));
}

// ---- Overview answers (CRSP511, the overview port) ------------------------------------------------------------

const sev: Record<string, string> = { problem: 'fail', 'needs-you': 'warn', note: 'info' };
/** A prototype finding as the controller's doctor finding: title, detail, the one fix button. */
function doctorFinding(f: any) {
  const machine = String(f.scope ?? '').startsWith('m-');
  return {
    check: machine ? 'machine.online' : 'workflow.labels',
    subject: { kind: machine ? 'machine' : 'repository', id: f.scope ?? '', name: f.title },
    severity: sev[f.severity],
    title: f.title,
    detail: f.text,
    fix: { text: f.fix, link: machine ? `/pool/machines/${f.scope}` : '/setup/pool' },
    needs_admin: false,
    milestone: 1,
    checked_at: iso(NOW - 60_000),
  };
}

/** The prototype's "Jobs over time": its spans (minutes from 11:32) as the controller's timeline bars. The window runs
 * 3 h before now to 3 h after (the prototype's 12:00 to 17:00 ticks). */
const TL = proto.overview.timeline;
const TL_START = NOW - TL.nowMinute * 60_000;
function timelinePage(_call: Call) {
  const rows: any[] = [];
  const bars: any[] = [];
  const t = (minute: number) => iso(TL_START + minute * 60_000);
  for (const m of TL.machines) {
    for (const slot of [...m.slots, m.waiting]) {
      const waiting = String(slot.id).endsWith(':waiting');
      rows.push({
        key: slot.id,
        machine_id: m.machineId,
        machine_name: m.name,
        ...(waiting ? {} : { slot: Number(String(slot.id).split(':')[1]) }),
        label: waiting ? `${m.name} waiting` : `${m.name} ${slot.label}`,
      });
      for (const s of slot.spans) {
        bars.push({
          id: s.id,
          job_id: Number(String(s.jobId).slice(2)),
          row_id: slot.id,
          state: s.state,
          label: s.label,
          repository: s.repository,
          start: t(s.start),
          ...(s.end === null ? {} : { end: t(s.end) }),
          ...(s.endLo === null ? {} : { end_lo: t(s.endLo) }),
          ...(s.endHi === null ? {} : { end_hi: t(s.endHi) }),
          ...(s.waitFrom === null ? {} : { wait_from: t(s.waitFrom) }),
          detail: `${s.glyph} ${s.label}`,
        });
      }
    }
  }
  return { now: iso(NOW), from: t(0), to: t(TL.windowMinutes), rows, bars, more_before: false };
}
