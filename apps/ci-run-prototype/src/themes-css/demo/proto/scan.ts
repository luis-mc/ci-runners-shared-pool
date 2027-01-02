// LOOK389 (D696): the fake controller side of the Scanning step of Add a machine (the API asks are in the PORT-LEDGER
// LOOK389 section). One demo world: three of the found machines are machines the pool already has (they come from
// `fleet.ts`, same name, system and arch); the rest are computers on the same network that could be added. The scan
// takes about 7.5 seconds and the page polls it: the addresses done and the machines found so far grow with time.
//   GET  /api/v1/settings/network-scan   { enabled, firewall_blocked? }; PUT { enabled } saves it for this tab
//   POST /api/v1/network-scan            starts a scan: { id, state, scanned, total, found, skipped }
//   GET  /api/v1/network-scan/:id        the same, grown; DELETE stops it
// Review switches (kept in sessionStorage for this tab): `?scan=firewall` makes the Windows firewall block the scan;
// `?scan=empty` finds nothing; `?scan=on` / `?scan=off` set the permission; `?scan=reset` clears them.
// LOOK390 (D701 to D704, D709): `?scan=remote` is a controller that cannot see the LAN (on AWS, or in Docker's private
// network): Raspberry Pi 5, a pool machine on 192.168.1.0/24, scans for it; `?scan=remote-none` has no pool machine on the
// network at all. Both start with scanning allowed. A typed range must be private (10/8, 172.16/12, 192.168/16) and at most
// 1,024 addresses (422 with the words otherwise). `POST /api/v1/network-scan/probe { address }` looks at one address.
// `GET|POST /api/v1/network-scan/ignored` and `DELETE /api/v1/network-scan/ignored/:id` keep the ignored machines.
import type { Mock } from '../fixtures';
import { MACHINES } from '../../../fleet';
import type {
  FoundMachine,
  NetworkScanResult,
} from '../../snap/console/screens/machines/scanApi';

const KEY = 'crsp-proto-scan';
const ASKED = new URL(window.location.href).searchParams.get('scan');
try {
  if (ASKED === 'reset') window.sessionStorage.removeItem(KEY);
  else if (
    ASKED === 'firewall' ||
    ASKED === 'empty' ||
    ASKED === 'on' ||
    ASKED === 'off' ||
    ASKED === 'remote' ||
    ASKED === 'remote-none'
  )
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

// LOOK417 (F5): the permission is asked once and remembered: the page keeps it for the tab (`?scan=reset` clears it, as does `?scan=off`).
const ALLOWED = 'crsp-proto-scan-allowed';
const allowedBefore = (): boolean => {
  try {
    if (ASKED === 'reset' || ASKED === 'off') window.sessionStorage.removeItem(ALLOWED);
    return window.sessionStorage.getItem(ALLOWED) === '1';
  } catch {
    return false;
  }
};
const rememberAllowed = (on: boolean): void => {
  try {
    if (on) window.sessionStorage.setItem(ALLOWED, '1');
    else window.sessionStorage.removeItem(ALLOWED);
  } catch {
    // Not kept.
  }
};
let enabled =
  kept() === 'on' ||
  kept() === 'empty' ||
  kept() === 'remote' ||
  kept() === 'remote-none' ||
  allowedBefore();
const IGNORED_STORE = 'crsp-proto-scan-ignored';
const ignored = new Map<string, FoundMachine>();
try {
  if (ASKED === 'reset') window.sessionStorage.removeItem(IGNORED_STORE);
  for (const f of JSON.parse(
    window.sessionStorage.getItem(IGNORED_STORE) ?? '[]',
  ) as FoundMachine[])
    ignored.set(f.id, f);
} catch {
  // No storage: the ignored machines then last for this load only.
}
const keepIgnored = (): void => {
  try {
    window.sessionStorage.setItem(IGNORED_STORE, JSON.stringify([...ignored.values()]));
  } catch {
    // Not kept.
  }
};
/** A short SSH host key, the same every time for one machine. */
const printOf = (id: string): string => {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return `SHA256:${h.toString(16).padStart(8, '0')}${(h ^ 0x5bd1e995).toString(16).slice(-4)}`;
};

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
    ...(m.os === 'windows' ? {} : { ssh_print: printOf(id) }),
  };
};

const NEW_ROWS: FoundMachine[] = [
  // LOOK417 (D801): a Proxmox host and the two guests the persona runs on it (a Docker container and a Windows VM, MAC prefix BC:24:11).
  {
    id: 'pve',
    name: 'pve',
    address: '192.168.1.5',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
    proxmox: 'host',
  },
  {
    id: 'old-laptop',
    name: 'old-laptop',
    address: '192.168.1.23',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
  },
  {
    id: 'docker-lxc',
    name: 'docker-lxc',
    address: '192.168.1.60',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
    proxmox: 'container',
  },
  {
    id: 'win-vm',
    name: 'win-vm',
    address: '192.168.1.61',
    os: 'windows',
    arch: 'amd64',
    join: 'none',
    proxmox: 'vm',
  },
  // LOOK417 (F7): a Mac with Remote Login off shows no SSH and says how to turn it on.
  {
    id: 'mac-mini-new',
    name: 'Mac mini (new)',
    address: '192.168.1.33',
    os: 'macos',
    arch: 'arm64',
    join: 'none',
  },
  {
    id: 'studio-mac',
    name: 'Studio MacBook',
    address: '192.168.1.31',
    os: 'macos',
    arch: 'arm64',
    join: 'ssh',
  },
  {
    id: 'office-pc',
    name: 'OFFICE-PC',
    address: '192.168.1.40',
    os: 'windows',
    arch: 'amd64',
    join: 'none',
  },
  {
    id: 'build-nuc',
    name: 'BUILD-NUC',
    address: '192.168.1.52',
    os: 'windows',
    arch: 'amd64',
    join: 'windows-remote',
  },
  // LOOK421 (N12): a Debian container whose SSH refuses root with a password (PermitRootLogin prohibit-password); a key file or a link works.
  {
    id: 'lxc-debian',
    name: 'lxc-debian',
    address: '192.168.1.62',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
    proxmox: 'container',
  },
  // LOOK507: the owner's own network. Proxmox hosts are ruled out at Find. The three containers pass Find (a container cannot be told from a VM
  // before sign-in) and are ruled out at sign-in by the machine-type check (join.ts, `containerAddresses`).
  {
    id: 'pve-150',
    name: 'pve1',
    address: '192.168.1.150',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
    proxmox: 'host',
  },
  {
    id: 'pve-158',
    name: 'pve2',
    address: '192.168.1.158',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
    proxmox: 'host',
  },
  {
    id: 'ct-151',
    name: 'technitium',
    address: '192.168.1.151',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
  },
  {
    id: 'ct-152',
    name: 'plex',
    address: '192.168.1.152',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
  },
  {
    id: 'ct-153',
    name: 'homeassistant',
    address: '192.168.1.153',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
  },
  {
    id: 'win-154',
    name: 'WIN-PC154',
    address: '192.168.1.154',
    os: 'windows',
    arch: 'amd64',
    join: 'none',
  },
  {
    id: 'vm-159',
    name: 'linux-vm',
    address: '192.168.1.159',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
  },
  {
    id: 'gameroom',
    name: 'GameRoomPC',
    address: '192.168.1.170',
    os: 'windows',
    arch: 'amd64',
    join: 'none',
    machine_id: 'gameroompc',
  },
  // LOOK507 (owner 27 Dec): .240 is the router; an access point answers the same way. Both are ruled out at Find by what they answer.
  {
    id: 'router-240',
    name: 'router',
    address: '192.168.1.240',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
    device: 'router',
  },
  {
    id: 'ap-2',
    name: 'wifi-ap',
    address: '192.168.1.2',
    os: 'linux',
    arch: 'amd64',
    join: 'ssh',
    device: 'ap',
  },
];
// LOOK421 (N7): once the persona has turned Remote Login on and pressed Rescan, the Mac mini (new) answers on SSH.
let remoteLoginOn = false;
const NEW: FoundMachine[] = NEW_ROWS.map((m) =>
  m.join === 'ssh' ? { ...m, ssh_print: printOf(m.id) } : m,
);
const MAC_ON: FoundMachine | undefined = NEW_ROWS.find((m) => m.id === 'mac-mini-new');
const rowsNow = (): FoundMachine[] =>
  NEW.map((m) =>
    m.id === 'mac-mini-new' && remoteLoginOn && MAC_ON
      ? { ...MAC_ON, join: 'ssh', ssh_print: printOf(m.id) }
      : m,
  );

/** Every machine with the second it is identified at: the list grows while the scan runs (about 7.5 seconds in all). */
function timeline(): { at: number; m: FoundMachine }[] {
  const pool = (id: string, address: string) => poolOf(id, address);
  const NEW = rowsNow();
  const rows: [number, FoundMachine | undefined][] = [
    [800, NEW[0]],
    [1500, NEW[1]],
    [2000, pool('macmini', '192.168.1.12')],
    [2400, NEW[2]],
    [2800, NEW[3]],
    [3100, NEW[4]],
    [3500, NEW[5]],
    [4200, pool('rpi5', '192.168.1.14')],
    [5200, NEW[6]],
    [5900, pool('winbuild', '192.168.1.18')],
    [6600, NEW[7]],
    [6900, NEW[8]],
    [3200, NEW[9]],
    [3600, NEW[10]],
    [4000, NEW[11]],
    [4400, NEW[12]],
    [4800, NEW[13]],
    [5000, NEW[14]],
    [5500, NEW[15]],
    [6000, NEW[16]],
    [6300, NEW[17]],
    [6500, NEW[18]],
  ];
  return rows
    .filter((r): r is [number, FoundMachine] => Boolean(r[1]))
    .map(([at, m]) => ({ at, m }));
}

const TOTAL_MS = 7500;
const ADDRESSES = 254;
const SKIPPED = 7;
const MAIN = '192.168.1.0/24';
interface Range {
  label: string;
  first: number;
  last: number;
  total: number;
}
const MAIN_RANGE: Range = {
  label: MAIN,
  first: 0xc0a80100,
  last: 0xc0a801ff,
  total: ADDRESSES,
};
const scans = new Map<string, { at: number; cancelled?: number; range: Range }>();
let seq = 0;

const ipNum = (a: string): number | undefined => {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(a.trim());
  if (!m) return undefined;
  const o = m.slice(1).map(Number);
  if (o.some((x) => x > 255)) return undefined;
  return (
    ((o[0] ?? 0) * 16777216 + (o[1] ?? 0) * 65536 + (o[2] ?? 0) * 256 + (o[3] ?? 0)) >>> 0
  );
};
const isPrivate = (n: number): boolean =>
  n >>> 24 === 10 || n >>> 20 === 0xac1 || n >>> 16 === 0xc0a8;

/** A typed range: private and at most 1,024 addresses, or the plain words that say why not (D701). */
function parseRange(text: string): Range | { error: string } {
  const m = /^\s*(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})\s*$/.exec(text);
  const base = m ? ipNum(m[1] ?? '') : undefined;
  const prefix = m ? Number(m[2]) : -1;
  if (base === undefined || prefix < 0 || prefix > 32)
    return {
      error: 'Write the range like 192.168.2.0/24: an address, a slash and a size.',
    };
  const size = 2 ** (32 - prefix);
  const first = Math.floor(base / size) * size;
  const label = `${[24, 16, 8, 0].map((sh) => Math.floor(first / 2 ** sh) % 256).join('.')}/${prefix}`;
  const inside =
    (first >>> 24 === 10 && prefix >= 8) ||
    (first >>> 20 === 0xac1 && prefix >= 12) ||
    (first >>> 16 === 0xc0a8 && prefix >= 16);
  if (!inside)
    return {
      error: `${label} is not a private range. crsp scans only 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16, never the internet.`,
    };
  if (size > 1024)
    return {
      error: `${label} has ${size.toLocaleString('en-US')} addresses. crsp scans at most 1,024 at a time, so use /22 or a smaller range.`,
    };
  return { label, first, last: first + size - 1, total: prefix >= 31 ? size : size - 2 };
}

const modeOf = (): 'controller' | 'remote' | 'remote-none' =>
  kept() === 'remote'
    ? 'remote'
    : kept() === 'remote-none'
      ? 'remote-none'
      : 'controller';
/** The pool machine that runs the scan when the controller cannot see the network (D703): Raspberry Pi 5, at 192.168.1.14. */
const RPI = ipNum('192.168.1.14') ?? 0;
function sourceOf(r: Range): NetworkScanResult['source'] {
  const mode = modeOf();
  if (mode === 'controller') return { kind: 'controller' };
  if (mode === 'remote' && r.first <= RPI && r.last >= RPI)
    return { kind: 'machine', name: 'Raspberry Pi 5' };
  return { kind: 'none' };
}

function stateOf(id: string): NetworkScanResult | undefined {
  const sc = scans.get(id);
  if (!sc) return undefined;
  const source = sourceOf(sc.range);
  const t = Math.min((sc.cancelled ?? Date.now()) - sc.at, TOTAL_MS);
  const empty = kept() === 'empty' || source.kind === 'none';
  const inRange = (m: FoundMachine) => {
    const n = ipNum(m.address) ?? 0;
    return n >= sc.range.first && n <= sc.range.last && !ignored.has(m.id);
  };
  return {
    id,
    state:
      sc.cancelled !== undefined
        ? 'stopped'
        : source.kind === 'none' || t >= TOTAL_MS
          ? 'done'
          : 'scanning',
    network: sc.range.label,
    scanned: source.kind === 'none' ? 0 : Math.floor((sc.range.total * t) / TOTAL_MS),
    total: sc.range.total,
    found: empty
      ? []
      : timeline()
          .filter((r) => r.at <= t && inRange(r.m))
          .map((r) => r.m),
    skipped:
      empty || sc.range.first > MAIN_RANGE.first || sc.range.last < MAIN_RANGE.last
        ? 0
        : Math.floor((SKIPPED * t) / TOTAL_MS),
    source,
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
      rememberAllowed(enabled);
      return { enabled, ...(kept() === 'firewall' ? { firewall_blocked: true } : {}) };
    })
    .on(
      'POST',
      '/api/v1/network-scan',
      async (c: { body?: { range?: string; rescan?: boolean } }) => {
        if (c.body?.rescan) remoteLoginOn = true;
        if (!enabled)
          return {
            status: 403,
            error: {
              code: 'forbidden',
              message: 'Scanning the network is not allowed yet.',
            },
          };
        if (kept() === 'firewall') {
          await new Promise((r) => setTimeout(r, 900));
          return {
            status: 409,
            error: {
              code: 'firewall',
              message: 'The Windows firewall blocked the scan.',
            },
          };
        }
        let range = MAIN_RANGE;
        if (c.body?.range) {
          const r = parseRange(c.body.range);
          if ('error' in r)
            return { status: 422, error: { code: 'bad_range', message: r.error } };
          range = r;
        }
        const id = `scan-${++seq}`;
        scans.set(id, { at: Date.now(), range });
        return stateOf(id);
      },
    )
    .on(
      'GET',
      '/api/v1/network-scan/:id',
      (_c: unknown, p: Record<string, string>) =>
        stateOf(p.id ?? '') ?? {
          status: 404,
          error: { code: 'not_found', message: 'No such scan' },
        },
    )
    .on('POST', '/api/v1/network-scan/probe', (c: { body?: { address?: string } }) => {
      const a = (c.body?.address ?? '').trim();
      const n = ipNum(a);
      if (n === undefined)
        return {
          status: 422,
          error: {
            code: 'bad_address',
            message: 'Write the address like 192.168.1.40: four numbers with dots.',
          },
        };
      if (!isPrivate(n))
        return {
          status: 422,
          error: {
            code: 'bad_address',
            message: `${a} is not a private address. crsp looks only at 10.x.x.x, 172.16.x.x to 172.31.x.x and 192.168.x.x.`,
          },
        };
      const hit = timeline().find((r) => r.m.address === a)?.m;
      if (!hit)
        return {
          status: 404,
          error: {
            code: 'no_answer',
            message: `Nothing answered at ${a}. Check the address and that the machine is on.`,
          },
        };
      return hit;
    })
    .on('GET', '/api/v1/network-scan/ignored', () => ({ items: [...ignored.values()] }))
    .on('POST', '/api/v1/network-scan/ignored', (c: { body?: FoundMachine }) => {
      if (c.body?.id) ignored.set(c.body.id, c.body);
      keepIgnored();
      return { items: [...ignored.values()] };
    })
    .on(
      'DELETE',
      '/api/v1/network-scan/ignored/:id',
      (_c: unknown, p: Record<string, string>) => {
        ignored.delete(p.id ?? '');
        keepIgnored();
        return { items: [...ignored.values()] };
      },
    )
    .on(
      'DELETE',
      '/api/v1/network-scan/:id',
      (_c: unknown, p: Record<string, string>) => {
        const sc = scans.get(p.id ?? '');
        if (sc && sc.cancelled === undefined) sc.cancelled = Date.now();
        return undefined;
      },
    );
}

/** The SSH host key a machine shows, by address: the one the scan found (the join compares them, D697). */
export function hostPrintOf(address: string): string {
  const hit = timeline().find((r) => r.m.address === address)?.m;
  return hit?.ssh_print ?? printOf(address);
}

/** LOOK391: the found machine at an address (the machine Add a machine then adds), if the scan finds one there. */
export function foundAt(address: string): FoundMachine | undefined {
  return timeline().find((r) => r.m.address === address)?.m;
}
