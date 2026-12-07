// LOOK211: a trend as exactly TREND_BARS bars that fill the full width of their row at a fixed height, at every range
// (moved from the review prototype). The values are read out in words for screen readers.
export const TREND_BARS = 32;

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

export function TrendBars({
  label,
  values,
  tone = 'ok',
  unit = 'seconds',
}: {
  label: string;
  values: readonly number[];
  tone?: 'ok' | 'needs';
  unit?: string;
}) {
  const bars = resample(values, TREND_BARS);
  const lo = Math.min(...bars);
  const hi = Math.max(...bars);
  return (
    <span
      className="ds-trend-bars"
      role="img"
      aria-label={`${label}: from ${Math.round(values[0] ?? 0)} to ${Math.round(values[values.length - 1] ?? 0)} ${unit}`}
      data-tone={tone}
    >
      {bars.map((b, i) => (
        <span
          key={i}
          className="ds-trend-bars__bar"
          style={{ blockSize: `${hi > lo ? 20 + ((b - lo) / (hi - lo)) * 80 : 60}%` }}
        />
      ))}
    </span>
  );
}
