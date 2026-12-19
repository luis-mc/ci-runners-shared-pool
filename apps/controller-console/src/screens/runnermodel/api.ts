// The controller answers the runner model needs (RES23 D87 to D96). The Review of Turn on is typed by the contract
// (`PoolReview`); the machine's jobs model is not in it yet, so those calls go through an untyped view of the client.
import type { ApiClient } from '@crsp/contract';
import { unwrap, type Schemas } from '../../api/api';
import type { ModelWait, SizeName, System } from './words';

/** GET /api/v1/machines/{id}/jobs-model: how this machine runs each system's jobs and what its CI budget holds. */
export interface MachineJobsModel {
  machine_id: string;
  systems: {
    os: System;
    /** container: a fresh container per job (D87); kept: a persistent runner, cleaned between jobs. */
    how: 'container' | 'kept';
    /** Linux on a machine without Docker keeps its runner on the machine. */
    no_docker?: boolean;
    /** Persistent runners of this system on the machine, and their Largest job (D720). */
    kept?: { count: number; size: SizeName };
  }[];
  budget: {
    cpus: number;
    memory_gb: number;
    /** D646: the machine's own CPUs and GB, so the budget reads "10 of 16 CPUs and 24 of 32 GB". */
    total_cpus: number;
    total_memory_gb: number;
    basis: 'measured' | 'measuring';
    recommended?: { cpus: number; memory_gb: number };
    hours_left?: number;
  };
  /** D718, D721: jobs of each system that may run at once. Nothing is reserved by a limit, a runner or a system. */
  limits: Partial<Record<System, number>>;
  /** What the jobs running now use of the one budget, by system. */
  now: Partial<Record<System, { jobs: number; cpus: number; gb: number }>>;
  /** Jobs that do not fit now and wait for room. */
  waiting: { os: System; jobs: number; cpus: number; gb: number }[];
  /** The limits added up. */
  slots: number;
  capacity: {
    cpus: { used: number; free: number };
    memory_gb: { used: number; free: number };
  };
  /** D91: Docker answers on the machine, and whether Linux jobs run in containers there. */
  docker: boolean;
  linux_containers: boolean;
  recycle: { jobs: number; days: number };
  /**
   * LOOK388 (D683): a Windows machine whose Linux containers run in WSL2 has a WSL memory cap in `.wslconfig`. `cap_gb` is
   * missing when the file sets none; `spare_gb` is what the PC can spare for WSL after what it uses (`pc_uses_gb`).
   */
  wsl?: { cap_gb?: number; spare_gb: number; pc_uses_gb: number };
}

/** LOOK461 (D821): one line of the runners crsp suggests for a machine. GET /api/v1/machines/{id}/runner-proposal. */
export interface ProposalLine {
  id: string;
  system: System;
  kind: 'persistent' | 'ephemeral';
  how: string;
  available: boolean;
  why: string;
  fix?: { label: string; to: string };
  max: number;
  up_to: boolean;
  /** A per-job line (ephemeral) has count 1 (On) or 0 (Off) and no size of its own: `cap` is "Never bigger than" ('' = no limit). */
  suggested: { count: number; size: SizeName; cap: SizeName | '' };
  made: { count: number; size: SizeName; cap: SizeName | '' };
}

export interface RunnerProposalData {
  machine_id: string;
  machine_name: string;
  /** pending: nothing is made yet; approved: the person made runners, the lines hold what is made. */
  state: 'pending' | 'approved';
  share_pct: number;
  budget: { cpus: number; memory_gb: number };
  lines: ProposalLine[];
  /** LOOK463 (D823): the job sizes crsp learned (Job sizes): Linux job classes and the typical job of each system; a system without one has none. */
  learned: {
    classes: { id: 'light' | 'normal' | 'heavy'; cpus: number; gb: number }[];
    typical: Partial<Record<System, { cpus: number; gb: number }>>;
  };
  /** The share moved since the person approved, and crsp suggests another count: asked again, never changed by itself. */
  difference?: { text: string[]; ids: string[] };
}

/** One line of the Review of Turn on (D90, D96, D807, D808): the contract's `PoolReviewItem`; each kind sets the fields it names. */
export type ReviewItem = Schemas['PoolReviewItem'];

/** The Review of one repository (contract `PoolReview`): items, the pull request, the secrets that stay in GitHub, needs and the spare line. */
export type PoolReview = Schemas['PoolReview'];

export interface KeptRunnerSettings {
  recycle_jobs: number;
  recycle_days: number;
}

/** The prototype field a waiting job carries next to `wait_reason`: the one ranked reason of RES23 Q13. */
export interface WithModelWait {
  wait_model?: ModelWait;
}

type Loose = {
  GET: (path: string, init?: unknown) => never;
  PUT: (path: string, init?: unknown) => never;
  POST: (path: string, init?: unknown) => never;
};

export const modelGet = <T>(client: ApiClient, path: string, signal?: AbortSignal) =>
  unwrap<T>((client as unknown as Loose).GET(path, signal ? { signal } : undefined));

export const modelPost = <T>(client: ApiClient, path: string, body: unknown) =>
  unwrap<T>((client as unknown as Loose).POST(path, { body }));

export const modelPut = <T>(client: ApiClient, path: string, body: unknown) =>
  unwrap<T>((client as unknown as Loose).PUT(path, { body }));
