import { budgetWords, MeterForms } from './SegMeter';
// Component 79: the meter. A level drawn with the shared segments (UX-92: one bar style), with its value in words (CORE-5): the
// colour is a hint, the number is the meaning. A level at or above `warnAt` is amber, at or above `badAt` red.
export function Meter({
  label,
  value,
  max = 100,
  cells = 8,
  warnAt = 75,
  badAt = 90,
  text,
  budget,
  dots = false,
}: {
  label: string;
  value: number;
  max?: number | undefined;
  /** How many block characters the meter is wide. */
  cells?: number | undefined;
  warnAt?: number | undefined;
  badAt?: number | undefined;
  /** The words after the blocks; default is the percent. */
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
      className="ds-meter"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-valuetext={words}
      data-level={level}
      data-over={said.over || undefined}
    >
      <MeterForms pct={pct} segments={cells} budgetPct={budgetPct} dots={dots} />
      <span className="ds-meter__text">{words}</span>
    </span>
  );
}
