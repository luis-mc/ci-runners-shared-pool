// LOOK389 (D696): the fake controller side of the Scanning step of Add a machine (the API asks are in the PORT-LEDGER
// LOOK389 section). One demo world: three of the found machines are machines the pool already has (they come from
// `fleet.ts`, same name, system and arch); the rest are computers on the same network that could be added. The scan
// takes about 7.5 seconds and the page polls it: the addresses done and the machines found so far grow with time.
//   GET  /api/v1/settings/network-scan   { enabled, firewall_blocked? }; PUT { enabled } saves it for this tab
//   POST /api/v1/network-scan            starts a scan: { id, state, scanned, total, found, skipped }
//   GET  /api/v1/network-scan/:id        the same, grown; DELETE stops it
// Review switches (kept in sessionStorage for this tab): `?scan=firewall` makes the Windows firewall block the scan;
// `?scan=empty` finds nothing; `?scan=on` / `?scan=off` set the permission; `?scan=reset` clears them.
import type { Mock } from '../fixtures';
import { MACHINES } from '../../../fleet';
import type { FoundMachine, NetworkScanResult } from '../../snap/console/screens/machines/scanApi';

const KEY = 'crsp-proto-scan';
const ASKED = new URL(window.location.href).searchParams.get('scan');
try {
  if (ASKED === 'reset') window.sessionStorage.removeItem(KEY);
  else if (ASKED === 'firewall' || ASKED === 'empty' || ASKED === 'on' || ASKED === 'off')
    window.sessionStorage.setItem(KEY, ASKED);
} catch {
  // No storage: the switch then holds for this load only.
}
const kept = (): string | null => {
  try {
    return window.sessionStorage.getItem(KEY) ?? (ASKED === 'reset' ? null : ASKED);
  } catch {
    return ASKED;
  }
};

let enabled = kept() === 'on' || kept() === 'empty';

const poolOf = (id: string, address: string): FoundMachine | undefined => {
  const m = MACHINES.find((x) => x.id === id);
  if (!m) return undefined;
  return {
    id: `pool-${id}`,
    name: m.name,
    address,
    os: m.os,
    arch: m.arch,
    join: m.os === 'windows' ? 'windows-remote' : 'ssh',
    machine_id: m.id,
  };
};

const NEW: FoundMachine[] = [
  { id: 'old-laptop', name: 'old-laptop', address: '192.168.1.23', os: 'linux', arch: 'amd64', join: 'ssh' },
  { id: 'studio-mac', name: 'Studio MacBook', address: '192.168.1.31', os: 'macos', arch: 'arm64', join: 'ssh' },
  { id: 'office-pc', name: 'OFFICE-PC', address: '192.168.1.40', os: 'windows', arch: 'amd64', join: 'none' },
  { id: 'build-nuc', name: 'BUILD-NUC', address: '192.168.1.52', os: 'windows', arch: 'amd64', join: 'windows-remote' },
];

/** Every machine with the second it is identified at: the list grows while the scan runs (about 7.5 seconds in all). */
function timeline(): { at: number; m: FoundMachine }[] {
  const pool = (id: string, address: string) => poolOf(id, address);
  const rows: [number, FoundMachine | undefined][] = [
    [1500, NEW[0]],
    [2600, pool('macmini', '192.168.1.12')],
    [3300, NEW[1]],
    [4200, pool('rpi5', '192.168.1.14')],
    [5200, NEW[2]],
    [5900, pool('winbuild', '192.168.1.18')],
    [6600, NEW[3]],
  ];
  return rows.filter((r): r is [number, FoundMachine] => Boolean(r[1])).map(([at, m]) => ({ at, m }));
}

const TOTAL_MS = 7500;
const ADDRESSES = 254;
const SKIPPED = 7;
const scans = new Map<string, { at: number; cancelled?: number }>();
let seq = 0;

function stateOf(id: string): NetworkScanResult | undefined {
  const sc = scans.get(id);
  if (!sc) return undefined;
  const t = Math.min((sc.cancelled ?? Date.now()) - sc.at, TOTAL_MS);
  const empty = kept() === 'empty';
  return {
    id,
    state: sc.cancelled !== undefined ? 'stopped' : t >= TOTAL_MS ? 'done' : 'scanning',
    network: '192.168.1.0/24',
    scanned: Math.floor((ADDRESSES * t) / TOTAL_MS),
    total: ADDRESSES,
    found: empty ? [] : timeline().filter((r) => r.at <= t).map((r) => r.m),
    skipped: empty ? 0 : Math.floor((SKIPPED * t) / TOTAL_MS),
  };
}

export function installScan(mock: Mock): void {
  mock
    .on('GET', '/api/v1/settings/network-scan', () => ({
      enabled,
      ...(kept() === 'firewall' ? { firewall_blocked: true } : {}),
    }))
    .on('PUT', '/api/v1/settings/network-scan', (c: { body?: { enabled?: boolean } }) => {
      enabled = c.body?.enabled === true;
      return { enabled, ...(kept() === 'firewall' ? { firewall_blocked: true } : {}) };
    })
    .on('POST', '/api/v1/network-scan', async () => {
      if (!enabled)
        return {
          status: 403,
          error: { code: 'forbidden', message: 'Scanning the network is not allowed yet.' },
        };
      if (kept() === 'firewall') {
        await new Promise((r) => setTimeout(r, 900));
        return {
          status: 409,
          error: { code: 'firewall', message: 'The Windows firewall blocked the scan.' },
        };
      }
      const id = `scan-${++seq}`;
      scans.set(id, { at: Date.now() });
      return stateOf(id);
    })
    .on('GET', '/api/v1/network-scan/:id', (_c: unknown, p: Record<string, string>) =>
      stateOf(p.id ?? '') ?? { status: 404, error: { code: 'not_found', message: 'No such scan' } },
    )
    .on('DELETE', '/api/v1/network-scan/:id', (_c: unknown, p: Record<string, string>) => {
      const sc = scans.get(p.id ?? '');
      if (sc && sc.cancelled === undefined) sc.cancelled = Date.now();
      return undefined;
    });
}
