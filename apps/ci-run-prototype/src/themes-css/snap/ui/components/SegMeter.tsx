// Component 85: the segment meter (UX-91). A level as a row of segments, 10 by default, each partly or fully filled in
// steps of 5 %, with its value in words (CORE-5): the colour is a hint, the number is the meaning. Blocks in the Cool
// Terminal theme, dots in its dotted-graphs form (CSS only).
export const SEG_MIN = 3;
export const SEG_MAX = 20;
export const SEG_DEFAULT = 10;
const STEP = 5;

/** The fill of each segment, 0 to 1, for a level in per cent: the level is rounded to a step of 5 %. */
export function segmentFills(pct: number, segments: number = SEG_DEFAULT): number[] {
  const n = Math.max(SEG_MIN, Math.min(SEG_MAX, Math.round(segments)));
  const level = Math.round(Math.max(0, Math.min(100, pct)) / STEP) * STEP;
  const size = 100 / n;
  return Array.from({ length: n }, (_, i) =>
    Math.max(0, Math.min(1, (level - i * size) / size)),
  );
}

/** The word that says a level is past its budget (content.md, Part words); the mark alone never says it (CORE-5). */
export const OVER_BUDGET_WORD = 'over budget';

/** The cell that ends at the budget: the mark is drawn on its right edge. */
export function budgetCell(budgetPct: number, segments: number = SEG_DEFAULT): number {
  const n = Math.max(SEG_MIN, Math.min(SEG_MAX, Math.round(segments)));
  const at = Math.ceil((Math.max(0, Math.min(100, budgetPct)) / 100) * n) - 1;
  return Math.max(0, Math.min(n - 1, at));
}

/** What a meter with a budget says in words, and whether the level is past the budget. */
export function budgetWords(
  words: string,
  pct: number,
  budgetPct: number | undefined,
): { text: string; over: boolean } {
  if (budgetPct === undefined) return { text: words, over: false };
  const over = pct > budgetPct;
  return { text: over ? `${words}, ${OVER_BUDGET_WORD}` : words, over };
}

/** The segments alone, decorative; a parent supplies the meter role and the words. */
export function Segments({
  pct,
  segments = SEG_DEFAULT,
  budgetPct,
}: {
  pct: number;
  segments?: number | undefined;
  /** A mark on the right edge of the cell where the budget ends. */
  budgetPct?: number | undefined;
}) {
  const mark = budgetPct === undefined ? -1 : budgetCell(budgetPct, segments);
  return (
    <span className="ds-segs" aria-hidden="true">
      {segmentFills(pct, segments).map((f, i) => (
        <span
          key={i}
          className="ds-segs__cell"
          data-fill={f >= 1 ? 'full' : f > 0 ? 'part' : 'empty'}
          data-budget={i === mark ? 'end' : undefined}
          style={{ '--ds-seg-fill': `${Math.round(f * 100)}%` } as React.CSSProperties}
        />
      ))}
    </span>
  );
}

const DOT_FULL = '⣿';
const DOT_PART = '⣤';
const DOT_EMPTY = '⣀';

/**
 * The dots form of the segments: one braille dot cell per segment, full, half or empty. It is drawn next to the blocks
 * and shown instead of them only when Graphs is set to Dots, the way Spark does (the blocks stay the default).
 * A parent that wants the form draws `MeterForms` and passes `dots`.
 */
export function DotCells({
  pct,
  segments = SEG_DEFAULT,
  budgetPct,
}: {
  pct: number;
  segments?: number | undefined;
  budgetPct?: number | undefined;
}) {
  const mark = budgetPct === undefined ? -1 : budgetCell(budgetPct, segments);
  return (
    <span className="ds-dotbar" aria-hidden="true">
      {segmentFills(pct, segments).map((f, i) => (
        <span
          key={i}
          className="ds-dotbar__cell"
          data-fill={f >= 1 ? 'full' : f > 0 ? 'part' : 'empty'}
          data-budget={i === mark ? 'end' : undefined}
        >
          {f >= 1 ? DOT_FULL : f > 0 ? DOT_PART : DOT_EMPTY}
        </span>
      ))}
    </span>
  );
}

/** The blocks, and with `dots` also the dots form that Graphs: Dots swaps in; the words stay with the parent. */
export function MeterForms({
  pct,
  segments = SEG_DEFAULT,
  budgetPct,
  dots = false,
}: {
  pct: number;
  segments?: number | undefined;
  budgetPct?: number | undefined;
  dots?: boolean | undefined;
}) {
  if (!dots) return <Segments pct={pct} segments={segments} budgetPct={budgetPct} />;
  return (
    <span className="ds-meterform">
      <span className="ds-meterform__blocks">
        <Segments pct={pct} segments={segments} budgetPct={budgetPct} />
      </span>
      <span className="ds-meterform__dots">
        <DotCells pct={pct} segments={segments} budgetPct={budgetPct} />
      </span>
    </span>
  );
}

export function SegMeter({
  label,
  value,
  max = 100,
  segments = SEG_DEFAULT,
  warnAt = 75,
  badAt = 90,
  text,
  budget,
  dots = false,
}: {
  label: string;
  value: number;
  max?: number | undefined;
  /** How many segments wide: 3 to 20, 10 by default. */
  segments?: number | undefined;
  warnAt?: number | undefined;
  badAt?: number | undefined;
  /** The words after the segments; default is the percent. */
  text?: string | undefined;
  /** The budget, in the unit of `value` and `max`: a mark at that level, and the words say when the level is past it. */
  budget?: number | undefined;
  /** The dots form (follows Graphs, as Spark does). */
  dots?: boolean | undefined;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const level = pct >= badAt ? 'bad' : pct >= warnAt ? 'warn' : 'ok';
  const budgetPct =
    budget === undefined || max <= 0
      ? undefined
      : Math.max(0, Math.min(100, (budget / max) * 100));
  const said = budgetWords(text ?? `${Math.round(pct)}%`, pct, budgetPct);
  const words = said.text;
  return (
    <span
      className="ds-segmeter"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-valuetext={words}
      data-level={level}
      data-over={said.over || undefined}
      style={{ '--ds-pct': Math.round(pct) } as React.CSSProperties}
    >
      <MeterForms pct={pct} segments={segments} budgetPct={budgetPct} dots={dots} />
      <span className="ds-segmeter__text">{words}</span>
    </span>
  );
}
