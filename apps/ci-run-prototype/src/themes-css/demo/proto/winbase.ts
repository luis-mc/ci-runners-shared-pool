// CRSP938 (owner 02 Jan): the fake controller side of the Windows bases on the Images page: the ISOs the Windows golden
// images are built from (docs/work/OPS133-windows-vm-backend.md, 2.3 Source). An image is keyed by ISO hash, so crsp holds
// several side by side; one is the default, the one jobs use. None of these paths is in the contract yet.
//   GET  /api/v1/windows/bases                    the list and the default
//   POST /api/v1/windows/bases                    { source: 'evaluation' | 'own', name?, size? } adds one
//   POST /api/v1/windows/bases/:id/download       downloads the evaluation again (retry, renew, rebuild), then builds
//   POST /api/v1/windows/bases/:id/stop           stops a running download, import or build
//   POST /api/v1/windows/bases/:id/default        makes it the default
// An own ISO is imported (copied) to the controller. The real build takes 45 to 90 minutes; here 8 seconds.
// Review switch `?winbase=none|downloading|building|expiring|expired|own|error` (default: evaluation Built and own ISO
// Building), kept for this tab.
import type { Mock } from '../fixtures';

const KEY = 'crsp-proto-winbase';
const MODES = [
  'two',
  'none',
  'downloading',
  'building',
  'expiring',
  'expired',
  'own',
  'error',
] as const;
type Mode = (typeof MODES)[number];

export type BaseState =
  | 'missing'
  | 'downloading'
  | 'importing'
  | 'building'
  | 'built'
  | 'expiring'
  | 'expired'
  | 'failed';
export interface WindowsBase {
  id: string;
  source: 'evaluation' | 'own';
  state: BaseState;
  edition?: string;
  iso_name: string;
  iso_hash: string;
  eval_ends_at?: string;
  done_bytes?: number;
  total_bytes?: number;
  error?: string;
}
export interface WindowsBases {
  items: WindowsBase[];
  default_id?: string;
}

const GB = 1e9;
const TOTAL = 5.6 * GB;
const DAY = 86_400_000;
const inDays = (d: number): string => new Date(Date.now() + d * DAY).toISOString();

const evaluation = (state: BaseState, more: Partial<WindowsBase> = {}): WindowsBase => ({
  id: 'eval',
  source: 'evaluation',
  state,
  edition: 'Windows Server 2025 Standard evaluation, Server Core',
  iso_name: 'windows-server-2025-eval-x64.iso',
  iso_hash: '9f2c4a81',
  ...more,
});
const own = (state: BaseState): WindowsBase => ({
  id: 'own',
  source: 'own',
  state,
  edition: 'Windows 11 Enterprise',
  iso_name: 'windows11-enterprise-volume.iso',
  iso_hash: '3be07d15',
});

interface Run {
  at: number;
  /** The review states stand still; what the person starts runs to the end. */
  hold: boolean;
  from: number;
  /** The row as it was; undefined for a row that was just added (stop removes it). */
  before: WindowsBase | undefined;
}
let list: WindowsBase[] | undefined;
let def: string | undefined;
const runs = new Map<string, Run>();

function start(m: Mode): void {
  def = 'own';
  const held = (id: string, from = 0): void => {
    runs.set(id, {
      at: performance.now(),
      hold: true,
      from,
      before: id === 'eval' ? evaluation('missing') : undefined,
    });
  };
  if (m === 'none') {
    list = [];
    def = undefined;
  } else if (m === 'own') list = [own('built')];
  else if (m === 'downloading') {
    list = [
      evaluation('downloading', { done_bytes: 2.1 * GB, total_bytes: TOTAL }),
      own('built'),
    ];
    held('eval', 2.1 * GB);
  } else if (m === 'building') {
    list = [evaluation('building'), own('built')];
    held('eval');
  } else if (m === 'expiring') {
    list = [evaluation('expiring', { eval_ends_at: inDays(9) }), own('built')];
    def = 'eval';
  } else if (m === 'expired') {
    list = [evaluation('expired', { eval_ends_at: inDays(-3) }), own('built')];
    def = 'eval';
  } else if (m === 'error')
    list = [
      evaluation('failed', {
        error: 'The connection to Microsoft dropped after 2.1 GB.',
      }),
      own('built'),
    ];
  else {
    list = [evaluation('built', { eval_ends_at: inDays(143) }), own('building')];
    def = 'eval';
    held('own');
  }
}

function advance(b: WindowsBase): WindowsBase {
  const run = runs.get(b.id);
  if (!run) return b;
  const seconds = (performance.now() - run.at) / 1000;
  if (b.state === 'downloading' || b.state === 'importing') {
    const done = run.from + seconds * (run.hold ? 0.004 * GB : 0.45 * GB);
    if (done < (b.total_bytes ?? TOTAL)) return { ...b, done_bytes: done };
    const { done_bytes: _done, total_bytes: _total, ...rest } = b;
    runs.set(b.id, { ...run, at: performance.now() });
    return { ...rest, state: 'building' };
  }
  if (b.state === 'building' && !run.hold && seconds > 8) {
    runs.delete(b.id);
    def ??= b.id;
    return {
      ...b,
      state: 'built',
      edition: b.edition ?? 'Windows Server 2025 Datacenter, Server Core',
      ...(b.source === 'evaluation' ? { eval_ends_at: inDays(180) } : {}),
    };
  }
  return b;
}

function read(): WindowsBases {
  if (!list) {
    const asked = new URL(window.location.href).searchParams.get(
      'winbase',
    ) as Mode | null;
    let mode: Mode = asked && MODES.includes(asked) ? asked : 'two';
    try {
      if (asked && MODES.includes(asked)) window.sessionStorage.setItem(KEY, asked);
      else mode = (window.sessionStorage.getItem(KEY) as Mode | null) ?? 'two';
    } catch {
      // No storage: the switch holds for this load only.
    }
    start(mode);
  }
  list = (list ?? []).map(advance);
  return { items: list, ...(def ? { default_id: def } : {}) };
}

function put(next: WindowsBase, before: WindowsBase | undefined): void {
  const items = read().items;
  list = items.some((b) => b.id === next.id)
    ? items.map((b) => (b.id === next.id ? next : b))
    : [...items, next];
  runs.set(next.id, { at: performance.now(), hold: false, from: 0, before });
}

export function installWindowsBase(mock: Mock): void {
  mock
    .on('GET', '/api/v1/windows/bases', () => read())
    .on(
      'POST',
      '/api/v1/windows/bases',
      (c: { body?: { source?: string; name?: string; size?: number } }) => {
        read();
        if (c.body?.source === 'own') {
          const { edition: _unknownUntilRead, ...row } = own('importing');
          put(
            {
              ...row,
              id: `own-${Date.now()}`,
              iso_name: c.body.name ?? '',
              iso_hash: 'b71f9c2e',
              done_bytes: 0,
              total_bytes: c.body.size ?? TOTAL,
            },
            undefined,
          );
        } else
          put(
            evaluation('downloading', { done_bytes: 0, total_bytes: TOTAL }),
            undefined,
          );
        return read();
      },
    )
    .on(
      'POST',
      '/api/v1/windows/bases/:id/download',
      (_c: unknown, params: Record<string, string>) => {
        const b = read().items.find((x) => x.id === params.id);
        if (b) put(evaluation('downloading', { done_bytes: 0, total_bytes: TOTAL }), b);
        return read();
      },
    )
    .on(
      'POST',
      '/api/v1/windows/bases/:id/stop',
      (_c: unknown, params: Record<string, string>) => {
        const id = params.id ?? '';
        read();
        const before = runs.get(id)?.before;
        runs.delete(id);
        list = (list ?? []).flatMap((b) => (b.id !== id ? [b] : before ? [before] : []));
        return read();
      },
    )
    .on(
      'POST',
      '/api/v1/windows/bases/:id/default',
      (_c: unknown, params: Record<string, string>) => {
        def = params.id;
        return read();
      },
    );
}
