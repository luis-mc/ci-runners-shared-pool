// The addresses of the Now area (LOOK176, port plan P16). One place writes them; links read them from here.
// The old Pool addresses (Live, Queue Analysis, Jobs, the old run and job pages) answer Not found: the owner chose
// no redirects (Q-X2, 05 Dec).
import { checksPath } from '../runs/checksWords';

export const NOW_ROOT = '/pool';
export const NOW_PAGE = '/pool/now';
export const HISTORY_PAGE = '/pool/history';
export const MACHINES_PAGE = '/pool/machines';
export const QUEUE_PAGE = '/analytics/queue';

export const runPath = (runId: number | string): string => `/pool/now/runs/${runId}`;
export const jobPath = (jobId: number | string): string => `/pool/now/jobs/${jobId}`;
export const machinePath = (machineId: string): string => `/pool/machines/${machineId}`;
export { checksPath };
