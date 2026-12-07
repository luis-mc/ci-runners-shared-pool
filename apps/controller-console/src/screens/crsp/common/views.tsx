// CRSP724 WP0 (prototype `ViewSwitch`): the choice of how a list or a run is drawn: List, Timeline, and the layout's own
// visual (Radar draws its picture). One shared `Segmented` with no "All"; the page keeps the choice in the address
// (`?view=`) so a link opens the page as it was. The layout's visual is offered only where the layout has one.
import { Segmented, useLayout } from '@crsp/ui';
import { VISUALS } from '@crsp/ui/visuals';
import { useSearchParams } from 'react-router-dom';

export type ViewKind = 'list' | 'timeline' | 'visual';

export function useView(
  allowed: readonly ViewKind[] = ['list', 'timeline'],
): [ViewKind, (v: ViewKind) => void] {
  const [p, setP] = useSearchParams();
  const raw = p.get('view');
  const view = (allowed as readonly string[]).includes(raw ?? '')
    ? (raw as ViewKind)
    : (allowed[0] ?? 'list');
  const set = (v: ViewKind) =>
    setP(
      (old) => {
        const n = new URLSearchParams(old);
        if (v === allowed[0]) n.delete('view');
        else n.set('view', v);
        return n;
      },
      { replace: true },
    );
  return [view, set];
}

/** The words of the choices; the visual is named after the layout (Radar: "Radar"). */
export function ViewSwitch({
  value,
  onChange,
  allowed = ['list', 'timeline'],
  label = 'View',
}: {
  value: ViewKind;
  onChange: (v: ViewKind) => void;
  allowed?: readonly ViewKind[] | undefined;
  label?: string | undefined;
}) {
  const slug = useLayout().slug;
  const visual = (VISUALS as Record<string, { name: string } | undefined>)[slug]?.name;
  const options = allowed
    .filter((v) => v !== 'visual' || visual !== undefined)
    .map((v) => ({
      value: v,
      label:
        v === 'list' ? 'List' : v === 'timeline' ? 'Timeline' : (visual ?? 'Picture'),
    }));
  return (
    <Segmented<ViewKind>
      label={label}
      options={options}
      value={value}
      onChange={(v) => onChange(v || (allowed[0] ?? 'list'))}
      allLabel={null}
    />
  );
}
