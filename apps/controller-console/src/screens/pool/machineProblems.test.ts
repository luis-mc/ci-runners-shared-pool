import { describe, expect, it } from 'vitest';
import { machine } from '../../testing/mock';
import {
  machineKind,
  machineProblem,
  machinesLead,
  machineWord,
  percentWords,
  sortMachines,
} from './machineProblems';

describe('machineProblems (LOOK168)', () => {
  it('names offline, draining and the controller problem, and nothing for a fine machine', () => {
    expect(machineProblem(machine())).toBeUndefined();
    expect(machineProblem(machine({ online: false }))?.reason).toBe(
      'Offline: no heartbeat.',
    );
    expect(
      machineProblem(machine({ state: 'draining', state_reason: 'owner drained it.' }))
        ?.reason,
    ).toBe('Draining: owner drained it.');
    expect(
      machineProblem(machine({ problem: { kind: 'disk', reason: 'Disk is full.' } }))
        ?.reason,
    ).toBe('Disk is full.');
  });

  it('words the state and the kind', () => {
    expect(machineWord(machine())).toBe('online');
    expect(machineWord(machine({ problem: { kind: 'other', reason: 'x' } }))).toBe(
      'needs a look',
    );
    expect(machineKind(machine({ online: false }))).toBe('failed');
    expect(machineWord(machine({ state: 'drained' }))).toBe('stopped');
  });

  it('puts offline, then problems, then draining, then the rest', () => {
    const list = [
      machine({ id: 'a', name: 'a' }),
      machine({ id: 'b', name: 'b', state: 'draining' }),
      machine({ id: 'c', name: 'c', problem: { kind: 'docker', reason: 'x' } }),
      machine({ id: 'd', name: 'd', online: false }),
    ];
    expect(sortMachines(list).map((m) => m.id)).toEqual(['d', 'c', 'b', 'a']);
  });

  it('reads no data for a missing percent and counts the machines that need a look', () => {
    expect(percentWords(undefined)).toBe('no data');
    expect(percentWords(41.6)).toBe('42%');
    expect(machinesLead([machine(), machine({ online: false })])).toBe(
      '2 machines, 1 needs a look.',
    );
  });
});
