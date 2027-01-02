// LOOK390 (D697 to D709): the controller answers the new steps of Add a machine need (Open on that computer, SSH with a typed
// password, Get ready, Check). None of these paths is in the contract yet (the API asks are in the PORT-LEDGER LOOK390
// section), so the calls go through an untyped view of the client (as scanApi.ts does). The fake controller is `demo/proto/join.ts`.
//   GET  /api/v1/join-plan?os=&arch=            what the join will install and do (the Review reads it)
//   POST /api/v1/join-codes/ssh                 { os, host, port, user, password?, sudo_password?, identity?, host_fingerprint? }
//   POST /api/v1/join-links { name, os }        a short link on the console address; GET /api/v1/join-links/:id reads the wait
//   GET  /api/v1/join-pages/:code               what the no-sign-in page (/add/:code) shows; no session needed
//   POST /api/v1/machine-setups                 starts Get ready for a joined machine; GET /:id reads it
//   POST /api/v1/machine-setups/:id/{install|restart|later|skip|retry}
//   POST /api/v1/machine-checks                 starts Check (self-test and one real GitHub job); GET /:id reads it; POST /:id/retry
import type { ApiClient } from '@snap/contract';
import { unwrap, type Schemas } from '../../api/api';

export type OsName = 'linux' | 'macos' | 'windows';

export interface JoinPlan {
  installer: { system: string; arch: string; version: string; file: string };
  /** What crsp does on the machine with admin rights, one line each. */
  actions: string[];
  runner_types: string[];
  controller: { name: string; address: string; fingerprint: string };
}

export interface JoinLink {
  id: string;
  /** The short code in the link, for example 7KQ-2MD. */
  code: string;
  url: string;
  name: string;
  os: OsName;
  expires_at: string;
  fingerprint: string;
  state: 'waiting' | 'opened' | 'installing' | 'joined';
  progress: NonNullable<Schemas['JoinCode']['progress']>;
  machine_id?: string;
}

export interface JoinPage {
  name: string;
  controller: string;
  fingerprint: string;
  expired: boolean;
  installers: {
    os: OsName;
    arch: 'x64' | 'arm64';
    system: string;
    file: string;
    size: string;
  }[];
}

/** LOOK391: one small step of an item (Download, Install the packages) with the time it took. */
export interface SetupStep {
  name: string;
  state: 'done' | 'running' | 'waiting' | 'failed';
  /** Seconds taken: the whole time for a done step, the time so far for a running one. */
  seconds?: number;
  /** What the step has now, such as "42 of 118 MB". */
  detail?: string;
}

export interface SetupItem {
  id: string;
  name: string;
  state: 'ready' | 'missing' | 'installing' | 'restart' | 'failed';
  /** What is installed and from where: "Docker Engine 27.x from download.docker.com". */
  from?: string;
  /** The version, once known. */
  version?: string;
  steps?: SetupStep[];
  /** A failed item: which step, and the reason in plain words. `setting` is a setting to change outside crsp (Proxmox): the button then says Check again. */
  failure?: { step: string; reason: string; setting?: boolean };
}

export interface MachineSetup {
  id: string;
  machine_name: string;
  phase:
    | 'asking'
    | 'installing'
    | 'needs_restart'
    | 'restarting'
    | 'ready'
    | 'later'
    | 'skipped'
    | 'failed';
  items: SetupItem[];
  /** LOOK391: while installing, seconds since it started and the minutes the controller thinks are left. */
  elapsed_s?: number;
  left_min?: number;
  /** The last lines of the install output, oldest first. */
  output?: string[];
  /** The download now, in bytes, when one runs. */
  bytes?: { done: number; total: number };
  /** Set when someone is signed in on the machine: a restart would close their work. */
  signed_in?: string;
}

export interface CheckRow {
  name: string;
  status: 'done' | 'active' | 'later' | 'failed';
  detail?: string;
}

export interface MachineCheck {
  id: string;
  state: 'running' | 'passed' | 'failed';
  rows: CheckRow[];
  job: { repo: string; workflow: string; to: string };
  problem?: string;
}

type Loose = {
  GET: (path: string) => never;
  POST: (path: string, init?: unknown) => never;
};
const loose = (c: ApiClient) => c as unknown as Loose;

export const joinPlan = (c: ApiClient, os: OsName, arch: string) =>
  unwrap<JoinPlan>(loose(c).GET(`/api/v1/join-plan?os=${os}&arch=${arch}`));
export const joinSsh = (
  c: ApiClient,
  body: {
    os: OsName;
    host: string;
    port: number;
    user: string;
    password?: string;
    sudo_password?: string;
    identity?: string;
    host_fingerprint?: string;
  },
) => unwrap<Schemas['JoinCode']>(loose(c).POST('/api/v1/join-codes/ssh', { body }));
export const joinLinkMake = (c: ApiClient, body: { name: string; os: OsName }) =>
  unwrap<JoinLink>(loose(c).POST('/api/v1/join-links', { body }));
export const joinLinkRead = (c: ApiClient, id: string) =>
  unwrap<JoinLink>(loose(c).GET(`/api/v1/join-links/${id}`));
export const joinPageRead = (c: ApiClient, code: string) =>
  unwrap<JoinPage>(loose(c).GET(`/api/v1/join-pages/${code}`));
export const setupMake = (
  c: ApiClient,
  body: {
    name: string;
    os: OsName;
    containers?: boolean;
    install_docker?: boolean;
    proxmox?: 'container' | 'vm';
  },
) => unwrap<MachineSetup>(loose(c).POST('/api/v1/machine-setups', { body }));
export const setupRead = (c: ApiClient, id: string) =>
  unwrap<MachineSetup>(loose(c).GET(`/api/v1/machine-setups/${id}`));
export const setupAct = (
  c: ApiClient,
  id: string,
  act: 'install' | 'restart' | 'later' | 'skip' | 'retry',
) => unwrap<MachineSetup>(loose(c).POST(`/api/v1/machine-setups/${id}/${act}`));
export const checkMake = (c: ApiClient, body: { name: string; os: OsName }) =>
  unwrap<MachineCheck>(loose(c).POST('/api/v1/machine-checks', { body }));
export const checkRead = (c: ApiClient, id: string) =>
  unwrap<MachineCheck>(loose(c).GET(`/api/v1/machine-checks/${id}`));
export const checkRetry = (c: ApiClient, id: string) =>
  unwrap<MachineCheck>(loose(c).POST(`/api/v1/machine-checks/${id}/retry`));
