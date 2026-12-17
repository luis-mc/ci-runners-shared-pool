// The rows and cells of a Sheet page (CRSP571, LOOK105): a row is one block of the worksheet, a cell sits on the
// tracks it names (`c` first track, `s` span). The frame numbers the rows and draws the ruler; a row holds no number.
// Ported from the approved prototype's grid, without its cursor state (the frame owns the cursor). It holds no words.
import type { CSSProperties, ReactElement, ReactNode } from 'react';

export type Tone = 'ok' | 'waiting' | 'problem' | 'note' | 'info' | 'off';

export interface RowProps {
  className?: string | undefined;
  /** A tint for the whole row (a head band, a note row). */
  tint?: 'waiting' | 'problem' | 'ok' | 'note' | 'bg2' | undefined;
  /** The double rule that closes a totals block. */
  rule?: boolean | undefined;
  /** A head band: it stays under the ruler while its range is read. */
  band?: boolean | undefined;
  children?: ReactNode | undefined;
}

export function Row({ className, tint, rule, band, children }: RowProps) {
  return (
    <div
      role="row"
      className={['sh-row', className].filter(Boolean).join(' ')}
      data-tint={tint}
      data-rule={rule ? 'true' : undefined}
      data-band={band ? 'true' : undefined}
    >
      {children}
    </div>
  );
}

export interface CellProps {
  /** First track (0 is A). */
  c: number;
  /** Tracks spanned. */
  s: number;
  className?: string | undefined;
  align?: 'r' | 'c' | undefined;
  tone?: Tone | undefined;
  fill?: 'ok' | 'waiting' | 'problem' | 'note' | 'bg2' | 'busy' | undefined;
  strong?: boolean | undefined;
  muted?: boolean | undefined;
  big?: 'title' | 'value' | undefined;
  /** A corner mark: a row that needs the user. */
  mark?: 'waiting' | undefined;
  children?: ReactNode | undefined;
}

export function Cell({
  c,
  s,
  className,
  align,
  tone,
  fill,
  strong,
  muted,
  big,
  mark,
  children,
}: CellProps) {
  return (
    <div
      role="gridcell"
      className={['sh-cell', className].filter(Boolean).join(' ')}
      style={{ '--c': c + 1, '--s': s } as CSSProperties}
      data-align={align}
      data-tone={tone}
      data-fill={fill}
      data-strong={strong ? 'true' : undefined}
      data-muted={muted ? 'true' : undefined}
      data-big={big}
      data-mark={mark}
    >
      {children}
    </div>
  );
}

/** An empty row: the sheet's breathing line. */
export const Blank = ({ k }: { k: string }) => <Row key={k} className="sh-blank" />;

/** Split `total` tracks by weights: whole tracks, at least one each, as the weights ask. */
export function allocate(weights: readonly number[], total: number): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => (w / sum) * total);
  const out = raw.map((x) => Math.max(1, Math.floor(x)));
  let rest = total - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((x, i) => [x - Math.floor(x), i] as const)
    .sort((a, b) => b[0] - a[0]);
  for (let k = 0; rest > 0 && order.length > 0; k = (k + 1) % order.length) {
    out[order[k]![1]]! += 1;
    rest -= 1;
  }
  while (rest < 0) {
    const i = out.indexOf(Math.max(...out));
    if (out[i]! <= 1) break;
    out[i]! -= 1;
    rest += 1;
  }
  return out;
}

/** `k` equal parts of `total` tracks as [start, span] pairs. */
export function parts(total: number, k: number, from = 0): [number, number][] {
  const spans = allocate(Array<number>(k).fill(1), total);
  let at = from;
  return spans.map((s) => {
    const out: [number, number] = [at, s];
    at += s;
    return out;
  });
}

export interface Col<R> {
  id: string;
  label: string;
  /** Weight on 12 tracks. */
  w: number;
  /** 1 is the name; a column of a higher rank folds under the name on a narrow screen. */
  rank: number;
  /** Takes the extra tracks of 14 and 16. */
  grow?: boolean | undefined;
  right?: boolean | undefined;
  /** The state of the record: sits at the right of the name on a phone. */
  state?: boolean | undefined;
  cell: (r: R) => ReactNode;
}

interface Planned<R> {
  col: Col<R>;
  c: number;
  s: number;
}

/** Which columns stay columns at `n` tracks, and where they sit. */
export function planCols<R>(
  cols: readonly Col<R>[],
  n: number,
  limits: readonly [number, number] = [4, 3],
): Planned<R>[] {
  const limit = n >= 12 ? 99 : n >= 8 ? limits[0] : limits[1];
  const kept = cols.filter((c) => c.rank <= limit);
  const growers = kept.filter((c) => c.grow).length;
  const extra = n > 12 && growers > 0 ? (n - 12) / growers : 0;
  const spans = allocate(
    kept.map((c) => c.w + (c.grow ? extra : 0)),
    n,
  );
  let at = 0;
  return kept.map((col, i) => {
    const out = { col, c: at, s: spans[i]! };
    at += spans[i]!;
    return out;
  });
}

export interface TableOpts<R> {
  n: number;
  cols: readonly Col<R>[];
  rows: readonly R[];
  printOf: (r: R) => string;
  prefix: string;
  /** A class for a row (an offline row is quiet). */
  rowClass?: ((r: R) => string | undefined) | undefined;
  /** The highest column rank kept as a column at 8 tracks and at 6 tracks. */
  limits?: readonly [number, number] | undefined;
}

/** A table as rows: the column head, then one row per record; on a phone each record is a name row and label rows. */
export function tableRows<R>(o: TableOpts<R>): ReactElement<RowProps>[] {
  const out: ReactElement<RowProps>[] = [];
  const { n, cols, rows, prefix } = o;
  if (n === 2) {
    for (const r of rows) {
      const k = `${prefix}-${o.printOf(r)}`;
      const name = cols.find((c) => c.rank === 1) ?? cols[0]!;
      const state = cols.find((c) => c.state);
      const cls = o.rowClass?.(r);
      out.push(
        <Row key={`${k}-n`} className={`sh-rec ${cls ?? ''}`}>
          <Cell c={0} s={2} className="sh-recname" strong>
            <span className="sh-recname__n">{name.cell(r)}</span>
            {state ? <span className="sh-recname__s">{state.cell(r)}</span> : null}
          </Cell>
        </Row>,
      );
      for (const col of cols) {
        if (col === name || col === state) continue;
        out.push(
          col.label === '' ? (
            <Row key={`${k}-${col.id}`} className={cls}>
              <Cell c={0} s={2} align="r">
                {col.cell(r)}
              </Cell>
            </Row>
          ) : (
            <Row key={`${k}-${col.id}`} className={cls}>
              <Cell c={0} s={1} muted strong>
                {col.label}
              </Cell>
              <Cell c={1} s={1} align={col.right ? 'r' : undefined}>
                {col.cell(r)}
              </Cell>
            </Row>
          ),
        );
      }
    }
    return out;
  }
  const plan = planCols(cols, n, o.limits);
  const hidden = cols.filter((c) => !plan.some((p) => p.col === c));
  out.push(
    <Row key={`${prefix}-head`} className="sh-colhead">
      {plan.map((p) => (
        <Cell key={p.col.id} c={p.c} s={p.s} align={p.col.right ? 'r' : undefined} strong>
          {p.col.label}
        </Cell>
      ))}
    </Row>,
  );
  for (const r of rows)
    out.push(
      <Row key={`${prefix}-${o.printOf(r)}`} className={o.rowClass?.(r)}>
        {plan.map((p, i) => (
          <Cell
            key={p.col.id}
            c={p.c}
            s={p.s}
            align={p.col.right ? 'r' : undefined}
            strong={i === 0}
          >
            {p.col.cell(r)}
            {i === 0
              ? hidden.map((h) => (
                  <span key={h.id} className="sh-sub">
                    {h.label ? `${h.label} ` : ''}
                    {h.cell(r)}
                  </span>
                ))
              : null}
          </Cell>
        ))}
      </Row>,
    );
  return out;
}
