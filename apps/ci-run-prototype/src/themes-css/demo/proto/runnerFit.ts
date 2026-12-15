// LOOK365: the fake controller side of GET /api/v1/machines/{machineId}/runner-fit (CRSP812). The answer follows the
// machine's own numbers: what its budget allows, what its runners already hold, what one more runner of the size needs.
//
// Review switch (Add runners page): `?fit=room|tight|full|measuring|unknown` forces that case for every machine.
import { MACHINES, type MachineDef } from '../../../fleet';
import { hardwareOf } from './added';
import type { Mock } from '../fixtures';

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

/**
 * What one kept runner of a size holds: the runner model's sizes everywhere (LOOK372, D647, D651: Small 2 CPUs and
 * 4 GB, Medium 4 and 8, Large 8 and 16; words.ts SIZE_WORD).
 */
const NEED: Record<string, { cpus: number; memory_gib: number; disk_gib: number }> = {
  small: { cpus: 2, memory_gib: 4, disk_gib: 8 },
  medium: { cpus: 4, memory_gib: 8, disk_gib: 12 },
  large: { cpus: 8, memory_gib: 16, disk_gib: 20 },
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

type Host = Pick<MachineDef, 'cores' | 'memoryGb' | 'cpuBudget' | 'memoryBudget' | 'os' | 'runners'>;

function compute(
  id: string,
  os: string,
  size: string,
  forced: string | null,
): Fit | undefined {
  const m = MACHINES.find((x) => x.id === id);
  if (!m) return undefined;
  return computeFor(m, os, size, forced);
}

function computeFor(m: Host, os: string, size: string, forced: string | null): Fit {
  const need = NEED[size] ?? NEED.medium!;
  // Kept runners only: a Linux job in a fresh container holds nothing while it waits (D89).
  const mine = m.runners.filter((r) => r.backend !== 'container').length;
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

/** LOOK393 (D712): the room a machine that has not joined yet is likely to have, from what the scan saw; only an estimate. */
export function estimateFor(name: string, os: string, size: string): Fit {
  const hw = hardwareOf(name);
  const host: Host = {
    os: os as MachineDef['os'],
    cores: hw.cores,
    memoryGb: hw.gb,
    cpuBudget: 60,
    memoryBudget: 85,
    runners: [],
  };
  const f = computeFor(host, os, size, null);
  return { ...f, basis: 'measuring', recommended: recommend(f.fits_more, undefined) };
}

export function installRunnerFit(mock: Mock): void {
  mock.on('GET', '/api/v1/runner-fit-estimate', (c: { query: Q }) =>
    estimateFor(c.query.get('name') ?? '', c.query.get('os') ?? 'windows', c.query.get('size') ?? 'medium'),
  );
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
