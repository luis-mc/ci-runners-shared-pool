// Component 125: trend row (LOOK149, prototype `analytics6.tsx` p-trend). One thing that moved over the range: its name
// (a link when it has a page), a status word that says how (`12% slower`, never colour alone, CORE-5), one detail line
// and its trend as 32 bars of the full row width (component 110, reused). Rows sit in a plain list inside a pane.
import { Link } from 'react-router-dom';
import { Status, type StatusKind } from './Status';
import { TrendBars } from './TrendBars';

export interface TrendRowData {
  name: string;
  to?: string | undefined;
  status: { kind: StatusKind; word: string };
  /** `median 3 min, 2 flaky`. */
  detail?: string | undefined;
  /** Names the picture, read out with its first and last value: `acme/shop run time over the last 14 days`. */
  label: string;
  values: readonly number[];
  tone?: 'ok' | 'needs' | undefined;
  unit?: string | undefined;
}

export function TrendRow({ row }: { row: TrendRowData }) {
  return (
    <li className="ds-trend-row">
      <span className="ds-trend-row__head">
        {row.to ? (
          <Link className="ds-link ds-trend-row__name" to={row.to}>
            {row.name}
          </Link>
        ) : (
          <span className="ds-trend-row__name">{row.name}</span>
        )}
        <Status kind={row.status.kind} word={row.status.word} />
      </span>
      {row.detail ? <span className="ds-sub">{row.detail}</span> : null}
      <span className="ds-trend-row__spark">
        <TrendBars
          label={row.label}
          values={row.values}
          tone={row.tone}
          unit={row.unit}
        />
      </span>
    </li>
  );
}

export function TrendRows({
  rows,
  label,
}: {
  rows: readonly TrendRowData[];
  label?: string | undefined;
}) {
  return (
    <ul className="ds-trend-rows" aria-label={label}>
      {rows.map((r) => (
        <TrendRow key={r.name} row={r} />
      ))}
    </ul>
  );
}
