// CRSP724 WP0, CRSP770 (prototype LOOK227 `reporting11.ViewSwitch`): how Runs and Jobs are drawn, as ONE underlined tab
// row: List, Timeline, then the layout's own pictures (Radar: Radar, Tree, Table, each a view of its own). The shared
// `Tabs` part; the page keeps the choice in the address (`?view=`) so a link opens the page as it was. The layout's
// pictures are offered only where the layout has one.
import { Tabs, useLayout } from '@crsp/ui';
import { VISUALS, type LayoutVisual } from '@crsp/ui/visuals';
import { useSearchParams } from 'react-router-dom';
import { TAB_WORDS } from './words';

/** 'list', 'timeline', or one of the layout visual's own views ('visual' when it has one picture). */
export type ViewKind = string;

/** The layout's visual, when it has one. */
export function useLayoutVisual(): LayoutVisual | undefined {
  const slug = useLayout().slug;
  return (VISUALS as Record<string, LayoutVisual | undefined>)[slug];
}

/** The picture tabs of a visual: its own views, else one tab named after it. */
const visualTabs = (visual: LayoutVisual | undefined) =>
  visual ? (visual.views ?? [{ value: 'visual', label: visual.name }]) : [];

/** True when the view is one of the layout's pictures. */
export const isVisualView = (view: ViewKind, visual: LayoutVisual | undefined): boolean =>
  visualTabs(visual).some((v) => v.value === view);

/** The view in the address; List when the address names none or one this layout does not have. */
export function useView(): [ViewKind, (v: ViewKind) => void] {
  const visual = useLayoutVisual();
  const [p, setP] = useSearchParams();
  const raw = p.get('view') ?? '';
  const view = raw === 'timeline' || isVisualView(raw, visual) ? raw : 'list';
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
  const visual = useLayoutVisual();
  return (
    <Tabs
      label={TAB_WORDS.view}
      tabs={[
        { id: 'list', label: TAB_WORDS.list },
        { id: 'timeline', label: TAB_WORDS.timeline },
        ...visualTabs(visual).map((v) => ({ id: v.value, label: v.label })),
      ]}
      current={value}
      onChange={(v) => onChange(v || 'list')}
    />
  );
}
