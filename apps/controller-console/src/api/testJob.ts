// LOOK438 (console port T0, D800): Run a test job now. The signature is final; T13 imports it and port T8 builds
// POST and GET /api/v1/test-jobs. Until then the hook reads empty and start does nothing: T13 (or T8) replaces the
// body with the calls, read again every second until every job has passed or failed.
import { useCallback } from 'react';
import { type Schemas } from './api';
import { type Loaded } from './hooks';

export type TestJob = Schemas['TestJob'];

export function useTestJob(repositoryIds: readonly number[]): {
  /** The test jobs of these repositories (TestJob.run_id is the run each is stored as). */
  result: Loaded<TestJob[]>;
  /** Starts one test job per repository. */
  start: () => Promise<void>;
  /** start runs: the button is disabled and says so. */
  busy: boolean;
} {
  void repositoryIds;
  const start = useCallback(async () => {}, []);
  return { result: { state: 'ready', data: [], loadedAt: 0 }, start, busy: false };
}
