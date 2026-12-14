// LOOK365: the fake controller side of GET /api/v1/machines/{machineId}/runner-fit (CRSP812). The answer follows the
// machine's own numbers: what its budget allows, what its runners already hold, what one more runner of the size needs.
//
// Review switch (Add runners page): `?fit=room|tight|full|measuring|unknown` forces that case for every machine.
import { MACHINES } from '../../../fleet';
import type { Mock } from '../fixtures';
import { keptAdded, res23 } from './world';

type Q = URLSearchParams;
interface Fit {
  need: { cpus: number; memory_gib: number; disk_gib?: number };
  held: {
    size: string;
    count: number;
    reserved_cpus: number;
    reserved_memory_gib: number;
  }[];
  capacity_cpus: number;
  capacity_memory_gib: number;
  fits_more: number;
  recommended: {
    count: number;
    reason: string;
    reason_code: 'busiest_week' | 'no_history';
  };
  basis: 'measured' | 'measuring' | 'unknown';
  known: boolean;
  short?: 'memory' | 'cpu' | 'both' | 'docker';
  frees?: ('smaller_size' | 'remove_runner' | 'larger_budget')[];
}

/** What one runner of a size needs (medium shown; the page asks for medium until it has a size field). */
const NEED: Record<string, { cpus: number; memory_gib: number; disk_gib: number }> = {
  small: { cpus: 0.5, memory_gib: 1, disk_gib: 8 },
  medium: { cpus: 0.5, memory_gib: 2, disk_gib: 12 },
  large: { cpus: 1, memory_gib: 4, disk_gib: 20 },
};
/** LOOK368: in the small pool of `?world=res23` a kept runner has the runner model's sizes (words.ts SIZE_WORD). */
const MODEL_NEED: Record<string, { cpus: number; memory_gib: number; disk_gib: number }> = {
  small: { cpus: 1, memory_gib: 2, disk_gib: 8 },
  medium: { cpus: 2, memory_gib: 4, disk_gib: 12 },
  large: { cpus: 4, memory_gib: 8, disk_gib: 20 },
};
/** Most jobs for a system waiting or running at once in the last 7 days (owner D633). */
const BUSIEST: Record<string, number> = { linux: 3, windows: 2, macos: 1 };
/** The memory the Docker VM of a Windows host holds for Linux runners. */
const DOCKER_VM_GIB = 32;

const recommend = (room: number, busiest: number | undefined): Fit['recommended'] =>
  busiest === undefined
    ? {
        count: Math.min(room, 2),
        reason: 'no job history yet',
        reason_code: 'no_history',
      }
    : {
        count: room >= 1 ? Math.min(room, Math.max(1, busiest)) : 0,
        reason: `up to ${busiest} jobs waited or ran at once in the last 7 days`,
        reason_code: 'busiest_week',
      };

function compute(
  id: string,
  os: string,
  size: string,
  forced: string | null,
): Fit | undefined {
  const m = MACHINES.find((x) => x.id === id);
  if (!m) return undefined;
  const world = res23();
  const need = (world ? MODEL_NEED[size] : NEED[size]) ?? NEED.medium!;
  const mine = world ? (keptAdded().includes(m.id) ? 1 : 0) : m.runners.length;
  const capCpu = Math.round(((m.cores * m.cpuBudget) / 100) * 10) / 10;
  const hostMem = (m.memoryGb * m.memoryBudget) / 100;
  const viaDocker = m.os === 'windows' && os === 'linux';
  const capMem =
    Math.round((viaDocker ? Math.min(hostMem, DOCKER_VM_GIB) : hostMem) * 10) / 10;
  const heldCpu = mine * need.cpus;
  const heldMem = mine * need.memory_gib;
  const byCpu = Math.floor((capCpu - heldCpu) / need.cpus + 1e-9);
  const byMem = Math.floor((capMem - heldMem) / need.memory_gib + 1e-9);
  let fits = Math.max(0, Math.min(byCpu, byMem));
  let basis: Fit['basis'] = 'measured';
  let known = true;
  let busiest: number | undefined = BUSIEST[os] ?? 2;
  let short: Fit['short'];
  const base = {
    need: { cpus: need.cpus, memory_gib: need.memory_gib, disk_gib: need.disk_gib },
    held: [
      {
        size,
        count: mine,
        reserved_cpus: heldCpu,
        reserved_memory_gib: heldMem,
      },
    ],
    capacity_cpus: capCpu,
    capacity_memory_gib: capMem,
  };
  if (forced === 'room') fits = 6;
  else if (forced === 'tight') {
    fits = 2;
    busiest = 4;
  } else if (forced === 'full') fits = 0;
  else if (forced === 'measuring') {
    fits = 4;
    basis = 'measuring';
    busiest = undefined;
  } else if (forced === 'unknown') {
    fits = 0;
    basis = 'unknown';
    known = false;
    busiest = undefined;
  }
  if (known && fits === 0)
    short =
      forced === 'full'
        ? 'memory'
        : byMem <= byCpu
          ? viaDocker
            ? 'docker'
            : 'memory'
          : 'cpu';
  return {
    ...base,
    fits_more: fits,
    recommended: known
      ? recommend(fits, busiest)
      : { count: 1, reason: 'no job history yet', reason_code: 'no_history' },
    basis,
    known,
    ...(short
      ? {
          short,
          frees: ['smaller_size', 'remove_runner', 'larger_budget'] as Fit['frees'],
        }
      : {}),
  } as Fit;
}

export function installRunnerFit(mock: Mock): void {
  mock.on(
    'GET',
    '/api/v1/machines/:id/runner-fit',
    (c: { query: Q }, p: Record<string, string>) => {
      const forced = new URL(window.location.href).searchParams.get('fit');
      const fit = compute(
        decodeURIComponent(p.id ?? ''),
        c.query.get('os') ?? 'linux',
        c.query.get('size') ?? 'medium',
        forced,
      );
      return (
        fit ?? { status: 404, error: { code: 'not_found', message: 'No such machine' } }
      );
    },
  );
}
