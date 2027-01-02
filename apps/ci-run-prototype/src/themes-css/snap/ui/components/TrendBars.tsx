// Component 110: trend bars (LOOK127). A trend drawn as exactly 32 bars that fill the full width of their row at a
// fixed height, at every range and for every length of data. The bar heights are scaled between the lowest and the
// highest bar. The words of the picture (label and unit) come from the page.
export const BAR_COUNT = 32;
/** The prototype's name for the same count. */
export const TREND_BARS = BAR_COUNT;

/** Resample to exactly `n` values: average when there are more, repeat the nearest when there are fewer. */
export function resample(v: readonly number[], n: number): number[] {
  if (v.length === 0) return Array.from({ length: n }, () => 0);
  return Array.from({ length: n }, (_, i) => {
    const a = (i * v.length) / n;
    const b = ((i + 1) * v.length) / n;
    const from = Math.floor(a);
    const to = Math.max(from + 1, Math.ceil(b));
    const part = v.slice(from, Math.min(to, v.length));
    return part.reduce((x, y) => x + y, 0) / Math.max(1, part.length);
  });
}

/** The height of one bar in percent: 20 to 100 between the lowest and the highest bar, 60 when all are equal. */
export function barHeight(b: number, lo: number, hi: number): number {
  return hi > lo ? 20 + ((b - lo) / (hi - lo)) * 80 : 60;
}

export function TrendBars({
  label,
  values,
  tone = 'ok',
  unit = 'seconds',
}: {
  /** What the trend is, read out with the first and last value (the picture is never the only carrier). */
  label: string;
  values: readonly number[];
  /** `needs` colours the bars as needs-you; the state is also in words beside it (CORE-5). */
  tone?: 'ok' | 'needs' | undefined;
  /** The unit said after the last value. */
  unit?: string | undefined;
}) {
  const bars = resample(values, BAR_COUNT);
  const lo = Math.min(...bars);
  const hi = Math.max(...bars);
  const first = Math.round(values[0] ?? 0);
  const last = Math.round(values[values.length - 1] ?? 0);
  return (
    <span
      className="ds-trend-bars"
      role="img"
      aria-label={`${label}: from ${first} to ${last} ${unit}`}
      data-tone={tone}
    >
      {bars.map((b, i) => (
        <span
          key={i}
          className="ds-trend-bars__bar"
          style={{ blockSize: `${barHeight(b, lo, hi)}%` }}
        />
      ))}
    </span>
  );
}
