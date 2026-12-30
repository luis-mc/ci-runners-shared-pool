// LOOK496: one rule for the Issues count: the Machines list, the machine page and its tab agree, a missing component counts.
import { describe, expect, it } from 'vitest';
import type { Schemas } from '../../../../api/api';
import { isSetupIssue } from '../../../doctor/areas';
import { issuesOfMachine, machineIssues } from './MachineIssues';

const machine = (id: string, usable: boolean): Schemas['Machine'] =>
  ({
    id,
    name: id,
    os: 'windows',
    online: true,
    state: 'active',
    agent_version: '1',
    backends: [
      {
        name: 'docker',
        present: usable,
        usable,
        allowed: true,
        reason: usable ? undefined : 'not installed',
      },
    ],
  }) as unknown as Schemas['Machine'];

describe('setup issue count', () => {
  const finding = (
    check: string,
    machineId: string,
    kind = 'machine',
    name = machineId,
  ) =>
    ({
      check,
      subject: { kind, id: kind === 'machine' ? machineId : name, name },
      severity: 'fail',
      title: check,
      finding_id: `${check}:${machineId}`,
    }) as unknown as Parameters<typeof machineIssues>[0] extends
      readonly (infer F)[] | undefined
      ? F
      : never;

  it('the list and the machine page agree: a finding of a machine or runner that is not among the machines counts nowhere (CRSP828)', () => {
    const ms = [machine('a', true), machine('b', true)];
    const rs = [
      { id: 'r1', name: 'r1', machine_id: 'a', managed: true, state: 'idle', labels: [] },
    ] as unknown as Schemas['Runner'][];
    const fs = [
      finding('machine.disk', 'a'),
      finding('machine.disk', 'zzz'),
      finding('runner.registered', 'a', 'runner', 'r1'),
      finding('runner.registered', 'a', 'runner', 'gone'),
    ];
    const all = machineIssues(fs, ms, rs);
    const sum = ms.reduce((n, m) => {
      const own = rs.filter((r) => r.machine_id === m.id);
      return n + issuesOfMachine(machineIssues(fs, [m], own), m, own).count;
    }, 0);
    expect(all.count).toBe(2);
    expect(sum).toBe(all.count);
  });

  it('lists one fault once: a repeated finding, and a component the engine finding names (CRSP828)', () => {
    const ms = [machine('a', false)];
    const all = machineIssues(
      [finding('machine.engine', 'a'), finding('machine.engine', 'a')],
      ms,
    );
    expect(all.findings).toHaveLength(1);
    expect(all.missing).toHaveLength(0);
    expect(all.count).toBe(1);
  });

  it('counts a missing component in the list, the machine page and its tab alike', () => {
    const ms = [machine('a', false), machine('b', true)];
    const all = machineIssues([], ms);
    expect(all.count).toBe(1);
    expect(issuesOfMachine(all, ms[0]!, []).count).toBe(1);
    expect(issuesOfMachine(all, ms[1]!, []).count).toBe(0);
  });

  it('never counts a component no runner rule needs: Not needed is not an issue (CRSP839, D826)', () => {
    const ms = [machine('a', false)];
    const off = new Map([['a', { linuxContainers: false, backends: [] as string[] }]]);
    expect(machineIssues([], ms, [], off).count).toBe(0);
    const on = new Map([['a', { linuxContainers: true, backends: [] as string[] }]]);
    const all = machineIssues([], ms, [], on);
    expect(all.count).toBe(1);
    expect(all.missing[0]?.state).toBe('missing');
  });

  it('is one rule for a runner finding: a machine or runner check that fails or warns', () => {
    expect(isSetupIssue({ severity: 'warn', check: 'runner.registered' })).toBe(true);
    expect(isSetupIssue({ severity: 'ok', check: 'runner.registered' })).toBe(false);
    expect(isSetupIssue({ severity: 'fail', check: 'repo.vars' })).toBe(false);
  });
});
