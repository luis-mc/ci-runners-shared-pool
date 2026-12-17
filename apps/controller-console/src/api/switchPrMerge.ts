// Merge them for me (D805, port T13): crsp merges each pull request Turn on opened, on the person's press. A result with
// needs_review true stays open: the page offers Open on GitHub (html_url).
import { useCallback, useState } from 'react';
import { unwrap, useClient, type Schemas } from './api';
import { useCommand } from './hooks';

export type SwitchPrMergeResult = Schemas['SwitchPrMergeResult'];

export function useSwitchPrMerge(): {
  /** Merges the pull requests Turn on opened for these repositories; answers the state of each after the press. */
  merge: (repositoryIds: readonly number[]) => Promise<SwitchPrMergeResult[]>;
  /** The last answer, absent before the first press. */
  result: SwitchPrMergeResult[] | undefined;
  /** merge runs: the button is disabled and says so. */
  busy: boolean;
  /** Why the last press failed, in one line. */
  error: string | undefined;
} {
  const client = useClient();
  const [result, setResult] = useState<SwitchPrMergeResult[] | undefined>(undefined);
  const cmd = useCommand(async (repositoryIds: readonly number[]) => {
    const r = await unwrap(
      client.POST('/api/v1/switch-prs/merge', {
        body: { repository_ids: [...repositoryIds] },
      }),
    );
    setResult(r.items);
    return r.items;
  });
  const merge = useCallback(
    async (repositoryIds: readonly number[]) => (await cmd.run(repositoryIds)) ?? [],
    [cmd.run],
  );
  return { merge, result, busy: cmd.busy, error: cmd.error };
}
