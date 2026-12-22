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
        reason: usable ? undefined : 'not installed',
      },
    ],
  }) as unknown as Schemas['Machine'];

describe('setup issue count', () => {
  it('counts a missing component in the list, the machine page and its tab alike', () => {
    const ms = [machine('a', false), machine('b', true)];
    const all = machineIssues([], ms);
    expect(all.count).toBe(1);
    expect(issuesOfMachine(all, ms[0]!, []).count).toBe(1);
    expect(issuesOfMachine(all, ms[1]!, []).count).toBe(0);
  });

  it('is one rule for a runner finding: a machine or runner check that fails or warns', () => {
    expect(isSetupIssue({ severity: 'warn', check: 'runner.registered' })).toBe(true);
    expect(isSetupIssue({ severity: 'ok', check: 'runner.registered' })).toBe(false);
    expect(isSetupIssue({ severity: 'fail', check: 'repo.vars' })).toBe(false);
  });
});
