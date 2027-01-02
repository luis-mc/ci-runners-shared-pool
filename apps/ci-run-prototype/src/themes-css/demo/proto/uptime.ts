// LOOK388: the uptime of each demo machine (GET /api/v1/machines/{id}/uptime). Every machine of `fleet.ts` has its own times
// it took no jobs, so its Events tab is never empty; the percentages follow from those times. Clock times are in the
// simulated day (`protoClock.isoAtClock`: day offset, hour, minute).
import { MACHINES } from '../../../fleet';
import type { Mock } from '../fixtures';
import { protoClock } from './clock';
import { machineHealth } from '../fixtures';

interface Gap {
  from: [number, number, number];
  to?: [number, number, number];
  offline: boolean;
  reason: string;
}

const GAPS: Record<string, Gap[]> = {
  gameroompc: [
    { from: [-2, 22, 0], to: [-2, 23, 30], offline: false, reason: 'mode_paused' },
    { from: [-6, 3, 10], to: [-6, 3, 50], offline: true, reason: 'controller_stopped' },
  ],
  macmini: [
    { from: [-1, 14, 5], to: [-1, 14, 17], offline: true, reason: 'heartbeat_lost' },
    { from: [-3, 9, 0], to: [-3, 12, 0], offline: false, reason: 'busy' },
  ],
  linuxsrv: [{ from: [-5, 4, 0], to: [-5, 8, 0], offline: false, reason: 'disk_low' }],
  winbuild: [
    { from: [-1, 21, 55], to: [-1, 22, 3], offline: true, reason: 'heartbeat_lost' },
    { from: [-4, 18, 0], to: [-4, 19, 0], offline: false, reason: 'tray_paused' },
  ],
  rpi5: [
    { from: [-2, 5, 30], to: [-2, 5, 55], offline: true, reason: 'heartbeat_lost' },
    { from: [-9, 12, 0], to: [-9, 12, 40], offline: true, reason: 'clock_skew' },
  ],
};

const at = (c: [number, number, number]) => protoClock.isoAtClock(c[0], c[1], c[2]);

function uptime(id: string) {
  const gaps = GAPS[id] ?? [];
  const now = Date.parse(protoClock.iso(0));
  const periods = gaps
    .map((g) => ({
      started_at: at(g.from),
      ...(g.to ? { ended_at: at(g.to) } : {}),
      offline: g.offline,
      reason: g.reason,
    }))
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  const windows = [
    { window: '24h', span: 86_400 },
    { window: '7d', span: 7 * 86_400 },
    { window: '30d', span: 30 * 86_400 },
  ].map(({ window, span }) => {
    const lo = now - span * 1000;
    // offlineOnly: the seconds it was offline; otherwise every second it took no jobs (offline or not).
    const within = (offlineOnly: boolean) =>
      periods.reduce((sum, p) => {
        if (offlineOnly && !p.offline) return sum;
        const a = Math.max(lo, Date.parse(p.started_at));
        const b = Math.min(now, p.ended_at ? Date.parse(p.ended_at) : now);
        return sum + Math.max(0, (b - a) / 1000);
      }, 0);
    const off = within(true);
    const none = within(false);
    return {
      window,
      covered_seconds: span,
      online_seconds: Math.round(span - off),
      taking_seconds: Math.round(span - none),
      uptime_pct: Math.round(((span - off) / span) * 1000) / 10,
      taking_pct: Math.round(((span - none) / span) * 1000) / 10,
    };
  });
  return {
    machine_id: id,
    watched: true,
    since: protoClock.isoAtClock(-40, 8, 0),
    windows,
    periods,
  };
}

/** The one demo problem of the pool: the machine's own flag (`Machine.problem`) and its health (days until a drive is full) say the same. */
export const DISK_FILLING = {
  machine: 'gameroompc',
  days: 12,
  problem: {
    kind: 'disk' as const,
    reason: 'A drive is filling: the system drive (C:) is full in about 12 days.',
  },
};

/** The health of one machine: the fixture's, with a drive filling only where the pool has that problem. */
function health(id: string) {
  const m = MACHINES.find((x) => x.id === id);
  const windows = m?.os === 'windows';
  return machineHealth({
    machine_id: id,
    received_at: protoClock.iso(-20),
    volumes: [
      {
        role: 'system',
        path: windows ? 'C:\\' : '/',
        total_bytes: 500_000_000_000,
        free_bytes: id === DISK_FILLING.machine ? 60_000_000_000 : 200_000_000_000,
        free_pct: id === DISK_FILLING.machine ? 12 : 40,
        ...(id === DISK_FILLING.machine
          ? { days_until_full: DISK_FILLING.days }
          : { days_note: 'free space is not falling' }),
      },
    ],
  });
}

export function installUptime(mock: Mock): void {
  mock.on(
    'GET',
    '/api/v1/machines/:id/health',
    (_c: unknown, p: Record<string, string>) =>
      MACHINES.some((m) => m.id === decodeURIComponent(p.id ?? ''))
        ? health(decodeURIComponent(p.id ?? ''))
        : { status: 404, error: { code: 'not_found', message: 'No such machine' } },
  );
  mock.on(
    'GET',
    '/api/v1/machines/:id/uptime',
    (_c: unknown, p: Record<string, string>) => {
      const id = decodeURIComponent(p.id ?? '');
      return MACHINES.some((m) => m.id === id)
        ? uptime(id)
        : { status: 404, error: { code: 'not_found', message: 'No such machine' } };
    },
  );
}
