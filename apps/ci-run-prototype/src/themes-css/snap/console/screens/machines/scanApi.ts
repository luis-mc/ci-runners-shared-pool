// LOOK389 (D696): the controller answers the "Scanning" step of Add a machine needs. None of these paths is in the contract
// yet (the API asks are in the PORT-LEDGER LOOK389 section), so the calls go through an untyped view of the client (as
// LOOK380 did); remove the cast once the contract has them. The fake controller is `demo/proto/scan.ts`.
//   GET  /api/v1/settings/network-scan   { enabled, firewall_blocked? }   PUT { enabled } saves it
//   POST /api/v1/network-scan            starts a scan; GET /api/v1/network-scan/{id} reads it as it grows; DELETE stops it
import type { ApiClient } from '@snap/contract';
import { unwrap } from '../../api/api';

/** How a found machine can join: SSH is open, Windows remote access is open, or neither (install by command or installer). */
export type FoundJoin = 'ssh' | 'windows-remote' | 'none' | 'this-pc' | 'cloud';

/** LOOK417 (D801): a Proxmox host, or a guest on one (a container or a virtual machine), as the scan sees it (port 8006, the guest MAC prefix BC:24:11). */
export type ProxmoxKind = 'host' | 'container' | 'vm';

export interface FoundMachine {
  id: string;
  /** The host name. */
  name: string;
  address: string;
  os: 'linux' | 'macos' | 'windows';
  arch: 'amd64' | 'arm64';
  join: FoundJoin;
  /** Set when the machine is already one of the pool's machines. */
  machine_id?: string;
  /** LOOK390 (D697): the SSH host key as it was found, in short form; the sign-in compares it. */
  ssh_print?: string;
  /** LOOK417 (D801): set when the machine is a Proxmox host or a container or VM on one. */
  proxmox?: ProxmoxKind;
  /** LOOK507: the scan saw a router or a Wi-Fi access point, not a computer. */
  device?: 'router' | 'ap';
}

export interface NetworkScanSetting {
  enabled: boolean;
  /** Windows only: the OS firewall or network discovery blocks the scan until it is allowed. */
  firewall_blocked?: boolean;
}

export interface NetworkScanResult {
  id: string;
  /** scanning: still asking addresses; the lists below grow. done: every address asked. stopped: the page stopped it. */
  state: 'scanning' | 'done' | 'stopped';
  network: string;
  /** Addresses asked so far, of `total`. */
  scanned: number;
  total: number;
  found: FoundMachine[];
  /** Devices that answered and crsp cannot run on (phones, printers, TVs): counted, never listed. */
  skipped: number;
  /** LOOK390 (D703): who scanned. The controller when it can see the network, else a pool machine on it, else nobody. */
  source: { kind: 'controller' } | { kind: 'machine'; name: string } | { kind: 'none' };
}

type Loose = {
  GET: (path: string) => never;
  PUT: (path: string, init?: unknown) => never;
  POST: (path: string, init?: unknown) => never;
  DELETE: (path: string) => never;
};
const loose = (c: ApiClient) => c as unknown as Loose;

export const SCAN_PATH = '/api/v1/settings/network-scan';
export const scanSettingGet = (client: ApiClient) =>
  unwrap<NetworkScanSetting>(loose(client).GET(SCAN_PATH));
export const scanSettingPut = (client: ApiClient, enabled: boolean) =>
  unwrap<NetworkScanSetting>(loose(client).PUT(SCAN_PATH, { body: { enabled } }));
export const scanRun = (client: ApiClient) =>
  unwrap<NetworkScanResult>(loose(client).POST('/api/v1/network-scan'));
export const scanRead = (client: ApiClient, id: string) =>
  unwrap<NetworkScanResult>(loose(client).GET(`/api/v1/network-scan/${id}`));
export const scanStop = (client: ApiClient, id: string) =>
  unwrap<undefined>(loose(client).DELETE(`/api/v1/network-scan/${id}`));

// LOOK390 (D701 to D704, D709): where the scan ran, a typed range, a typed address, and the ignored machines.
//   POST   /api/v1/network-scan { range? }       a range that is private and at most 1,024 addresses; else 422 with the words
//   POST   /api/v1/network-scan/probe { address } one machine by address
//   GET    /api/v1/network-scan/ignored          { items }; POST { id } ignores a found machine; DELETE /:id takes it back
export const scanRunRange = (client: ApiClient, range?: string, rescan?: boolean) =>
  unwrap<NetworkScanResult>(
    loose(client).POST('/api/v1/network-scan', range || rescan ? { body: { ...(range ? { range } : {}), ...(rescan ? { rescan: true } : {}) } } : undefined),
  );
export const scanProbe = (client: ApiClient, address: string) =>
  unwrap<FoundMachine>(loose(client).POST('/api/v1/network-scan/probe', { body: { address } }));
export const ignoredGet = (client: ApiClient) =>
  unwrap<{ items: FoundMachine[] }>(loose(client).GET('/api/v1/network-scan/ignored'));
export const ignoredAdd = (client: ApiClient, machine: FoundMachine) =>
  unwrap<{ items: FoundMachine[] }>(loose(client).POST('/api/v1/network-scan/ignored', { body: machine }));
export const ignoredRemove = (client: ApiClient, id: string) =>
  unwrap<{ items: FoundMachine[] }>(loose(client).DELETE(`/api/v1/network-scan/ignored/${id}`));
