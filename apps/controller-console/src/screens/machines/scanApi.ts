// LOOK439 (console port T11, D696, D701 to D704, D709, D802): the controller answers the Find step of Add a machine. The routes
// are in the contract (LOOK438); the controller side lands with port T6, so the console tests run against mocks.
//   GET  /api/v1/settings/network-scan   { enabled, firewall_blocked? }   PUT { enabled } saves it
//   POST /api/v1/network-scan            starts a scan; GET /api/v1/network-scan/{id} reads it as it grows; DELETE stops it
//   POST /api/v1/network-scan/probe      one machine by address
//   GET  /api/v1/network-scan/ignored    { items }; POST a found machine ignores it; DELETE /{id} takes it back
import type { ApiClient } from '@crsp/contract';
import { unwrap, type Schemas } from '../../api/api';

export type FoundMachine = Schemas['FoundMachine'];
export type FoundJoin = Schemas['FoundJoin'];
export type ProxmoxKind = Schemas['ProxmoxKind'];
export type NetworkScanSetting = Schemas['NetworkScanSetting'];
export type NetworkScanResult = Schemas['NetworkScan'];

export const scanSettingGet = (client: ApiClient) =>
  unwrap(client.GET('/api/v1/settings/network-scan'));
export const scanSettingPut = (client: ApiClient, enabled: boolean) =>
  unwrap(client.PUT('/api/v1/settings/network-scan', { body: { enabled } }));
/** Starts a scan: of the whole network, of a typed private range (at most 1,024 addresses), or again (Rescan). */
export const scanRunRange = (client: ApiClient, range?: string, rescan?: boolean) =>
  unwrap(
    client.POST('/api/v1/network-scan', {
      body: { ...(range ? { range } : {}), ...(rescan ? { rescan: true } : {}) },
    }),
  );
export const scanRead = (client: ApiClient, id: string) =>
  unwrap(
    client.GET('/api/v1/network-scan/{scanId}', { params: { path: { scanId: id } } }),
  );
export const scanStop = (client: ApiClient, id: string) =>
  unwrap(
    client.DELETE('/api/v1/network-scan/{scanId}', { params: { path: { scanId: id } } }),
  );
export const scanProbe = (client: ApiClient, address: string) =>
  unwrap(client.POST('/api/v1/network-scan/probe', { body: { address } }));
export const ignoredGet = (client: ApiClient) =>
  unwrap(client.GET('/api/v1/network-scan/ignored'));
export const ignoredAdd = (client: ApiClient, machine: FoundMachine) =>
  unwrap(client.POST('/api/v1/network-scan/ignored', { body: machine }));
export const ignoredRemove = (client: ApiClient, id: string) =>
  unwrap(
    client.DELETE('/api/v1/network-scan/ignored/{foundId}', {
      params: { path: { foundId: id } },
    }),
  );
