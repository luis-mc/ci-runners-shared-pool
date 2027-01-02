// CRSP848: the Git and runner app rows of the Components tab come from the health report; an update never counts as "not ready".
import { describe, expect, it } from 'vitest';
import { componentsOf, wantedOf } from './MachineComponents';

const m = { os: 'linux' as const, backends: [], agent_version: '0.1.121' };

describe('componentsOf, updates', () => {
  it('adds a row per program the agent found, up to date or with an update', () => {
    const list = componentsOf(m, undefined, [
      {
        name: 'git',
        installed_version: '2.52.0',
        latest_version: '2.52.0',
        update_available: false,
      },
      {
        name: 'runner_app',
        installed_version: '2.329.0',
        latest_version: '2.330.0',
        update_available: true,
      },
    ]);
    const by = Object.fromEntries(list.map((c) => [c.id, c]));
    expect(by.git).toMatchObject({ name: 'Git', state: 'current', version: '2.52.0' });
    expect(by.runner_app).toMatchObject({
      name: 'Runner app',
      state: 'outdated',
      version: '2.329.0',
      why: 'Version 2.330.0 is out.',
    });
    expect(wantedOf(list)).toEqual([]);
  });

  it('leaves out a program with no installed version, and an unknown newest version offers nothing', () => {
    const list = componentsOf(m, undefined, [
      { name: 'git', latest_version: '2.52.0', update_available: false },
      {
        name: 'runner_app',
        installed_version: '2.329.0',
        latest_version: null,
        update_available: false,
      },
    ]);
    expect(list.map((c) => c.id)).toEqual(['agent', 'runner_app']);
    expect(list.find((c) => c.id === 'runner_app')).toMatchObject({ state: 'current' });
    expect(list.find((c) => c.id === 'runner_app')?.why).toBeUndefined();
  });

  it('a Git from the distribution that has nothing newer says where it comes from (CRSP937)', () => {
    const list = componentsOf(m, undefined, [
      {
        name: 'git',
        installed_version: '2.47.3',
        latest_version: '2.47.3',
        update_available: false,
        from_distribution: true,
      },
    ]);
    expect(list.find((c) => c.id === 'git')).toMatchObject({
      state: 'current',
      why: "Git comes from this machine's distribution: 2.47.3 is the newest it offers.",
    });
    expect(wantedOf(list)).toEqual([]);
  });

  it('adds no row without a health report', () => {
    expect(componentsOf(m).map((c) => c.id)).toEqual(['agent']);
  });
});
