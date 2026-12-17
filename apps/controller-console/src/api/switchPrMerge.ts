// LOOK438 (console port T0, D805): Merge them for me. The signature is final; T13 imports it and port T8 builds
// POST /api/v1/switch-prs/merge. Until then merge answers no result: T13 (or T8) replaces the body with the call.
// A result with needs_review true stays open: the page offers Open on GitHub (html_url).
import { useCallback, useState } from 'react';
import { type Schemas } from './api';

export type SwitchPrMergeResult = Schemas['SwitchPrMergeResult'];

export function useSwitchPrMerge(): {
  /** Merges the pull requests Turn on opened for these repositories; answers the state of each after the press. */
  merge: (repositoryIds: readonly number[]) => Promise<SwitchPrMergeResult[]>;
  /** The last answer, absent before the first press. */
  result: SwitchPrMergeResult[] | undefined;
  /** merge runs: the button is disabled and says so. */
  busy: boolean;
} {
  const [result, setResult] = useState<SwitchPrMergeResult[] | undefined>(undefined);
  const merge = useCallback((repositoryIds: readonly number[]) => {
    void repositoryIds;
    const none: SwitchPrMergeResult[] = [];
    setResult(none);
    return Promise.resolve(none);
  }, []);
  return { merge, result, busy: false };
}
