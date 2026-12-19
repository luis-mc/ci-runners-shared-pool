// The controller answers the runner model needs (RES23 D87 to D96). The Review of Turn on (`PoolReview`) and the machine's jobs
// model (`MachineJobsModel`, LOOK475) are typed by the contract; the few calls that are not go through an untyped view of the client.
import type { ApiClient } from '@crsp/contract';
import { unwrap, type Schemas } from '../../api/api';
import type { ModelWait } from './words';

/**
 * GET /api/v1/machines/{id}/jobs-model (LOOK475): how this machine runs each system's jobs, what its CI budget holds, what runs now
 * and what waits. The contract types it; the page reads it for the Overview panes and for the share slider's jobs line.
 */
export type MachineJobsModel = Schemas['MachineJobsModel'];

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
