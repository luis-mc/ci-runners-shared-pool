// LOOK304 (D534): the old Runs and Jobs addresses. A list address moves to its Pool tab (`/runs` to `/pool/timeline`, `/jobs`
// to `/pool/timeline?show=jobs`, the board and history views likewise), keeping every other query param. A number after
// `/runs/` or `/jobs/` is a run or a job page: `/runs/<run>` stays, `/jobs/<id>` finds the job's run (D530).
import type { ReactElement } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import {
  POOL_BOARD,
  POOL_HISTORY,
  POOL_MAP,
  POOL_RADAR,
  POOL_TIMELINE,
} from '../../common/paths';

type View = 'timeline' | 'board' | 'history' | 'radar' | 'map';

const PATH: Readonly<Record<View, string>> = {
  timeline: POOL_TIMELINE,
  board: POOL_BOARD,
  history: POOL_HISTORY,
  radar: POOL_RADAR,
  map: POOL_MAP,
};

/** The word of an old view (`?view=` or the last part of the address) as a Pool view; undefined for an unknown word. */
function viewOf(word: string | null | undefined): View | undefined {
  if (word === 'board' || word === 'steps') return 'board';
  if (word === 'timeline' || word === 'list') return 'timeline';
  if (word === 'history') return 'history';
  if (word === 'issues') return 'timeline';
  if (word === 'radar' || word === 'map') return word;
  return undefined;
}

/** Redirects to a Pool view, with the query of the old address (minus `view`) and `show=jobs` for the Jobs side. */
export function OldViewRedirect({
  show,
  view,
  failed,
}: {
  show: 'runs' | 'jobs';
  view: View;
  /** The old Jobs Issues tab: the Failed state of the timeline. */
  failed?: boolean;
}): ReactElement {
  const { search } = useLocation();
  const q = new URLSearchParams(search);
  const named = viewOf(q.get('view'));
  q.delete('view');
  const to = view === 'history' ? 'history' : (named ?? view);
  if (failed && !q.has('state')) q.set('state', 'failed');
  if (show === 'jobs' && to !== 'radar' && to !== 'map') q.set('show', 'jobs');
  const rest = q.toString();
  return <Navigate to={`${PATH[to]}${rest ? `?${rest}` : ''}`} replace />;
}

/** `/runs/<x>` or `/jobs/<x>`: a number is the run or job page; a word is an old view of that list. */
export function OldAddress({
  kind,
  page,
}: {
  kind: 'runs' | 'jobs';
  page: ReactElement;
}): ReactElement {
  const { runId, id } = useParams();
  const word = runId ?? id ?? '';
  if (/^\d+$/.test(word)) return page;
  const view = viewOf(word) ?? 'timeline';
  return <OldViewRedirect show={kind} view={view} failed={word === 'issues'} />;
}
