// LOOK439 (console port T11, R3-1, D807): a machine's join goes on in the background, in the controller (port T5), with no page open.
// The "Machines in the pool" table reads where each machine is from the one machine list (`join_state` and `needs`, through
// useMachineJoins), never from a client-side tracker. This file turns those rows into the rows of the shared JoinTable and does the
// one next action of a row (Check again, Restart now, Try again, Copy link) on the ids the need carries.
import type { ApiClient } from '@crsp/contract';
import type { JoinTableRow } from '@crsp/ui';
import { useEffect } from 'react';
import { useClient } from '../../api/api';
import {
  useMachineJoins,
  type MachineJoin,
  type MachineNeed,
} from '../../api/machineJoins';
import { TIMING } from '../../timing';
import { checkRetry, joinLinkRead, setupAct } from './addApi';
import { JOIN_WORDS as W } from './joinWords';

export type JoinNeed = MachineNeed['action'];

/** Puts a text on the clipboard; a browser that refuses leaves the link in the row to select by hand. */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // The link stays in the row's words.
  }
}

/** What a row says: the controller's own words for a machine that needs the person, else the state in plain words. */
export function joinDetail(m: MachineJoin): string {
  const need = m.needs[0];
  if (need && m.state === 'needs_you') return need.text;
  return m.state === 'ready'
    ? W.rowReady(m.name)
    : m.state === 'needs_you'
      ? W.rowSetupFailed
      : W.rowJoining(m.name);
}

/** The row's one next action, on the ids its need carries. A failed press says why in the row and is read again. */
export async function actOnNeed(client: ApiClient, need: MachineNeed): Promise<void> {
  if (need.action === 'copy_link') {
    if (need.join_link_id)
      await copyText((await joinLinkRead(client, need.join_link_id)).url);
    return;
  }
  if (need.action === 'restart_now' && need.setup_id) {
    await setupAct(client, need.setup_id, 'restart_now');
    return;
  }
  if (need.action === 'try_again' && need.setup_id) {
    await setupAct(client, need.setup_id, 'retry');
    return;
  }
  if (need.action === 'check_again') {
    if (need.check_id) await checkRetry(client, need.check_id);
    else if (need.setup_id) await setupAct(client, need.setup_id, 'retry');
  }
}

/**
 * The rows of the machines table, with each row's button. `busy` is the id of the row whose press runs; `onAct` starts it.
 * The rows keep their state after the wizard hands a machine over: the controller carries the join on.
 */
export function joinTableRows(
  joins: readonly MachineJoin[],
  act: (m: MachineJoin, need: MachineNeed) => void,
  busyId?: string,
): JoinTableRow[] {
  return joins.map((m) => {
    const need = m.state === 'needs_you' ? m.needs[0] : undefined;
    return {
      id: m.id,
      name: m.name,
      state: m.state,
      detail: joinDetail(m),
      ...(need
        ? { action: need.action, onAct: () => act(m, need), busy: busyId === m.id }
        : {}),
    };
  });
}

/** The machines of the pool with their join state, read again every couple of seconds while one is not ready yet. */
export function useJoinRows(on = true) {
  const joins = useMachineJoins();
  const client = useClient();
  const rows =
    joins.result.state === 'ready' || joins.result.state === 'failed'
      ? (joins.result.data ?? [])
      : undefined;
  const pending = rows?.some((r) => r.state !== 'ready') ?? true;
  const { reload } = joins;
  useEffect(() => {
    if (!on || !pending) return undefined;
    const t = setInterval(reload, TIMING.joinPollMs);
    return () => clearInterval(t);
  }, [on, pending, reload]);
  return { ...joins, client, rows };
}
