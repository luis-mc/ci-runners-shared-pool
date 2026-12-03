// CRSP511 wave 3: the pool area's own answers on top of protoApi (owned by the pool route port, so the agents edit
// disjoint files). The prototype's machines, as the console's machine list and machine page read them: the pool size,
// the facts, the uptime and the pool size check of the machine the prototype shows (build-linux-02).
import { readFileSync } from 'node:fs';
import type { Call, Mock } from '../e2e/tests/web-console/fixtures';
import { machine as baseMachine } from '../e2e/tests/web-console/fixtures';

const proto = JSON.parse(readFileSync(new URL('./proto-data.json', import.meta.url), 'utf8'));
const NOW = Date.parse('2026-11-29T14:32:00Z');
const iso = (ms: number) => new Date(ms).toISOString();
const at = (s: string) => Date.parse(`${s.replace(' ', 'T')}${s.length > 16 ? '' : ':00'}Z`);
const GIB = 2 ** 30;
const ARCH: Record<string, string> = { amd64: 'x64', arm64: 'arm64' };
const OS: Record<string, string> = { mac: 'macos', macos: 'macos', windows: 'windows', linux: 'linux' };
const AGENT = proto.machinePage.sections[0].blocks[0].rows.find((r: string[]) => r[0] === 'Agent')[1];

const richMachines = proto.machines.map((m: any) => {
  const offline = m.state === 'offline';
  const drained = m.state === 'drained';
  return baseMachine({
    id: m.id,
    name: m.name,
    os: OS[m.os] ?? m.os,
    arch: ARCH[m.arch] ?? m.arch,
    online: !offline,
    state: drained ? 'drained' : 'active',
    taking: drained
      ? { taking_jobs: false, reason: 'stopped' }
      : m.overBudget || m.state === 'busy'
        ? { taking_jobs: false, reason: 'busy' }
        : { taking_jobs: !offline },
    slots_used: m.slotsUsed,
    load: { memory_pct: m.load, cpu_pct: m.load, memory_known: true, cpu_known: true, sampled_at: iso(NOW), stale: false },
    settings: {
      ...baseMachine().settings,
      job_slots: m.slotsTotal,
      budget_memory_pct: m.memoryBudget,
      budget_cpu_pct: m.loadBudget,
      ...(m.pool ? { pool_cpus: m.pool.cpus, pool_memory_gib: m.pool.memoryGib } : {}),
      allowed_backends: ['docker', 'native'],
      gate_max_wait_minutes: 2,
      disk_floor_gib: 50,
    },
    facts: {
      cpu_model: m.cpu,
      cores: m.cores,
      memory_bytes: m.memoryGb * GIB,
      agent_version: AGENT,
      disk_free_bytes: 412 * GIB,
    },
    policy: { battery_known: true, on_battery: false, disk_floor_gib: 50 },
    backends: [
      { name: 'docker', present: true, usable: true, allowed: true, version: '27.3.1' },
      { name: 'native', present: true, usable: true, allowed: true, version: 'Not needed on Linux' },
      { name: 'vm', present: false, usable: false, allowed: false, version: 'Not usable here.' },
    ],
    last_seen_at: iso(at(m.lastSeen)),
    running_jobs: [],
  });
});

const WHY: Record<string, string> = {
  'Busy: the load was over the budget': 'busy',
  'Stopped from the console': 'stopped',
  'No sign of life for 30 seconds': 'heartbeat_lost',
  'Free disk space is low': 'disk_low',
  'The controller was not running': 'controller_stopped',
  'The mode is Paused': 'mode_paused',
  "Its clock was ahead of the controller's": 'clock_skew',
};
const tiles = proto.machinePage.sections[1].blocks[0].tiles;
const table = proto.machinePage.sections[1].blocks[2].rows as string[][];
const num = (s: string) => Number(s);
const SPAN = { '24h': 86400, '7d': 7 * 86400, '30d': 30 * 86400 } as const;
const uptime = (id: string) => ({
  machine_id: id,
  watched: true,
  since: '2026-10-01T08:00:00Z',
  windows: (['24h', '7d', '30d'] as const).map((w, i) => ({
    window: w,
    covered_seconds: SPAN[w],
    online_seconds: SPAN[w],
    taking_seconds: SPAN[w],
    uptime_pct: num(tiles[i].value),
    taking_pct: num(/([\d.]+)%/.exec(tiles[i].note)![1]!),
  })),
  periods: table.map((r, i) => {
    const start = at(r[0]!);
    const next = i === 0 ? undefined : at(table[i - 1]![0]!);
    const mins = /^(?:(\d+) h )?(?:(\d+) min)?(?: ?(\d+) s)?$/.exec(r[1]!);
    const len = r[1] === 'Now' ? undefined : ((+(mins?.[1] ?? 0) * 60 + +(mins?.[2] ?? 0)) * 60 + +(mins?.[3] ?? 0)) * 1000;
    void next;
    return {
      started_at: iso(start),
      ...(len === undefined ? {} : { ended_at: iso(start + len) }),
      offline: r[2] === 'Offline',
      reason: WHY[r[3]!] ?? 'unknown',
    };
  }),
});

const poolSizeCheck = (cur: any) => ({
  known: true,
  ok: true,
  needs_shrink_confirm: false,
  nearest: [],
  total_gib: 32,
  used_outside_gib: 4,
  memory_budget_gib: 24,
  room_gib: 28,
  cpu_budget: 6,
  basis: 'measured',
  host_p95_gib: 4,
  measured_room_gib: 28,
  preset_room_gib: 28,
  safety_margin_gib: 1,
  recommended_half: { memory_gib: 14, cpus: 3 },
  recommended_three_quarters: { memory_gib: 21, cpus: 4 },
  current_memory_gib: cur?.pool_memory_gib ?? 0,
  current_cpus: cur?.pool_cpus ?? 0,
});

export function poolApi(mock: Mock): Mock {
  return mock
    .on('GET', '/api/v1/machines', { items: richMachines })
    .on('GET', '/api/v1/machines/:id', (_c: Call, p: Record<string, string>) =>
      richMachines.find((m: any) => m.id === p.id) ?? richMachines[0],
    )
    .on('GET', '/api/v1/machines/:id/uptime', (_c: Call, p: Record<string, string>) => uptime(p.id!))
    .on('POST', '/api/v1/machines/:id/pool-size-check', (_c: Call, p: Record<string, string>) =>
      poolSizeCheck(richMachines.find((m: any) => m.id === p.id)?.settings),
    );
}
