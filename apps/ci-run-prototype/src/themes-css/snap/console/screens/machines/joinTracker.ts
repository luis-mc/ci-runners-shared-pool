// LOOK423 (R3-1, D807): a machine's join goes on in the background. The wizard of Add a machine follows one machine at a time; when the
// person presses "Add another machine" while that machine is still joining, getting ready or being checked, the wizard hands it to this
// tracker and starts again. The tracker does what the wizard does for that machine (read the link or the join code, make the setup, read
// it, make the check, read it) with no page open for it, and says per machine what it is in: joining, needs you, or ready. The row of the
// machines table asks it for the one next action (Check again, Restart now, Try again).
//   GET /api/v1/machine-joins   { items: { id, name, os, state: 'joining' | 'needs_you' | 'ready', needs? }[] }  every machine of the pool
// That path is not in the contract yet (the machines API gets a `state`); the fake controller is `demo/proto/join.ts`.
import type { ApiClient } from '@snap/contract';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { unwrap, type Schemas } from '../../api/api';
import { TIMING } from '../../timing';
import {
  checkMake,
  checkRead,
  checkRetry,
  joinLinkRead,
  setupAct,
  setupMake,
  setupRead,
  type JoinLink,
  type MachineCheck,
  type MachineSetup,
  type OsName,
} from './addApi';
import { JOIN_WORDS as W } from './joinWords';

export type JoinState = 'joining' | 'needs_you' | 'ready';
/** The one next action of a machine that needs the person. */
export type JoinNeed = 'check_again' | 'restart_now' | 'try_again' | 'copy_link';

export interface JoinRow {
  id: string;
  name: string;
  os: OsName;
  state: JoinState;
  need?: JoinNeed;
}

type Loose = { GET: (path: string) => never };
export const machineJoinsRead = (c: ApiClient) =>
  unwrap<{ items: JoinRow[] }>((c as unknown as Loose).GET('/api/v1/machine-joins'));

/** What a machine handed over by the wizard has so far; the tracker goes on from the furthest record. */
export interface Handover {
  name: string;
  os: OsName;
  proxmox?: 'container' | 'vm';
  /** The way it joins: a link (read until it is joined) or a join code (SSH, installer or command). */
  linkId?: string;
  link?: JoinLink;
  codeId?: string;
  setup?: MachineSetup;
  check?: MachineCheck;
}

interface Rec {
  name: string;
  os: OsName;
  proxmox?: 'container' | 'vm';
  stage: 'join' | 'setup' | 'check' | 'done';
  linkId?: string;
  link?: JoinLink;
  codeId?: string;
  setup?: MachineSetup | undefined;
  check?: MachineCheck | undefined;
  /** crsp goes on by itself after an install or a restart (the wizard's `resuming`). */
  resuming: boolean;
  problem?: string;
  busy: boolean;
}

/** What one parked machine says and what it waits for, for its row. */
export interface ParkedInfo {
  detail: string;
  need?: JoinNeed;
  /** The link the person opens on the machine, while the machine has not opened it. */
  link?: string;
}

const recs = new Map<string, Rec>();
const listeners = new Set<() => void>();
let version = 0;
const emit = (): void => {
  version++;
  for (const l of listeners) l();
};
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const timers = new Map<string, ReturnType<typeof setInterval>>();

const infoOf = (r: Rec): ParkedInfo => {
  if (r.problem) return { detail: r.problem };
  if (r.stage === 'join')
    return r.link &&
      r.link.state !== 'joined' &&
      Date.parse(r.link.expires_at) > Date.now()
      ? { detail: W.rowOpenLink(r.name, r.link.url), link: r.link.url, need: 'copy_link' }
      : { detail: W.rowJoining(r.name) };
  if (r.stage === 'setup' && r.setup) {
    const s = r.setup;
    if (s.phase === 'failed') {
      const f = s.items.find((i) => i.failure)?.failure;
      return {
        detail: f ? W.itemFailed(f.step, f.reason) : W.rowSetupFailed,
        need: f?.setting ? 'check_again' : 'try_again',
      };
    }
    if (s.phase === 'needs_restart' || s.phase === 'later' || s.phase === 'skipped')
      return { detail: W.restartNeeded(r.name), need: 'restart_now' };
    if (s.phase === 'restarting') return { detail: W.restarting(r.name) };
    return { detail: W.installing(r.name) };
  }
  if (r.stage === 'check' && r.check) {
    if (r.check.state === 'failed')
      return { detail: W.checkFailed(r.check.problem ?? ''), need: 'check_again' };
    return { detail: W.checkRunning(r.name) };
  }
  if (r.stage === 'done') return { detail: W.doneChecked(r.name) };
  return { detail: W.rowJoining(r.name) };
};

let snap: { v: number; map: ReadonlyMap<string, ParkedInfo> } = { v: -1, map: new Map() };
const snapshot = (): ReadonlyMap<string, ParkedInfo> => {
  if (snap.v !== version)
    snap = {
      v: version,
      map: new Map([...recs.entries()].map(([k, r]) => [k, infoOf(r)])),
    };
  return snap.map;
};
/** The machines the wizard handed over, by name, with what each says. */
export const useParked = (): ReadonlyMap<string, ParkedInfo> =>
  useSyncExternalStore(subscribe, snapshot, snapshot);
/** True while this tracker holds a machine that is not done yet. */
export const parkedBusy = (): boolean =>
  [...recs.values()].some((r) => r.stage !== 'done');

async function startCheck(client: ApiClient, r: Rec): Promise<void> {
  r.stage = 'check';
  r.check = undefined;
  emit();
  try {
    r.check = await checkMake(client, { name: r.name, os: r.os });
  } catch (e) {
    r.problem = e instanceof Error ? e.message : W.rowJoining(r.name);
  }
  emit();
}

async function startSetup(client: ApiClient, r: Rec): Promise<void> {
  r.stage = 'setup';
  emit();
  try {
    const s = await setupMake(client, {
      name: r.name,
      os: r.os,
      containers: true,
      install_docker: true,
      ...(r.proxmox ? { proxmox: r.proxmox } : {}),
    });
    if (s.phase === 'asking' && s.items.length > 0) {
      r.resuming = true;
      r.setup = await setupAct(client, s.id, 'install');
    } else if (s.phase === 'ready') {
      r.setup = s;
      await startCheck(client, r);
    } else r.setup = s;
  } catch (e) {
    r.problem = e instanceof Error ? e.message : W.rowJoining(r.name);
  }
  emit();
}

async function tick(client: ApiClient, key: string): Promise<void> {
  const r = recs.get(key);
  if (!r || r.busy || r.stage === 'done' || r.problem) return;
  r.busy = true;
  try {
    if (r.stage === 'join') {
      if (r.linkId) {
        const l = await joinLinkRead(client, r.linkId);
        r.link = l;
        if (l.state === 'joined') await startSetup(client, r);
        else if (Date.parse(l.expires_at) < Date.now())
          r.problem = W.rowLinkExpired(r.name);
      } else if (r.codeId) {
        const j: Schemas['JoinCode'] = await unwrap(
          client.GET('/api/v1/join-codes/{joinCodeId}', {
            params: { path: { joinCodeId: r.codeId } },
          }),
        );
        if (j.state === 'joined' && j.progress === 'ready') await startSetup(client, r);
        else if (j.state === 'expired' || j.state === 'revoked')
          r.problem = W.rowCodeExpired(r.name);
      }
    } else if (
      r.stage === 'setup' &&
      r.setup &&
      (r.setup.phase === 'installing' || r.setup.phase === 'restarting')
    ) {
      const s = await setupRead(client, r.setup.id);
      r.setup = s;
      if (s.phase === 'ready' && r.resuming) {
        r.resuming = false;
        await startCheck(client, r);
      }
    } else if (r.stage === 'setup' && r.setup?.phase === 'ready') {
      await startCheck(client, r);
    } else if (r.stage === 'check' && r.check && r.check.state === 'running') {
      const c = await checkRead(client, r.check.id);
      r.check = c;
      if (c.state === 'passed') r.stage = 'done';
    }
  } catch {
    // The controller did not answer this time; the next tick asks again.
  }
  r.busy = false;
  emit();
}

/** The wizard hands a machine over and starts again; the tracker drives it from here. */
export function park(client: ApiClient, h: Handover): void {
  const key = h.name;
  const r: Rec = {
    name: h.name,
    os: h.os,
    ...(h.proxmox ? { proxmox: h.proxmox } : {}),
    stage: h.check ? 'check' : h.setup ? 'setup' : 'join',
    ...(h.linkId ? { linkId: h.linkId } : {}),
    ...(h.link ? { link: h.link } : {}),
    ...(h.codeId ? { codeId: h.codeId } : {}),
    ...(h.setup ? { setup: h.setup } : {}),
    ...(h.check ? { check: h.check } : {}),
    resuming: h.setup
      ? h.setup.phase === 'installing' || h.setup.phase === 'restarting'
      : false,
    busy: false,
  };
  recs.set(key, r);
  const old = timers.get(key);
  if (old) clearInterval(old);
  timers.set(
    key,
    setInterval(() => void tick(client, key), TIMING.dependencyPollMs),
  );
  emit();
}

/** Puts a text on the clipboard; a browser that refuses leaves the link in the row to select by hand. */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // The link stays in the row's words.
  }
}

/** The row's own next action. */
export async function parkedAct(
  client: ApiClient,
  name: string,
  need: JoinNeed,
): Promise<void> {
  const r = recs.get(name);
  if (!r) return;
  try {
    if (need === 'copy_link') {
      // LOOK425 (R4-7): the link of a machine that has not opened it yet goes to the clipboard.
      if (r.link) await copyText(r.link.url);
    } else if (need === 'restart_now' && r.setup) {
      r.resuming = true;
      r.setup = await setupAct(client, r.setup.id, 'restart');
    } else if (need === 'try_again' && r.setup) {
      r.resuming = true;
      r.setup = await setupAct(client, r.setup.id, 'retry');
    } else if (need === 'check_again') {
      if (r.stage === 'setup' && r.setup) {
        r.resuming = true;
        r.setup = await setupAct(client, r.setup.id, 'retry');
      } else if (r.check) r.check = await checkRetry(client, r.check.id);
    }
  } catch (e) {
    r.problem = e instanceof Error ? e.message : W.rowJoining(name);
  }
  emit();
}

/** All machines of the pool with their state, read every couple of seconds while `on`. */
export function useMachineJoins(client: ApiClient, on = true): JoinRow[] | undefined {
  const [rows, setRows] = useState<JoinRow[] | undefined>(undefined);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    if (!on) return () => undefined;
    const read = () =>
      void machineJoinsRead(client)
        .then((a) => {
          if (alive.current) setRows(a.items);
        })
        .catch(() => undefined);
    read();
    const t = setInterval(read, TIMING.joinPollMs / 2);
    return () => {
      alive.current = false;
      clearInterval(t);
    };
  }, [client, on]);
  return rows;
}
