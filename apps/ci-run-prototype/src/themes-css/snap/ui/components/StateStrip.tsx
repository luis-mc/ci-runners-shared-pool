// Component 108 (CRSP509): the state strip. How a list splits by state, as one row of blocks, each as wide as its share,
// and a legend under it that says each state with its glyph, word and count (UX-58: colour never stands alone). The
// strip is a picture (`role="img"`) named by the whole count; the legend is the text. Generic: it knows nothing of jobs.
import { Status, type StatusKind } from './Status';

export interface StateStripItem {
  key: string;
  kind: StatusKind;
  word: string;
  count: number;
}

/** The items of a list grouped by state, in the order each state first appears. */
export function stateTally<T>(
  rows: readonly T[],
  stateOf: (row: T) => { key: string; kind: StatusKind; word: string },
): StateStripItem[] {
  const out = new Map<string, StateStripItem>();
  for (const r of rows) {
    const s = stateOf(r);
    const cur = out.get(s.key);
    if (cur) cur.count += 1;
    else out.set(s.key, { ...s, count: 1 });
  }
  return [...out.values()];
}

export function StateStrip({
  items,
  label,
}: {
  items: readonly StateStripItem[];
  /** The whole count in words, the name of the picture: "48 jobs". */
  label: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className="ds-state-strip">
      <div className="ds-state-strip__bar" role="img" aria-label={label}>
        {items.map((i) => (
          <span
            key={i.key}
            className="ds-state-strip__part"
            data-status={i.kind}
            style={{ flexGrow: i.count }}
          />
        ))}
      </div>
      <ul className="ds-state-strip__legend">
        {items.map((i) => (
          <li key={i.key}>
            <Status kind={i.kind} word={i.word} />{' '}
            <span className="ds-state-strip__count">{i.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
