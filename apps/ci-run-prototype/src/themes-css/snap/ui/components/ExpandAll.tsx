// LOOK211: the one "Expand all / Collapse all" control for any list of foldable sections (moved from the review prototype).
// A button that has nothing to do is disabled and says why (UX-38), so the pair always shows what the sections are doing.
import { useState } from 'react';
import { Button } from './Button';

export function ExpandAll({
  allOpen,
  allClosed,
  onExpand,
  onCollapse,
  what = 'sections',
}: {
  allOpen: boolean;
  allClosed: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  /** What folds, for the title and the reason ("steps and groups"). */
  what?: string;
}) {
  return (
    <span className="ds-expand-all" role="group" aria-label={`Fold ${what}`}>
      <Button
        onPress={onExpand}
        disabled={allOpen}
        reason={`Every ${what} is already open.`}
        reasonQuiet
        title={`Expand all ${what}`}
      >
        Expand all
      </Button>
      <Button
        onPress={onCollapse}
        disabled={allClosed}
        reason={`Every ${what} is already closed.`}
        reasonQuiet
        title={`Collapse all ${what}`}
      >
        Collapse all
      </Button>
    </span>
  );
}

/** The open state of a list of foldable sections as data, so ExpandAll can drive them. `keys` are all the ids; `initial`
 * the ones open at first. Each `<details>` gets `open={f.isOpen(k)}` and `onToggle={(e) => f.set(k, e.currentTarget.open)}`. */
export function useFold(keys: readonly string[], initial: readonly string[] = []) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(initial));
  return {
    isOpen: (k: string) => open.has(k),
    set: (k: string, on: boolean) =>
      setOpen((o) => {
        if (o.has(k) === on) return o;
        const n = new Set(o);
        if (on) n.add(k);
        else n.delete(k);
        return n;
      }),
    allOpen: keys.every((k) => open.has(k)),
    allClosed: keys.every((k) => !open.has(k)),
    expandAll: () => setOpen(new Set(keys)),
    collapseAll: () => setOpen(new Set()),
  };
}
