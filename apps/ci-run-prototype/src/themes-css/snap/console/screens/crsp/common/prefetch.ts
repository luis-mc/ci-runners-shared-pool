// CRSP960: a link to a run, a job or a commit's checks is read when the pointer or the focus reaches it, so the press
// opens the page with its data. One listener for the whole console.
import { useEffect } from 'react';
import { unwrap, useClient } from '../../../api/api';
import { checksKey, jobKey, keep, peek, runKey } from '../../../api/cache';

export function useHoverPrefetch(): void {
  const client = useClient();
  useEffect(() => {
    const asked = new Set<string>();
    const read = (key: string, load: () => Promise<unknown>) => {
      if (asked.has(key) || peek(key)) return;
      asked.add(key);
      load()
        .then((d) => keep(key, d))
        .catch(() => undefined)
        .finally(() => asked.delete(key));
    };
    const over = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!a) return;
      const url = new URL((a as HTMLAnchorElement).href, window.location.href);
      const run = /^\/runs\/(\d+)(?:\/jobs\/(\d+))?$/.exec(url.pathname);
      if (run) {
        const runId = Number(run[1]);
        read(runKey(runId), () =>
          unwrap(
            client.GET('/api/v1/runs/{runId}', {
              params: { path: { runId }, query: {} },
            }),
          ),
        );
        const jobId = Number(run[2]);
        if (jobId)
          read(jobKey(jobId), () =>
            unwrap(client.GET('/api/v1/jobs/{jobId}', { params: { path: { jobId } } })),
          );
        return;
      }
      const checks = /^\/commits\/([0-9a-f]+)\/checks$/.exec(url.pathname);
      if (checks) {
        const sha = checks[1] as string;
        const repository = url.searchParams.get('repository') ?? undefined;
        read(checksKey(sha, repository), () =>
          unwrap(
            client.GET('/api/v1/commits/{sha}/checks', {
              params: { path: { sha }, ...(repository ? { query: { repository } } : {}) },
            }),
          ),
        );
      }
    };
    document.addEventListener('pointerover', over);
    document.addEventListener('focusin', over);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('focusin', over);
    };
  }, [client]);
}
