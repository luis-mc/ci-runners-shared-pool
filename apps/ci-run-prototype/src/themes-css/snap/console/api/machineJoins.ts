// LOOK438 (console port T0, D807): the machines table of the first run and of Add a machine reads where each
// machine's join is from the one machine list (Machine.join_state and Machine.needs), not from the prototype's
// demo-only GET /api/v1/machine-joins. The signature is final; T11 and T12 import it. Until port T5 fills
// join_state on the controller, a machine that has none reads ready.
import { type Schemas } from './api';
import { type Loaded } from './hooks';
import { useMachines } from './machines';

export type MachineJoinState = Schemas['MachineJoinState'];
export type MachineNeed = Schemas['MachineNeed'];

export interface MachineJoin {
  id: string;
  name: string;
  os: Schemas['OS'];
  state: MachineJoinState;
  /** What a needs_you machine waits for, each with its button; empty otherwise. */
  needs: MachineNeed[];
}

/** The join rows of a machine list, in its order. */
export function machineJoinsOf(list: Schemas['MachineList']): MachineJoin[] {
  return list.items.map((m) => ({
    id: m.id,
    name: m.name,
    os: m.os,
    state: m.join_state ?? 'ready',
    needs: m.needs ?? [],
  }));
}

export function useMachineJoins(): {
  result: Loaded<MachineJoin[]>;
  reload: () => void;
  /** Every machine is ready (the first run's step 2 closes, D807). False while loading. */
  allReady: boolean;
  /** At least one machine is ready (Turn on opens, D807). False while loading. */
  anyReady: boolean;
} {
  const { result, reload } = useMachines();
  const joins: Loaded<MachineJoin[]> =
    result.state === 'ready'
      ? { state: 'ready', data: machineJoinsOf(result.data), loadedAt: result.loadedAt }
      : result.state === 'failed'
        ? {
            state: 'failed',
            error: result.error,
            ...(result.data ? { data: machineJoinsOf(result.data) } : {}),
            ...(result.loadedAt !== undefined ? { loadedAt: result.loadedAt } : {}),
          }
        : { state: 'loading' };
  const rows = joins.state === 'ready' ? joins.data : [];
  return {
    result: joins,
    reload,
    allReady: rows.length > 0 && rows.every((r) => r.state === 'ready'),
    anyReady: rows.some((r) => r.state === 'ready'),
  };
}
