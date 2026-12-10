// CRSP724 WP0, CRSP770: how Runs and Jobs are drawn, as ONE underlined tab row.
// LOOK240 (D442, Themes as CSS): the row no longer depends on the layout. Every picture any layout of main had is a
// view here, in every Theme: List, Timeline, Steps (the plain board), Board (Bulletin's lanes), Pool map (Bulletin),
// Radar, Tree and Table (Radar), Gates, Telemetry, Yard, Session and Worksheet. The page keeps the choice in the
// address (`?view=`).
import { Tabs } from '@snap/ui';
import { VISUALS, type LayoutVisual } from '@snap/ui/visuals';
import { lazy } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RUNS_HISTORY, RUNS_LIVE } from './paths';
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

/** The one tab row of Runs (owner D507, D510, 10 Dec): Timeline, Flow, Radar, Pool map, Steps and History. Each live view keeps
 * `?view=` (the timeline none), History its own address. Pool map and Steps are one picture each: the map without its
 * own Map / Tree / Table switch, the step board. List, Board, Tree, Table, Gates, Telemetry, Yard, Session and
 * Worksheet are not Runs views. */
export type RunsView = 'timeline' | 'flow' | 'radar' | 'map' | 'steps';

const RUNS_PICTURES: Readonly<
  Record<Exclude<RunsView, 'timeline' | 'flow'>, PictureView>
> = {
  radar: {
    id: 'radar',
    label: WORDS.runsViewRadar,
    visual: VISUALS.radar,
    inner: 'visual',
  },
  map: { id: 'map', label: WORDS.runsViewMap, visual: VISUALS.bulletin, inner: 'map' },
  steps: {
    id: 'steps',
    label: WORDS.runsViewSteps,
    visual: VISUALS.current,
    inner: 'board',
  },
};

/** The Runs view in the address; the timeline when the address names none or another one. */
export function useRunsView(): RunsView {
  const [p] = useSearchParams();
  const raw = p.get('view') ?? '';
  return raw === 'flow' || raw === 'radar' || raw === 'map' || raw === 'steps'
    ? raw
    : 'timeline';
}

/** The picture of a Runs view; undefined for the timeline. */
export const runsPictureOf = (view: RunsView): PictureView | undefined =>
  view === 'timeline' || view === 'flow' ? undefined : RUNS_PICTURES[view];

export function RunsTabs({ current }: { current: RunsView | 'history' }) {
  const navigate = useNavigate();
  return (
    <Tabs
      label={TAB_WORDS.runsSections}
      tabs={[
        { id: 'timeline', label: WORDS.runsViewTimeline },
        { id: 'flow', label: WORDS.runsViewFlow },
        { id: 'radar', label: WORDS.runsViewRadar },
        { id: 'map', label: WORDS.runsViewMap },
        { id: 'steps', label: WORDS.runsViewSteps },
        { id: 'history', label: TAB_WORDS.history },
      ]}
      current={current}
      onChange={(id) =>
        void navigate(
          id === 'history'
            ? RUNS_HISTORY
            : id === 'timeline'
              ? RUNS_LIVE
              : `${RUNS_LIVE}?view=${id}`,
        )
      }
    />
  );
}
