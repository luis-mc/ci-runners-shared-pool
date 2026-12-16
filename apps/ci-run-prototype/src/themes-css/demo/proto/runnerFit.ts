// LOOK365: the fake controller side of GET /api/v1/machines/{machineId}/runner-fit (CRSP812). The answer follows the
// machine's own numbers: its whole CI budget and the Largest job asked for (LOOK394: nothing is reserved per runner).
//
// Review switch: `?fit=tight|full|measuring|unknown` forces that case for every machine.
import { MACHINES, type MachineDef } from '../../../fleet';
import { hardwareOf } from './added';
import type { Mock } from '../fixtures';
import { limitOf } from './runnerLimits';

type Q = URLSearchParams;
// LOOK394 (D718, D720): one CI budget per machine is shared by all its jobs; a persistent runner reserves nothing. Its size is the
// Largest job one of its jobs may be, so the only refusal left is a Largest job above the whole budget.
interface Fit {
  /** The Largest job asked for. */
  need: { cpus: number; memory_gib: number; disk_gib?: number };
  /** The whole CI budget of the machine, for the system asked for. */
  capacity_cpus: number;
  capacity_memory_gib: number;
  /** The Largest job is not above the whole budget. */
  size_fits: boolean;
  /** Jobs of this system that may run at once on the machine (its limit). */
  at_once: number;
  recommended: {
    count: number;
    reason: string;
    reason_code: 'busiest_week' | 'no_history';
  };
  basis: 'measured' | 'measuring' | 'unknown';
  known: boolean;
}

/**
 * What one persistent runner of a size holds: the runner model's sizes everywhere (LOOK372, D647, D651: Small 2 CPUs and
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

const recommend = (cap: number, busiest: number | undefined): Fit['recommended'] =>
  busiest === undefined
    ? {
        count: Math.min(cap, 2),
        reason: 'no job history yet',
        reason_code: 'no_history',
      }
    : {
        count: Math.min(cap, Math.max(1, busiest)),
        reason: `up to ${busiest} ${busiest === 1 ? 'job' : 'jobs'} waited or ran at once in the last 7 days`,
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
  return computeFor(m, os, size, forced, limitOf(id, os as 'windows' | 'macos' | 'linux'));
}

function computeFor(m: Host, os: string, size: string, forced: string | null, atOnce: number): Fit {
  const need = NEED[size] ?? NEED.medium!;
  const capCpu = Math.round((m.cores * m.cpuBudget) / 100);
  const hostMem = (m.memoryGb * m.memoryBudget) / 100;
  const viaDocker = m.os === 'windows' && os === 'linux';
  const capMem =
    Math.round(viaDocker ? Math.min(hostMem, DOCKER_VM_GIB) : hostMem);
  let sizeFits = need.cpus <= capCpu && need.memory_gib <= capMem;
  let basis: Fit['basis'] = 'measured';
  let known = true;
  let busiest: number | undefined = BUSIEST[os] ?? 2;
  if (forced === 'tight') busiest = 4;
  else if (forced === 'full') sizeFits = false;
  else if (forced === 'measuring') {
    basis = 'measuring';
    busiest = undefined;
  } else if (forced === 'unknown') {
    basis = 'unknown';
    known = false;
    busiest = undefined;
  }
  return {
    need: { cpus: need.cpus, memory_gib: need.memory_gib, disk_gib: need.disk_gib },
    capacity_cpus: capCpu,
    capacity_memory_gib: capMem,
    size_fits: sizeFits,
    at_once: atOnce,
    recommended: known
      ? recommend(atOnce, busiest)
      : { count: 1, reason: 'no job history yet', reason_code: 'no_history' },
    basis,
    known,
  };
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
  const f = computeFor(host, os, size, null, 2);
  return { ...f, basis: 'measuring', recommended: recommend(f.at_once, undefined) };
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
