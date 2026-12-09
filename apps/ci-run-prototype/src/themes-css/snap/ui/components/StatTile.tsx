// Component 58: a stat tile, one key number with its change and its trend (UX-75). The tile is one link when it leads
// somewhere. The sparkline is hidden from assistive technology; the tile says the same in words (UX-17).
import { Link } from 'react-router-dom';
import { useLayout } from '../layouts/index';
import { Sparkline } from './Charts';
import type { Unit } from './Viz.types';

export type StatChange = 'better' | 'worse' | 'same';
/**
 * What a tile's number means, so the Terminal btop, Dracula and Mocha themes can colour it by meaning (UX-96): `ok` is
 * healthy work, `info` a plain count, `warn` something waiting, `problem` something wrong, `time` a duration,
 * `money` an amount. A tile without a tone is plain. The screen sets it from what the tile says, never from its place.
 */
export type StatTone = 'ok' | 'info' | 'warn' | 'problem' | 'money' | 'time';

const GLYPH: Record<StatChange, string> = { better: '✓', worse: '◷', same: '' };
/** The glyph before the label when `glyph` is set: the tone as a shape, so colour is never the only sign (CORE-5). */
export const STAT_TONE_GLYPH: Record<StatTone, string> = {
  ok: '✓',
  info: '▶',
  warn: '◷',
  problem: '✕',
  time: '◔',
  money: '$',
};

export function StatTile({
  label,
  value,
  unit,
  change,
  changeText,
  trend,
  trendUnit = 'count',
  to,
  linkName,
  loading = false,
  tone,
  note,
  glyph = false,
  big = false,
}: {
  label: string;
  /** The value as text; leave out for "no data yet". */
  value?: string | undefined;
  /** The unit that follows the value (`jobs`, `min`). */
  unit?: string | undefined;
  /** How the value moved, as a word, a glyph and a tone (UX-58); never the Problem tone. */
  change?: StatChange | undefined;
  /** The change in words, such as `up 2 vs the previous 7 days`. */
  changeText?: string | undefined;
  /** The values of the trend, oldest first. */
  trend?: readonly number[] | undefined;
  trendUnit?: Unit | undefined;
  /** Where the tile leads, and the name of that target. */
  to?: string | undefined;
  linkName?: string | undefined;
  loading?: boolean | undefined;
  /** What the number means (UX-96). */
  tone?: StatTone | undefined;
  /** One line under the value, in words: `3 waiting for a slot`. */
  note?: string | undefined;
  /** Draw the shape of the tone before the label (needs `tone`). */
  glyph?: boolean | undefined;
  /** A larger number, for the one tile that leads a page. */
  big?: boolean | undefined;
}) {
  // A layout may draw the tone glyph and the link as a visible line (CRSP508, LayoutInfo.statTile); the words are the same.
  const look = useLayout().statTile;
  const withGlyph = glyph || look?.glyph === true;
  const linkLine = look?.linkLine === true && to !== undefined && linkName !== undefined;
  const none = value === undefined;
  /** A zero that says only "nothing" is lowlit in the Terminal themes that do so (UX-96). */
  const zero = !loading && !none && /^0([.,]0+)?$/.test(value);
  const body = (
    <>
      <span className="ds-stat__label">
        {withGlyph && tone ? (
          <>
            <span className="ds-stat__glyph" aria-hidden="true">
              {STAT_TONE_GLYPH[tone]}
            </span>{' '}
          </>
        ) : null}
        {label}
      </span>{' '}
      <span className="ds-stat__value">
        {loading ? 'Loading' : none ? '–' : value}
        {!loading && !none && unit ? (
          <>
            {' '}
            <span className="ds-stat__unit">{unit}</span>
          </>
        ) : null}
      </span>
      {(none && !loading) || changeText ? (
        <>
          {' '}
          <span className="ds-stat__change" data-change={change}>
            {none && !loading ? (
              'no data yet'
            ) : (
              <>
                {change && GLYPH[change] ? (
                  <span aria-hidden="true">{GLYPH[change]} </span>
                ) : null}
                {changeText}
                {change && change !== 'same' ? (
                  <span className="ds-visually-hidden">, {change}</span>
                ) : null}
              </>
            )}
          </span>
        </>
      ) : null}
      {note ? <span className="ds-stat__note">{note}</span> : null}
      {trend && trend.length > 1 ? (
        <span className="ds-stat__trend" aria-hidden="true">
          <Sparkline label={`${label} trend`} values={trend} unit={trendUnit} />
        </span>
      ) : null}
      {linkLine ? (
        <span className="ds-stat__go">
          {linkName} <span aria-hidden="true">›</span>
        </span>
      ) : to && linkName ? (
        <span className="ds-visually-hidden">. {linkName}</span>
      ) : null}
    </>
  );
  return to ? (
    <Link
      to={to}
      className="ds-stat"
      data-layout-group
      data-tone={tone}
      data-zero={zero || undefined}
      data-size={big ? 'big' : undefined}
    >
      {body}
    </Link>
  ) : (
    <div
      className="ds-stat"
      data-layout-group
      data-tone={tone}
      data-zero={zero || undefined}
      data-size={big ? 'big' : undefined}
    >
      {body}
    </div>
  );
}

/** The tiles of one row: they share one width and one height; two to a row at phone width. */
export function StatGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="ds-stat-grid" data-layout-group>
      {children}
    </div>
  );
}

/**
 * A row of tiles for a screen that leads with them (LOOK152). Under a layout that draws its tiles as a readout (Radar:
 * a coloured edge by tone, the glyph, the link as a line) the row sits in that readout, as on the console's Overview;
 * under every other layout it is the plain row.
 */
export function StatReadout({ children }: { children: React.ReactNode }) {
  return (
    <div className="rdr-readout rdr-readout--wide">
      <StatGrid>{children}</StatGrid>
    </div>
  );
}
