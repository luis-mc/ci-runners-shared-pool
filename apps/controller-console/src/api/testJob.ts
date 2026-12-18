// Run a test job now (D800, port T13): one small job of crsp's own for each repository, started by the person's press and read
// again every second until every job has passed or failed. The jobs are stored as runs (TestJob.run_id), so the overview counts them.
import { useCallback, useEffect, useRef, useState } from 'react';
import { unwrap, useClient, type Schemas } from './api';
import { useCommand, type Loaded } from './hooks';

export type TestJob = Schemas['TestJob'];

/** How often a running test job is read again. */
export const TEST_JOB_POLL_MS = 1000;

const finished = (j: TestJob) => j.state === 'passed' || j.state === 'failed';

export function useTestJob(repositoryIds: readonly number[]): {
  /** The test jobs of these repositories (TestJob.run_id is the run each is stored as). */
  result: Loaded<TestJob[]>;
  /** Starts one test job per repository. */
  start: () => Promise<void>;
  /** start runs: the button is disabled and says so. */
  busy: boolean;
  /** Why the last press failed, in one line. */
  error: string | undefined;
} {
  const client = useClient();
  const key = repositoryIds.join(',');
  const [jobs, setJobs] = useState<TestJob[]>([]);
  const [loadedAt, setLoadedAt] = useState(0);
  const ids = useRef(repositoryIds);
  ids.current = repositoryIds;
  const cmd = useCommand(async () => {
    const r = await unwrap(
      client.POST('/api/v1/test-jobs', { body: { repository_ids: [...ids.current] } }),
    );
    setJobs(r.items);
    setLoadedAt(Date.now());
  });
  const active = jobs.length > 0 && !jobs.every(finished);
  const read = useCallback(async () => {
    const r = await unwrap(
      client.GET('/api/v1/test-jobs', {
        params: { query: { repository_ids: [...ids.current] } },
      }),
    );
    setJobs(r.items);
    setLoadedAt(Date.now());
  }, [client]);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => void read().catch(() => undefined), TEST_JOB_POLL_MS);
    return () => clearInterval(t);
  }, [active, key, read]);
  const start = useCallback(async () => {
    await cmd.run();
  }, [cmd.run]);
  return {
    result: { state: 'ready', data: jobs, loadedAt },
    start,
    busy: cmd.busy,
    error: cmd.error,
  };
}
