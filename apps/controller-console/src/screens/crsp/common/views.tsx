// CRSP724 WP0, CRSP770, LOOK264 (D442, D458, Themes as CSS): how Runs and Jobs are drawn, as ONE underlined tab row that
// does not depend on the layout: List, Timeline, then the 11 pictures of the pool in one fixed order (Steps, Board,
// Radar, Tree, Table, Pool map, Gates, Telemetry, Yard, Session, Worksheet). The shared `Tabs` part wraps the 13 tabs
// on a phone (D470). The page keeps the choice in the address (`?view=`) so a link opens the page as it was.
import { Tabs } from '@crsp/ui';
import {
  PICTURE_IDS,
  VISUALS,
  type LayoutVisual,
  type PictureId,
} from '@crsp/ui/visuals';
import { useSearchParams } from 'react-router-dom';
import { POOL_MAP, POOL_RADAR } from './paths';
import { TAB_WORDS, WORDS } from './words';

/** 'list', 'timeline', or the id of one picture. */
export type ViewKind = string;

/** A picture view: the tab word and the visual that draws it. */
export interface PictureView {
  readonly id: PictureId;
  readonly label: string;
  readonly visual: LayoutVisual;
  /** The `view` the visual is handed (Radar's picture, the Map without its own switch); undefined for a visual with one picture. */
  readonly inner?: string | undefined;
}

/** Every picture, in the one fixed order of the tab row. The same list in every layout. */
export const PICTURE_VIEWS: readonly PictureView[] = PICTURE_IDS.map((id) => ({
  id,
  label: TAB_WORDS[id],
  visual: VISUALS[id],
}));

/** The picture of a view, or undefined for List, Timeline and an unknown view. */
export const pictureOf = (view: ViewKind): PictureView | undefined =>
  PICTURE_VIEWS.find((v) => v.id === view);

/** Old addresses: `?view=visual` was the picture of the Radar layout (CRSP770), now the Radar picture. */
const OLD_VIEWS: Readonly<Record<string, PictureId>> = { visual: 'radar' };

/** The view in the address; List when the address names none or an unknown one. */
export function useView(): [ViewKind, (v: ViewKind) => void] {
  const [p, setP] = useSearchParams();
  const raw = p.get('view') ?? '';
  const named = OLD_VIEWS[raw] ?? raw;
  const view = named === 'timeline' || pictureOf(named) ? named : 'list';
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

/** The views of Timeline and Board (LOOK304, D532): each is a Pool tab of its own (`/pool/timeline`, `/pool/board`), so the
 * page takes the view as a prop. Jobs have the same two (D522, D533); History is its own page. */
export type RunsView = 'timeline' | 'board';
export type JobsView = RunsView;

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

/** LOOK290 (D507), LOOK348: the two pictures that are pages of Pool of their own (`/pool/radar`, `/pool/map`). */
export type PoolPictureId = 'radar' | 'map';

const RUNS_PICTURES: Readonly<Record<PoolPictureId, PictureView>> = {
  radar: {
    id: 'radar',
    label: WORDS.runsViewRadar,
    visual: VISUALS.radar,
    inner: 'visual',
  },
  map: { id: 'map', label: WORDS.runsViewMap, visual: VISUALS.map, inner: 'map' },
};

/** The picture of a Pool picture page. */
export const runsPictureOf = (id: PoolPictureId): PictureView => RUNS_PICTURES[id];
