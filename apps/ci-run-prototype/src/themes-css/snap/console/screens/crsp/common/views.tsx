// CRSP724 WP0, CRSP770: how Runs and Jobs are drawn, as ONE underlined tab row.
// LOOK240 (D442, Themes as CSS): the row no longer depends on the layout. Every picture any layout of main had is a
// view here, in every Theme: List, Timeline, Steps (the plain board), Board (Bulletin's lanes), Pool map (Bulletin),
// Radar, Tree and Table (Radar), Gates, Telemetry, Yard, Session and Worksheet. The page keeps the choice in the
// address (`?view=`).
import { Tabs } from '@snap/ui';
import { VISUALS, type LayoutVisual } from '@snap/ui/visuals';
import { lazy } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  JOBS_HISTORY,
  JOBS_LIVE,
  POOL_MAP,
  POOL_RADAR,
  RUNS_HISTORY,
  RUNS_LIVE,
} from './paths';
import { TAB_WORDS, WORDS } from './words';

/** 'list', 'timeline', or the id of one picture view. */
export type ViewKind = string;

/** A picture view: the visual that draws it and the view it hands that visual. */
export interface PictureView {
  readonly id: string;
  readonly label: string;
  readonly visual: LayoutVisual;
  /** The `view` the visual is given (Radar's Map / Tree / Table); undefined for a visual with one picture. */
  readonly inner?: string | undefined;
}

const Board = lazy(() => import('./BoardVisual').then((m) => ({ default: m.Visual })));
const BOARD: LayoutVisual = {
  name: 'Board',
  path: 'board',
  lead: 'Each repository as a lane, its jobs as chips in the step they are in.',
  Visual: Board,
};

/** Every picture, in one fixed order. The same list in every Theme. */
export const PICTURE_VIEWS: readonly PictureView[] = [
  { id: 'steps', label: 'Steps', visual: VISUALS.current },
  { id: 'board', label: 'Board', visual: BOARD },
  { id: 'radar', label: 'Radar', visual: VISUALS.radar, inner: 'visual' },
  { id: 'tree', label: 'Tree', visual: VISUALS.radar, inner: 'tree' },
  { id: 'table', label: 'Table', visual: VISUALS.radar, inner: 'table' },
  { id: 'map', label: VISUALS.bulletin.name, visual: VISUALS.bulletin },
  { id: 'gates', label: VISUALS.gates.name, visual: VISUALS.gates },
  { id: 'telemetry', label: VISUALS.mission.name, visual: VISUALS.mission },
  { id: 'yard', label: VISUALS.pixel.name, visual: VISUALS.pixel },
  { id: 'session', label: VISUALS.prompt.name, visual: VISUALS.prompt },
  { id: 'worksheet', label: VISUALS.sheet.name, visual: VISUALS.sheet },
];

/** The picture of a view, or undefined for List and Timeline. */
export const pictureOf = (view: ViewKind): PictureView | undefined =>
  PICTURE_VIEWS.find((v) => v.id === view);

/** The view in the address; List when the address names none or an unknown one. */
export function useView(): [ViewKind, (v: ViewKind) => void] {
  const [p, setP] = useSearchParams();
  const raw = p.get('view') ?? '';
  const view = raw === 'timeline' || pictureOf(raw) ? raw : 'list';
  const set = (v: ViewKind) =>
    setP(
      (old) => {
        const n = new URLSearchParams(old);
        if (!v || v === 'list') n.delete('view');
        else n.set('view', v);
        return n;
      },
      { replace: true },
    );
  return [view, set];
}

export function ViewTabs({
  value,
  onChange,
}: {
  value: ViewKind;
  onChange: (v: ViewKind) => void;
}) {
  return (
    <Tabs
      label={TAB_WORDS.view}
      tabs={[
        { id: 'list', label: TAB_WORDS.list },
        { id: 'timeline', label: TAB_WORDS.timeline },
        ...PICTURE_VIEWS.map((v) => ({ id: v.id, label: v.label })),
      ]}
      current={value}
      onChange={(v) => onChange(v || 'list')}
    />
  );
}

/** The tab row of Runs (LOOK290, owner 10 Dec): Timeline, Board and History. Board keeps `?view=board`, the timeline none,
 * History its own address. Radar and Pool map are pages of Pool of their own (`/pool/radar`, `/pool/map`). */
export type RunsView = 'timeline' | 'board';
/** LOOK290: the two pictures that are pages of Pool (Radar, Pool map). */
export type PoolPictureId = 'radar' | 'map';

const RUNS_PICTURES: Readonly<Record<PoolPictureId, PictureView>> = {
  radar: {
    id: 'radar',
    label: WORDS.runsViewRadar,
    visual: VISUALS.radar,
    inner: 'visual',
  },
  map: { id: 'map', label: WORDS.runsViewMap, visual: VISUALS.bulletin, inner: 'map' },
};

/** The Runs view in the address; the timeline when the address names none or another one. */
export function useRunsView(): RunsView {
  const [p] = useSearchParams();
  const raw = p.get('view') ?? '';
  return raw === 'steps' || raw === 'board' ? 'board' : 'timeline';
}

/** The page a retired `?view=radar` or `?view=map` of Runs or Jobs now lives on (the other filters go with it); undefined
 * for any other address. */
export function useRetiredViewPath(): string | undefined {
  const [p] = useSearchParams();
  const raw = p.get('view');
  if (raw !== 'radar' && raw !== 'map') return undefined;
  const rest = new URLSearchParams(p);
  rest.delete('view');
  const q = rest.toString();
  return `${raw === 'radar' ? POOL_RADAR : POOL_MAP}${q ? `?${q}` : ''}`;
}

/** The picture of a Pool picture page. */
export const runsPictureOf = (id: PoolPictureId): PictureView => RUNS_PICTURES[id];

/** D522 (10 Dec): Jobs keeps Timeline, Board and History. A link with `?view=radar` or `?view=map` (or any other
 * view) lands on the timeline, never a blank page. */
export type JobsView = 'timeline' | 'board';
export function useJobsView(): JobsView {
  const [p] = useSearchParams();
  const raw = p.get('view') ?? '';
  return raw === 'board' || raw === 'steps' ? 'board' : 'timeline';
}

export function RunsTabs({ current }: { current: RunsView | 'history' }) {
  return (
    <ViewsRow
      label={TAB_WORDS.runsSections}
      current={current}
      live={RUNS_LIVE}
      history={RUNS_HISTORY}
      views={['timeline', 'board']}
    />
  );
}

/** The tab row of Jobs: Timeline, Board, History (D522). */
export function JobsTabs({ current }: { current: JobsView | 'history' }) {
  return (
    <ViewsRow
      label={TAB_WORDS.jobsSections}
      current={current}
      live={JOBS_LIVE}
      history={JOBS_HISTORY}
      views={['timeline', 'board']}
    />
  );
}

const ROWS: readonly { id: RunsView; label: string }[] = [
  { id: 'timeline', label: WORDS.runsViewTimeline },
  { id: 'board', label: WORDS.runsViewBoard },
];

function ViewsRow({
  label,
  current,
  live,
  history,
  views,
}: {
  label: string;
  current: RunsView | 'history';
  live: string;
  history: string;
  views: readonly RunsView[];
}) {
  const navigate = useNavigate();
  return (
    <Tabs
      label={label}
      tabs={[
        ...ROWS.filter((r) => views.includes(r.id)),
        { id: 'history', label: TAB_WORDS.history },
      ]}
      current={current}
      onChange={(id) =>
        void navigate(
          id === 'history' ? history : id === 'timeline' ? live : `${live}?view=${id}`,
        )
      }
    />
  );
}
