// LOOK439 (console port T11, D697 to D709): the controller answers the steps of Add a machine after the Find step: the plan, the
// sign-in over SSH, the link that opens on the machine, Get ready and Check. The routes are in the contract (LOOK438); the
// controller side lands with port T5, so the console tests run against mocks.
//   GET  /api/v1/join-plan?os=&arch=            what the join will install and do
//   POST /api/v1/join-codes/ssh                 sign in once over SSH
//   POST /api/v1/join-links { name, os }        a short link on the console address; GET /api/v1/join-links/{id} reads the wait
//   POST /api/v1/machine-setups                 starts Get ready for a joined machine; GET /{id} reads it
//   POST /api/v1/machine-setups/{id}/{install|restart_now|later|skip|retry}
//   POST /api/v1/machine-checks                 starts Check (self-test and one real GitHub job); GET /{id}; POST /{id}/retry
import type { ApiClient } from '@crsp/contract';
import { unwrap, type Schemas } from '../../api/api';

export type OsName = Schemas['OS'];
export type JoinPlan = Schemas['JoinPlan'];
export type JoinLink = Schemas['JoinLink'];
export type JoinPage = Schemas['JoinPage'];
export type SetupStep = Schemas['MachineSetupStep'];
export type SetupItem = Schemas['MachineSetupItem'];
export type MachineSetup = Schemas['MachineSetup'];
export type SetupAction = Schemas['MachineSetupAction'];
export type CheckRow = Schemas['MachineCheckRow'];
export type MachineCheck = Schemas['MachineCheck'];

export const joinPlan = (c: ApiClient, os: OsName, arch: string) =>
  unwrap(c.GET('/api/v1/join-plan', { params: { query: { os, arch } } }));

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
) =>
  // Gap (LOOK439): the contract's SshJoinRequest has `identity` only; the password sign-in (D697) sends `password` and `sudo_password`
  // too, which port T5 reads. Cast until the contract has them.
  unwrap(c.POST('/api/v1/join-codes/ssh', { body: body as Schemas['SshJoinRequest'] }));

export const joinLinkMake = (c: ApiClient, body: { name: string; os: OsName }) =>
  unwrap(c.POST('/api/v1/join-links', { body }));
export const joinLinkRead = (c: ApiClient, id: string) =>
  unwrap(
    c.GET('/api/v1/join-links/{joinLinkId}', { params: { path: { joinLinkId: id } } }),
  );

export const setupMake = (
  c: ApiClient,
  body: {
    name: string;
    os: OsName;
    containers?: boolean;
    install_docker?: boolean;
    proxmox?: 'container' | 'vm';
  },
) => unwrap(c.POST('/api/v1/machine-setups', { body }));
export const setupRead = (c: ApiClient, id: string) =>
  unwrap(
    c.GET('/api/v1/machine-setups/{setupId}', { params: { path: { setupId: id } } }),
  );
export const setupAct = (c: ApiClient, id: string, act: SetupAction) =>
  unwrap(
    c.POST('/api/v1/machine-setups/{setupId}/{setupAction}', {
      params: { path: { setupId: id, setupAction: act } },
    }),
  );

export const checkMake = (c: ApiClient, body: { name: string; os: OsName }) =>
  unwrap(c.POST('/api/v1/machine-checks', { body }));
export const checkRead = (c: ApiClient, id: string) =>
  unwrap(
    c.GET('/api/v1/machine-checks/{checkId}', { params: { path: { checkId: id } } }),
  );
export const checkRetry = (c: ApiClient, id: string) =>
  unwrap(
    c.POST('/api/v1/machine-checks/{checkId}/retry', {
      params: { path: { checkId: id } },
    }),
  );
