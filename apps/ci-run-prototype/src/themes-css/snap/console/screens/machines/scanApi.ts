// LOOK389 (D696): the controller answers the "Scanning" step of Add a machine needs. None of these paths is in the contract
// yet (the API asks are in the PORT-LEDGER LOOK389 section), so the calls go through an untyped view of the client (as
// LOOK380 did); remove the cast once the contract has them. The fake controller is `demo/proto/scan.ts`.
//   GET  /api/v1/settings/network-scan   { enabled, firewall_blocked? }   PUT { enabled } saves it
//   POST /api/v1/network-scan            starts a scan; GET /api/v1/network-scan/{id} reads it as it grows; DELETE stops it
import type { ApiClient } from '@snap/contract';
import { unwrap } from '../../api/api';

/** How a found machine can join: SSH is open, Windows remote access is open, or neither (install by command or installer). */
export type FoundJoin = 'ssh' | 'windows-remote' | 'none';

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
