// Repositories that refresh by themselves (CRSP497 C). The person changes the App's repositories on GitHub and comes
// back: the page reads the list again when the tab regains focus or becomes visible, when it opens from GitHub's
// return (setup_action or installation_id in the address), and after each wizard Done. While GitHub's page is open
// (the person pressed "Add a repository") it reads every 5 s until the list changes, and gives up after 5 minutes
// with a "Try again" button. The controller keeps a user's GitHub listing for up to a minute and refreshes it in
// the background, so one read on return is not enough: the poll is what makes the new repository show up.
import { useCallback, useEffect, useRef, useState } from 'react';

export const GITHUB_POLL_MS = 5_000;
export const GITHUB_POLL_LIMIT_MS = 5 * 60_000;

/** True when the page was opened from GitHub's return after an install or a change of repositories. */
export function openedFromGitHub(search: string = window.location.search): boolean {
  const q = new URLSearchParams(search);
  return q.has('setup_action') || q.has('installation_id');
}

export interface GitHubRefresh {
  /** A read the page did not ask for by itself is running: "Checking GitHub for your repositories...". */
  checking: boolean;
  /** GitHub's page is open and the list is read every 5 s. */
  watching: boolean;
  /** The 5 minutes passed without a change: the page shows "Try again". */
  gaveUp: boolean;
  /** Read once now. */
  check: () => void;
  /** GitHub's page was opened: read every 5 s until the list changes, for at most 5 minutes. */
  watch: () => void;
}

/**
 * `read` reads the list, keeps it on the page and returns a signature of it (the repository ids, say). A change of
 * the signature ends the watch. Reads never overlap; a read that fails keeps the old list and the watch goes on.
 */
export function useGitHubRefresh(
  read: () => Promise<string>,
  {
    enabled = true,
    current,
  }: {
    enabled?: boolean;
    /** The signature of the list the page shows now (read by the page itself): the base a change is told from. */
    current?: string | undefined;
  } = {},
): GitHubRefresh {
  const readRef = useRef(read);
  readRef.current = read;
  const currentRef = useRef(current);
  currentRef.current = current;
  const [checking, setChecking] = useState(false);
  const [watching, setWatching] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const busy = useRef(false);
  const alive = useRef(true);
  const last = useRef<string | undefined>(undefined);
  const watch = useRef<
    { since: number; timer?: ReturnType<typeof setTimeout> } | undefined
  >(undefined);

  const stopWatch = useCallback(() => {
    if (watch.current?.timer !== undefined) clearTimeout(watch.current.timer);
    watch.current = undefined;
    if (alive.current) setWatching(false);
  }, []);

  const once = useCallback(async (): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    try {
      const sig = await readRef.current();
      if (!alive.current) return;
      const before = last.current ?? currentRef.current;
      const changed = before !== undefined && sig !== before;
      last.current = sig;
      if (changed && watch.current) stopWatch();
    } catch {
      // The old list stays; the next focus, poll or Try again reads it again.
    } finally {
      busy.current = false;
      if (alive.current) setChecking(false);
    }
  }, [stopWatch]);

  const tick = useCallback(() => {
    const w = watch.current;
    if (!w || !alive.current) return;
    if (Date.now() - w.since >= GITHUB_POLL_LIMIT_MS) {
      stopWatch();
      setGaveUp(true);
      return;
    }
    void once().then(() => {
      if (watch.current === w) w.timer = setTimeout(tick, GITHUB_POLL_MS);
    });
  }, [once, stopWatch]);

  const startWatch = useCallback(() => {
    stopWatch();
    setGaveUp(false);
    const w: { since: number; timer?: ReturnType<typeof setTimeout> } = {
      since: Date.now(),
    };
    watch.current = w;
    setWatching(true);
    w.timer = setTimeout(tick, GITHUB_POLL_MS);
  }, [stopWatch, tick]);

  // Opened from GitHub's return: read now and keep reading until the list changes. The controller may answer the
  // first reads with its last copy while it asks GitHub; the address is read once, before the page cleans it.
  const [fromGitHub] = useState(() => openedFromGitHub());
  useEffect(() => {
    if (!enabled || !fromGitHub) return;
    void once();
    startWatch();
  }, [enabled, fromGitHub, once, startWatch]);

  useEffect(() => {
    if (!enabled) return;
    const back = () => {
      if (document.visibilityState === 'hidden') return;
      void once();
    };
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', back);
    return () => {
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', back);
    };
  }, [enabled, once]);

  useEffect(() => {
    // StrictMode mounts twice: the second mount is alive again.
    alive.current = true;
    return () => {
      alive.current = false;
      if (watch.current?.timer !== undefined) clearTimeout(watch.current.timer);
      watch.current = undefined;
    };
  }, []);

  return {
    checking,
    watching,
    gaveUp,
    check: () => {
      setGaveUp(false);
      void once();
    },
    watch: startWatch,
  };
}
