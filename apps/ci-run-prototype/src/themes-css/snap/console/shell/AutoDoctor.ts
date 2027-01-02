// The doctor runs by itself (CRSP665): when its last run is old, and when the pool changes for the worse (a runner
// that was ready is not). Nobody has to know to press Run checks to learn that the pool can run nothing.
import { useEffect, useRef } from 'react';
import { unwrap, useClient } from '../api/api';
import { useSession } from '../auth/session';
import type { PoolReady } from './PoolReady';

/** A run older than this is stale. */
export const DOCTOR_STALE_MS = 10 * 60 * 1000;

export function isStale(lastRunAt: string | undefined, now: number): boolean {
  if (!lastRunAt) return true;
  const t = Date.parse(lastRunAt);
  return Number.isNaN(t) || now - t > DOCTOR_STALE_MS;
}

/** The part of the pool state that says a run is due: runners that are not ready, and how many. `undefined` while
 * every runner is ready or the pool is not known. */
export function poolSignature(pool: PoolReady | undefined): string | undefined {
  return pool && pool.total > 0 && pool.ready < pool.total
    ? `${pool.ready}/${pool.total}`
    : undefined;
}

/** Starts one doctor run in the background each time the pool signature changes to a new one that is a problem. */
export function useAutoDoctor(pool: PoolReady | undefined): void {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const last = useRef<string | undefined>(undefined);
  const sig = poolSignature(pool);
  useEffect(() => {
    if (!admin || sig === undefined || last.current === sig) return;
    last.current = sig;
    void unwrap(client.POST('/api/v1/doctor/runs', { body: {} })).catch(() => undefined);
  }, [admin, sig, client]);
}
