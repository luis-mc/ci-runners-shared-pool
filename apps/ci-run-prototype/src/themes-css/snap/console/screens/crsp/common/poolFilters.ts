// LOOK316 (owner 11 Dec): the ONE filter state of Pool. Repositories, Timeline, Board, Radar, Pool map and History share the
// filters a person picks (State, Repository, Machine, Runner, the Board's Failed toggle, the Repositories search): they stay
// when the person switches between these views, each view applies the ones it has and keeps the rest for the next view that
// has them. The state is carried in the address of each Pool view (reload and Back keep it); this module keeps the last
// picked values so a tab, which opens its view with no address parameters, can put them back. Leaving Pool (CRSP, Setup,
// Doctor, Analytics, Settings, Help) clears them; a run or job page reached from inside Pool keeps them.
// The keys are the address parameters: `repo`, `machine`, `runner`, `state`, `q`. `state` is one word list for every view:
// running, waiting, failed on the live views (Board has only failed) and passed, failed, timed out, cancelled on History,
// so Failed is the same filter everywhere. A view ignores a value it has no button for and does not lose it.
import { useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  POOL_BOARD,
  POOL_HISTORY,
  POOL_MAP,
  POOL_RADAR,
  POOL_TIMELINE,
  REPOSITORIES_LIVE,
} from './paths';

export const POOL_FILTER_KEYS = [
  'repo',
  'machine',
  'runner',
  'state',
  'q',
  'on',
] as const;

/** The last values of the Pool filters (only those that are on). Reset when the person leaves Pool. */
let kept: Record<string, string> = {};

/** The Pool filters now on, to build the address of a Pool view that carries them. */
export const keptPoolFilters = (): Readonly<Record<string, string>> => kept;

const VIEW_PATHS: readonly string[] = [
  REPOSITORIES_LIVE,
  POOL_TIMELINE,
  POOL_BOARD,
  POOL_HISTORY,
  POOL_RADAR,
  POOL_MAP,
];
const trimmed = (p: string): string => p.replace(/\/+$/, '') || '/';
const isViewPath = (p: string): boolean => VIEW_PATHS.includes(trimmed(p));
/** A run or job page: it opens from a Pool view, and the Timeline tab above it brings the filters back. */
const isRunOrJobPath = (p: string): boolean => /^\/(runs|jobs)(\/|$)/.test(p);

/** The Pool filters of an address (`?result=` of an old link counts as `state`). */
function pick(p: URLSearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of POOL_FILTER_KEYS) {
    const v =
      k === 'state' ? (p.get('state') ?? p.get('result') ?? '') : (p.get(k) ?? '');
    if (v) out[k] = v;
  }
  return out;
}
const hasAny = (p: URLSearchParams): boolean =>
  POOL_FILTER_KEYS.some((k) => p.has(k)) || p.has('result');

/** Put in the shell: the filters reset when the address is not a Pool view nor a run or job page. */
export function useResetPoolFilters(): void {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!isViewPath(pathname) && !isRunOrJobPath(pathname)) kept = {};
  }, [pathname]);
}

/**
 * The filters of a Pool view: the values (`''` for a filter that is off) and the setter. With none in the address the view
 * takes the kept ones and writes them into its address, so the address is the same whichever tab opened it.
 */
export function usePoolFilters(): [
  Record<string, string>,
  (id: string, value: string) => void,
] {
  const [p, setP] = useSearchParams();
  // CRSP738: two changes before the next render (a fast typist) must both land. The address of the last render can be
  // a change behind, so each change starts from the one it sent last until a render shows the address again.
  const shown = useRef(p);
  const sent = useRef<URLSearchParams | null>(null);
  if (shown.current !== p) {
    shown.current = p;
    sent.current = null;
  }
  const own = hasAny(p);
  const now = own ? pick(p) : kept;
  const values: Record<string, string> = {};
  for (const k of POOL_FILTER_KEYS) values[k] = now[k] ?? '';

  useEffect(() => {
    if (own) {
      kept = pick(p);
      return;
    }
    const keep = Object.entries(kept);
    if (keep.length === 0) return;
    const n = new URLSearchParams(p);
    for (const [k, v] of keep) n.set(k, v);
    setP(n, { replace: true });
  }, [p, own, setP]);

  const set = (id: string, value: string) => {
    const n = new URLSearchParams(sent.current ?? shown.current);
    if (!sent.current && !own) for (const [k, v] of Object.entries(kept)) n.set(k, v);
    if (value) n.set(id, value);
    else n.delete(id);
    if (id === 'state') n.delete('result');
    const runner = n.get('runner');
    if (id === 'machine' && value && runner && !n.get('machine')) n.delete('runner');
    sent.current = n;
    kept = pick(n);
    setP(n, { replace: true });
  };
  return [values, set];
}

const LIVE_STATES: readonly string[] = ['running', 'waiting', 'failed'];
const DONE_STATES: readonly string[] = ['passed', 'failed', 'cancelled'];

/** The State a live list (Timeline) has a button for; any other word is left to the views that have it. */
export const liveStateOf = (s: string): string => (LIVE_STATES.includes(s) ? s : '');

/** The State a finished list (History) has a button for. Jobs add Timed out. */
export const doneStateOf = (s: string, jobs: boolean): string =>
  DONE_STATES.includes(s) || (jobs && s === 'timed out') ? s : '';
