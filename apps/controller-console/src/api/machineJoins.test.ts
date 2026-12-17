import { describe, expect, it } from 'vitest';
import type { Schemas } from './api';
import { machineJoinsOf } from './machineJoins';

const machine = (over: Partial<Schemas['Machine']>): Schemas['Machine'] =>
  ({ id: 'm1', name: 'box-1', os: 'linux', ...over }) as Schemas['Machine'];

describe('machineJoinsOf (LOOK438)', () => {
  it('reads join_state and needs from the machine list', () => {
    const need: Schemas['MachineNeed'] = {
      kind: 'restart_now',
      text: 'Windows needs a restart',
      action: 'restart_now',
      setup_id: 's1',
    };
    const rows = machineJoinsOf({
      items: [
        machine({
          id: 'a',
          name: 'win-vm',
          os: 'windows',
          join_state: 'needs_you',
          needs: [need],
        }),
        machine({ id: 'b', join_state: 'joining' }),
      ],
    });
    expect(rows).toEqual([
      { id: 'a', name: 'win-vm', os: 'windows', state: 'needs_you', needs: [need] },
      { id: 'b', name: 'box-1', os: 'linux', state: 'joining', needs: [] },
    ]);
  });

  it('reads a machine with no join_state as ready', () => {
    expect(machineJoinsOf({ items: [machine({})] })[0]?.state).toBe('ready');
  });
});
