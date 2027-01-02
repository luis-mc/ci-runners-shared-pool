// The controller answers the runner model needs (RES23 D87 to D96). The Review of Turn on (`PoolReview`) and the machine's jobs
// model (`MachineJobsModel`, LOOK475) are typed by the contract; the few calls that are not go through an untyped view of the client.
import type { ApiClient } from '@snap/contract';
import { unwrap, type Schemas } from '../../api/api';
import type { ModelWait, SizeName, System } from './words';

/**
 * GET /api/v1/machines/{id}/jobs-model (LOOK475): how this machine runs each system's jobs, what its CI budget holds, what runs now
 * and what waits. The contract types it; the page reads it for the Overview panes and for the share slider's jobs line.
 */
export type MachineJobsModel = Schemas['MachineJobsModel'];

/** LOOK461 (D821): one line of the runners crsp suggests for a machine. GET /api/v1/machines/{id}/runner-proposal. */
export interface ProposalLine {
  id: string;
  system: System;
  kind: 'persistent' | 'ephemeral';
  how: string;
  available: boolean;
  why: string;
  fix?: { label: string; to: string };
  /** CRSP831: why an "On" per-job line makes no runner for a queued job now; absent when nothing waits. */
  waiting?: string;
  max: number;
  up_to: boolean;
  /**
   * LOOK511: only the Linux container line. How many typical Linux jobs the share holds at once, worked out by the controller (the console
   * never works it out); 0 means the share is too small and the line cannot be turned On.
   */
  at_once?: number;
  suggested: ProposalCount;
  made: ProposalCount;
}

/**
 * The count of a line. A per-job line has no size of its own: `cap` is "Never bigger than" ('' = no limit), and `count` is how many may run
 * at once (0 is Off). LOOK511: the Linux container line also has `enabled` (the switch) and `max_at_once` (the limit chosen in Advanced; null
 * is Automatic).
 */
export interface ProposalCount {
  count: number;
  size: SizeName;
  cap: SizeName | '';
  enabled?: boolean;
  max_at_once?: number | null;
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
