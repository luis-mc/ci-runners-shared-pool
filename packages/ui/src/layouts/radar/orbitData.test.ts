import { describe, expect, it } from 'vitest';
import {
  GATES,
  GATE_R,
  buildOrbit,
  describeNode,
  gateOfReason,
  jobAddress,
  layoutOrbit,
  openTarget,
  routeOf,
  stepOfJob,
  systemName,
} from './orbitData';
import { fixtureData } from './overviewFixture';

describe('gateOfReason', () => {
  const cases: [string | undefined, number][] = [
    ['no_runner_with_labels', 1],
    ['machine_drained', 2],
    ['paused', 2],
    ['on_battery', 2],
    ['load_over_budget', 3],
    ['load_not_measured', 3],
    ['over_memory', 3],
    ['reserved', 4],
    ['repository_parallel_limit', 5],
    ['free_slot', 6],
    ['unknown', 7],
    ['starting', 7],
    [undefined, 7],
  ];
  for (const [reason, gate] of cases)
    it(`${String(reason)} stops at gate ${gate}`, () => {
      expect(gateOfReason(reason)).toBe(gate);
    });
});

describe('stepOfJob', () => {
  it('puts a job in the step of its wait', () => {
    expect(stepOfJob({ state: 'running' })).toBe('running');
    expect(stepOfJob({ state: 'running', started_at: '2026-11-29T14:00:00Z' })).toBe(
      'running',
    );
    expect(stepOfJob({ state: 'running', started_at: undefined })).toBe('starting');
    expect(stepOfJob({ state: 'queued' })).toBe('queued');
    expect(stepOfJob({ state: 'queued', wait_reason: 'no_runner_with_labels' })).toBe(
      'finding',
    );
    expect(stepOfJob({ state: 'queued', wait_reason: 'machine_drained' })).toBe(
      'finding',
    );
    expect(stepOfJob({ state: 'queued', wait_reason: 'free_slot' })).toBe('room');
    expect(stepOfJob({ state: 'queued', wait_reason: 'starting' })).toBe('starting');
  });
});

describe('buildOrbit', () => {
  const model = buildOrbit(fixtureData());
  it('makes one system for each OS and architecture, sorted by name', () => {
    expect(model.systems.map((s) => s.name)).toEqual([
      'Linux amd64',
      'Windows amd64',
      'macOS arm64',
    ]);
    expect(systemName({ os: 'darwin', arch: 'arm64' })).toBe('macOS arm64');
  });
  it('makes one repository for each repository of a job, sorted by name', () => {
    expect(model.repos.map((r) => r.name)).toEqual([
      'octo/api',
      'octo/app',
      'octo/infra',
      'octo/mobile',
    ]);
  });
  it('fills the slot cells of a machine with its running jobs, oldest first', () => {
    const m = model.machines.find((x) => x.rawId === 'build-1');
    expect(m?.slots.map((s) => s.job)).toEqual(['job:1', 'job:2', null, null]);
    const b2 = model.machines.find((x) => x.rawId === 'build-2');
    expect(b2?.slots.map((s) => s.job)).toEqual(['job:3', null]);
    expect(
      model.machines.find((x) => x.rawId === 'mac-1')?.slots.every((s) => s.job === null),
    ).toBe(true);
  });
  it('puts each waiting job at the gate of its reason', () => {
    expect(model.stops[1]).toEqual(['job:4']);
    expect(model.stops[2]).toEqual(['job:8']);
    expect(model.stops[3]).toEqual(['job:6']);
    expect(model.stops[5]).toEqual(['job:7']);
    expect(model.stops[6]).toEqual(['job:5']);
    expect(model.stops[7]).toEqual(['job:9']);
    expect(model.stops[4]).toEqual([]);
  });
  it('says the state and the load of a machine', () => {
    const state = (id: string) => model.machines.find((m) => m.rawId === id)?.state;
    expect(state('build-1')).toBe('busy');
    expect(state('mac-1')).toBe('drained');
    expect(state('win-1')).toBe('offline');
    const b2 = model.machines.find((m) => m.rawId === 'build-2');
    expect(b2?.load).toBe(90);
    expect(b2?.over).toBe(true);
  });
});

describe('layoutOrbit', () => {
  const data = fixtureData();
  const model = buildOrbit(data);
  const layout = layoutOrbit(model);
  it('places a waiting job on the ring of its gate', () => {
    // LOOK320: steps 1 to 6 are rings; a job at step 7 (Starting) waits at the lip of a runner slot, not on a ring
    for (const t of layout.tokens.filter((x) => !x.docked && x.job.gate !== 7)) {
      const r = Math.hypot(t.at.x - layout.geo.cx, t.at.y - layout.geo.cy);
      expect(r).toBeCloseTo(GATE_R[t.job.gate ?? 7] * layout.geo.sx, 5);
    }
    expect(layout.tokens.filter((t) => !t.docked)).toHaveLength(6);
  });
  it('docks a running job in its slot cell', () => {
    const docked = layout.tokens.filter((t) => t.docked);
    expect(docked).toHaveLength(3);
    for (const t of docked) {
      const m = layout.machines.find((x) => x.slots.some((s) => s.slot.job === t.job.id));
      const s = m?.slots.find((x) => x.slot.job === t.job.id);
      expect(t.at).toEqual(s?.at);
    }
  });
  it('keeps a repository and a machine where they are when the state changes', () => {
    const later = fixtureData();
    const changed = buildOrbit({
      ...later,
      machines: later.machines.map((m) => ({ ...m, state: 'drained', online: true })),
      queued: later.queued.map((j) => ({ ...j, wait_reason: 'free_slot' })),
    });
    const after = layoutOrbit(changed);
    expect(after.repos.map((r) => r.at)).toEqual(layout.repos.map((r) => r.at));
    expect(after.machines.map((m) => m.at)).toEqual(layout.machines.map((m) => m.at));
  });
  it('gives a lane to each waiting job of a repository, at different angles', () => {
    const app = layout.tokens.filter((t) => t.job.repository === 'octo/app' && !t.docked);
    const angles = app.map((t) => Math.atan2(t.at.x - 500, 500 - t.at.y));
    expect(new Set(angles).size).toBe(app.length);
  });
  it('lights the path of a chosen job', () => {
    const r = routeOf(model, layout, 'job:5');
    expect(r.ids.has('repo:octo/app')).toBe(true);
    expect(r.lines).toHaveLength(1);
    expect(routeOf(model, layout, null).lines).toHaveLength(0);
  });
});

describe('words and targets of a node', () => {
  const model = buildOrbit(fixtureData());
  it('describes a job that no runner fits as a problem at gate 1', () => {
    const d = describeNode(model, 'job:4');
    expect(d?.tone).toBe('problem');
    expect(d?.gate).toBe(1);
    expect(d?.why).toContain('no runner with its labels');
  });
  it('leads a job whose run is not known to the Jobs timeline', () => {
    expect(jobAddress({ jobId: 4, runId: undefined })).toBe('/pool/timeline?show=jobs');
    expect(jobAddress({ jobId: 4, runId: 8 })).toBe('/runs/8/jobs/4');
  });
  it('leads a machine, a repository and a job to their pages', () => {
    expect(openTarget(model, 'machine:build-1')).toBe('/setup/pool/machines/build-1');
    expect(openTarget(model, 'job:4')).toBe('/runs/505/jobs/4');
    expect(openTarget(model, 'repo:octo/app')).toBe('/setup/repositories/octo/app');
    expect(openTarget(model, 'slot:build-1:1')).toBeNull();
  });
  it('knows seven gates', () => {
    expect(GATES).toHaveLength(7);
  });
});
