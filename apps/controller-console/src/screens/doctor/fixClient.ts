// The Fix it client of the Doctor (LOOK171, port P23): what each action of a finding is called while it runs, which
// ones ask first, and the hook that starts a fix and reads it until it is done (POST /doctor/fixes, then
// GET /doctor/fixes/{fixId}). Fix all runs the fixes one by one (Q-D11).
import { useCallback, useEffect, useRef, useState } from 'react';
import { errorText, unwrap, useClient, type Schemas } from '../../api/api';

export type Finding = Schemas['DoctorFinding'];
type FixAction = Schemas['DoctorFixRequest']['action_id'];

interface FixWords {
  busyLabel: string;
  /** What crsp will do, for `Fix it: crsp will <does>.` */
  does: string;
  /** The fix removes something: it asks first and sends `confirm: true` (Q-D1). */
  asksFirst: boolean;
}

/** The actions that run through POST /doctor/fixes. `rerun_job` is not offered here (Q-D3: Re-run stays on the job page). */
export const FIX_WORDS: Partial<Record<string, FixWords>> = {
  resume_machine: {
    busyLabel: 'Resuming',
    does: 'let the machine take jobs again',
    asksFirst: false,
  },
  restart_agent: { busyLabel: 'Restarting', does: 'restart the agent', asksFirst: true },
  reconnect_via_peer: {
    busyLabel: 'Reconnecting',
    does: 'reconnect it through another machine',
    asksFirst: false,
  },
  start_engine: {
    busyLabel: 'Starting',
    does: 'start the container engine',
    asksFirst: false,
  },
  fix_container_dns: {
    busyLabel: 'Fixing',
    does: 'make the pool containers again with working DNS',
    asksFirst: false,
  },
  restart_runner_services: {
    busyLabel: 'Starting',
    does: "start crsp's runner services again, no other program",
    asksFirst: false,
  },
  clean_disk: {
    busyLabel: 'Cleaning up',
    does: 'remove unused images and the build cache, never volumes',
    asksFirst: true,
  },
  send_test_webhook: {
    busyLabel: 'Sending',
    does: 'ask GitHub for a test delivery',
    asksFirst: false,
  },
};

/** The id POST /doctor/fixes takes: the one the server served, else the check and the subject joined by `:`. */
export function findingId(f: Finding): string {
  return f.finding_id ?? `${f.check}:${f.subject.id}`;
}

/** The fix action of a finding that runs through the fix engine, or undefined. */
export function fixAction(f: Finding): FixAction | undefined {
  const id = f.action?.id;
  return id && FIX_WORDS[id] ? (id as FixAction) : undefined;
}

export const canFix = (f: Finding): boolean => fixAction(f) !== undefined;
export const asksFirst = (f: Finding): boolean =>
  FIX_WORDS[f.action?.id ?? '']?.asksFirst ?? false;

export type FixPhase = 'running' | 'done' | 'failed';
export interface FixState {
  phase: FixPhase;
  /** `DoctorFix.message`, or the reason the call failed. */
  message: string;
  /** The title of the finding it fixed: a fix that is done leaves the table, its result stays (LOOK237). */
  title?: string | undefined;
}

/** How long a running fix waits before it is asked again. */
export const FIX_POLL_MS = 1000;

/** CRSP829: how long one fix may run before the row says so (the server limits its own calls to less; this is the page's own limit). */
export const FIX_LIMIT_MS = 90_000;
export const fixLimitWords = (): string => `Did not finish in ${FIX_LIMIT_MS / 1000} s`;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface FixAllState {
  running: boolean;
  /** How many of the fixes finished. */
  done: number;
  total: number;
  /** The fix it stopped at, and why. */
  stoppedAt?: { title: string; message: string } | undefined;
  finished: boolean;
}

const IDLE_ALL: FixAllState = { running: false, done: 0, total: 0, finished: false };

class FixLimit extends Error {}

export function useFixes(onSettled: () => void) {
  const client = useClient();
  const [states, setStates] = useState<Record<string, FixState>>({});
  const [all, setAll] = useState<FixAllState>(IDLE_ALL);
  const alive = useRef(true);
  const busy = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const set = useCallback((id: string, s: FixState | undefined) => {
    if (!alive.current) return;
    setStates((prev) => {
      const next = { ...prev };
      if (s) next[id] = s;
      else delete next[id];
      return next;
    });
  }, []);

  /** Starts one fix and reads it until it is done or failed. `confirm` is true only after the person said yes. */
  const start = useCallback(
    async (f: Finding, confirm: boolean): Promise<FixState> => {
      const id = findingId(f);
      const action = fixAction(f);
      if (!action) return { phase: 'failed', message: 'crsp has no fix for this.' };
      set(id, { phase: 'running', message: '', title: f.title });
      let out: FixState;
      const began = Date.now();
      // The limit also covers a request the server never answers.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const limit = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new FixLimit()), FIX_LIMIT_MS);
      });
      limit.catch(() => undefined);
      try {
        let fix = await Promise.race([
          unwrap(
            client.POST('/api/v1/doctor/fixes', {
              body: { finding_id: id, action_id: action, confirm },
            }),
          ),
          limit,
        ]);
        while (fix.state === 'queued' || fix.state === 'running') {
          if (Date.now() - began >= FIX_LIMIT_MS) throw new FixLimit();
          await wait(FIX_POLL_MS);
          if (!alive.current) return { phase: 'running', message: '' };
          const fixId = fix.id;
          fix = await Promise.race([
            unwrap(
              client.GET('/api/v1/doctor/fixes/{fixId}', { params: { path: { fixId } } }),
            ),
            limit,
          ]);
        }
        out = {
          phase: fix.state === 'done' ? 'done' : 'failed',
          message: fix.message,
          title: f.title,
        };
      } catch (e) {
        out = {
          phase: 'failed',
          message: e instanceof FixLimit ? fixLimitWords() : errorText(e),
          title: f.title,
        };
      } finally {
        clearTimeout(timer);
      }
      set(id, out);
      onSettled();
      return out;
    },
    [client, set, onSettled],
  );

  /** Fix all N (Q-D11): in sequence, skips the ones that ask first, stops on the first failure and says which.
   * `confirmed` (a row of a group that the person said yes to) runs the ones that ask first too (LOOK237). */
  const startAll = useCallback(
    async (list: readonly Finding[], confirmed = false) => {
      if (busy.current) return;
      const todo = list.filter((f) => canFix(f) && (confirmed || !asksFirst(f)));
      busy.current = true;
      setAll({ running: true, done: 0, total: todo.length, finished: false });
      let done = 0;
      let stoppedAt: FixAllState['stoppedAt'];
      for (const f of todo) {
        const r = await start(f, confirmed);
        if (!alive.current) break;
        if (r.phase === 'failed') {
          stoppedAt = { title: f.title, message: r.message };
          break;
        }
        done += 1;
        if (alive.current)
          setAll({ running: true, done, total: todo.length, finished: false });
      }
      busy.current = false;
      if (alive.current)
        setAll({ running: false, done, total: todo.length, stoppedAt, finished: true });
    },
    [start],
  );

  return {
    states,
    all,
    start,
    startAll,
    clear: (id: string) => set(id, undefined),
    busy: all.running || Object.values(states).some((s) => s.phase === 'running'),
  };
}
