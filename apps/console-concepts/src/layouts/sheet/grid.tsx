// The worksheet grid of the Sheet layout: tracks, rows with a numbered gutter, cells with an address, the cursor,
// and a table planner that fits any column set to 2, 6, 8, 12, 14 or 16 tracks. It holds no words: every word is
// handed in from the data. Column letters and row numbers are built here at run time.
import {
  Children,
  cloneElement,
  createContext,
  useContext,
  useEffect,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';

/** The letter of track `i` (0 is A). Built at run time, never written as a literal. */
export const letter = (i: number): string => String.fromCharCode(65 + i);

/** Tracks for a window width: 2 phone, 6 tablet upright, 8 tablet on its side, 12, 14 and 16 desktop. */
export function tracksFor(width: number): number {
  if (width < 600) return 2;
  if (width < 900) return 6;
  if (width < 1200) return 8;
  if (width < 1500) return 12;
  if (width < 1800) return 14;
  return 16;
}

export function useTracks(): number {
  const get = () => (typeof window === 'undefined' ? 12 : tracksFor(window.innerWidth));
  const [n, setN] = useState(get);
  useEffect(() => {
    const fn = () => setN(get());
    fn();
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }, []);
  return n;
}

export interface Cursor {
  r: number;
  c: number;
}

export interface GridCtx {
  n: number;
  cur: Cursor;
  pick: (r: number, c: number) => void;
}

export const GridContext = createContext<GridCtx>({
  n: 12,
  cur: { r: 1, c: 0 },
  pick: () => undefined,
});
const RowContext = createContext(0);

export type Tone = 'ok' | 'waiting' | 'problem' | 'note' | 'info' | 'off' | 'muted';

// ---------------------------------------------------------------------------------------------- rows and cells

export interface RowProps {
  /** Set by the grid: the row number in the gutter. */
  num?: number | undefined;
  className?: string | undefined;
  /** A tint for the whole row (a head band, a result row, a note row). */
  tint?: 'waiting' | 'problem' | 'ok' | 'note' | 'bg2' | undefined;
  /** A folded group shows `+` in the gutter, an open one the minus sign. */
  fold?: 'closed' | 'open' | undefined;
  /** Pressing the fold sign opens or closes the group. */
  onFold?: (() => void) | undefined;
  /** The double rule that closes a totals block. */
  rule?: boolean | undefined;
  /** The row sticks under the ruler while its range is read. */
  sticky?: boolean | undefined;
  /** The text of the range for the status line (`5 machines`). */
  count?: string | undefined;
  /** The one `crsp` command that reads the same thing. */
  cli?: string | null | undefined;
  band?: boolean | undefined;
  children?: ReactNode | undefined;
}

export function Row({
  num = 0,
  className,
  tint,
  fold,
  onFold,
  rule,
  sticky,
  count,
  band,
  children,
}: RowProps) {
  const g = useContext(GridContext);
  const lit = g.cur.r === num;
  return (
    <RowContext.Provider value={num}>
      <div
        role="row"
        className={['sh-row', className].filter(Boolean).join(' ')}
        data-r={num}
        data-tint={tint}
        data-rule={rule ? 'true' : undefined}
        data-sticky={sticky || band ? 'true' : undefined}
        data-band={band ? 'true' : undefined}
        data-count={count}
      >
        <div className="sh-gut" role="rowheader" data-lit={lit ? 'true' : undefined}>
          {fold ? (
            <button type="button" className="sh-gut__fold" tabIndex={-1} onClick={onFold}>
              {fold === 'closed' ? '+' : '−'}
            </button>
          ) : null}
          {num}
        </div>
        <div className="sh-cells">{children}</div>
      </div>
    </RowContext.Provider>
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
  fill?: 'ok' | 'waiting' | 'problem' | 'note' | 'accent' | 'bg2' | 'busy' | undefined;
  /** Where the cell's link goes, in words, for the bar. */
  go?: string | undefined;
  /** The full text of the cell when it differs from what is drawn. */
  text?: string | undefined;
  /** The crsp command the bar shows for this cell. */
  cli?: string | null | undefined;
  /** The cell can be changed. */
  edit?: boolean | undefined;
  /** A changed cell. */
  changed?: boolean | undefined;
  /** A corner mark: a row that needs the user. */
  mark?: 'waiting' | undefined;
  /** The cursor skips this cell. */
  skip?: boolean | undefined;
  strong?: boolean | undefined;
  muted?: boolean | undefined;
  big?: 'title' | 'value' | 'lead' | 'result' | undefined;
  children?: ReactNode | undefined;
}

export function Cell({
  c,
  s,
  className,
  align,
  tone,
  fill,
  go,
  text,
  cli,
  edit,
  changed,
  mark,
  skip,
  strong,
  muted,
  big,
  children,
}: CellProps) {
  const r = useContext(RowContext);
  const g = useContext(GridContext);
  const here = g.cur.r === r && g.cur.c === c;
  const style = { '--c': c + 1, '--s': s } as CSSProperties;
  return (
    <div
      role="gridcell"
      className={['sh-cell', className].filter(Boolean).join(' ')}
      style={style}
      data-cell={skip ? undefined : 'true'}
      data-r={r}
      data-c={c}
      data-s={s}
      data-cur={here ? 'true' : undefined}
      data-align={align}
      data-tone={tone}
      data-fill={fill}
      data-go={go}
      data-text={text}
      data-cli={cli ?? undefined}
      data-edit={edit ? 'true' : undefined}
      data-changed={changed ? 'true' : undefined}
      data-mark={mark}
      data-strong={strong ? 'true' : undefined}
      data-muted={muted ? 'true' : undefined}
      data-big={big}
      tabIndex={here && !skip ? 0 : -1}
      onClick={skip ? undefined : () => g.pick(r, c)}
    >
      {children}
    </div>
  );
}

/** Numbers the rows 1, 2, 3 and draws the grid. */
export function GridBody({ rows }: { rows: readonly ReactElement<RowProps>[] }) {
  return (
    <>
      {Children.toArray(rows).map((row, i) =>
        cloneElement(row as ReactElement<RowProps>, { num: i + 1 }),
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- glyph meters

/** `█` filled, `░` free, as a string of `width` characters. */
export function blocks(percent: number | null, width = 8): string {
  if (percent === null) return '';
  const k = Math.max(0, Math.min(width, Math.round((percent / 100) * width)));
  return '█'.repeat(k) + '░'.repeat(width - k);
}

/** `■` held, `□` free, for `used` of `total` slots. */
export function slotCells(used: number, total: number): string {
  return '■'.repeat(Math.min(used, total)) + '□'.repeat(Math.max(0, total - used));
}

/** The two numbers of `4 of 6`, or null. */
export function ofPair(text: string): [number, number] | null {
  const m = /(\d+)\D+(\d+)/.exec(text);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

// ---------------------------------------------------------------------------------------------- tracks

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

// ---------------------------------------------------------------------------------------------- tables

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
  /** Not shown on a phone (a rank number, a row link). */
  phoneSkip?: boolean | undefined;
  /** The head, when it is more than the label (the sort mark). */
  head?: ReactNode | undefined;
  cell: (r: R) => ReactNode;
  text?: ((r: R) => string) | undefined;
}

export interface Planned<R> {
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
  const weights = kept.map((c) => c.w + (c.grow ? extra : 0));
  const total = n >= 12 ? n : n;
  const spans = allocate(weights, total);
  let at = 0;
  return kept.map((col, i) => {
    const out = { col, c: at, s: spans[i]! };
    at += spans[i]!;
    return out;
  });
}

type RowEls = ReactElement<RowProps>[];

export interface TableOpts<R> {
  n: number;
  cols: readonly Col<R>[];
  rows: readonly R[];
  keyOf: (r: R) => string;
  prefix: string;
  /** A class for a row (an offline row is quiet). */
  rowClass?: (r: R) => string | undefined;
  /** A row that needs the user. */
  mark?: ((r: R) => boolean) | undefined;
  /** The first row stands out (Suggestions). */
  first?: boolean | undefined;
  /** Fill the state column's cell with a tint. */
  fill?: ((r: R, col: Col<R>) => CellProps['fill']) | undefined;
  /** Rows to add under a data row (a note row). */
  after?: ((r: R) => RowEls) | undefined;
  noHead?: boolean | undefined;
  /** The highest column rank kept as a column at 8 tracks and at 6 tracks. */
  limits?: readonly [number, number] | undefined;
}

const textOf = (node: ReactNode): string | undefined =>
  typeof node === 'string' || typeof node === 'number' ? String(node) : undefined;

/** A table as rows: the column head, then one row per record; on a phone each record is a name row and label rows. */
export function tableRows<R>(o: TableOpts<R>): ReactElement<RowProps>[] {
  const out: ReactElement<RowProps>[] = [];
  const { n, cols, rows, prefix } = o;
  if (n === 2) {
    rows.forEach((r, ri) => {
      const k = `${prefix}-${o.keyOf(r)}`;
      const name = cols.find((c) => c.rank === 1) ?? cols[0]!;
      const state = cols.find((c) => c.state);
      const cls = o.rowClass?.(r);
      out.push(
        <Row key={`${k}-n`} className={`sh-rec ${cls ?? ''}`}>
          <Cell
            c={0}
            s={2}
            className="sh-recname"
            strong
            mark={o.mark?.(r) ? 'waiting' : undefined}
            fill={state ? o.fill?.(r, state) : undefined}
          >
            <span className="sh-recname__n">{name.cell(r)}</span>
            {state ? <span className="sh-recname__s">{state.cell(r)}</span> : null}
          </Cell>
        </Row>,
      );
      for (const col of cols) {
        if (col === name || col === state || col.phoneSkip) continue;
        const text = col.text?.(r) ?? textOf(col.cell(r));
        if (col.label === '') {
          out.push(
            <Row key={`${k}-${col.id}`} className={cls}>
              <Cell c={0} s={2} align="r" text={text}>
                {col.cell(r)}
              </Cell>
            </Row>,
          );
        } else {
          out.push(
            <Row key={`${k}-${col.id}`} className={cls}>
              <Cell c={0} s={1} muted strong>
                {col.label}
              </Cell>
              <Cell c={1} s={1} align={col.right ? 'r' : undefined} text={text}>
                {col.cell(r)}
              </Cell>
            </Row>,
          );
        }
      }
      if (o.after) out.push(...o.after(r));
      void ri;
    });
    return out;
  }
  const plan = planCols(cols, n, o.limits);
  const hidden = cols.filter((c) => !plan.some((p) => p.col === c));
  if (!o.noHead)
    out.push(
      <Row key={`${prefix}-head`} className="sh-colhead">
        {plan.map((p) => (
          <Cell
            key={p.col.id}
            c={p.c}
            s={p.s}
            align={p.col.right ? 'r' : undefined}
            strong
          >
            {p.col.head ?? p.col.label}
          </Cell>
        ))}
      </Row>,
    );
  rows.forEach((r, ri) => {
    const cls = o.rowClass?.(r);
    out.push(
      <Row
        key={`${prefix}-${o.keyOf(r)}`}
        className={`${cls ?? ''} ${o.first && ri === 0 ? 'sh-first' : ''}`}
      >
        {plan.map((p, i) => {
          const body = p.col.cell(r);
          const subs =
            i === 0
              ? hidden
                  .filter((h) => !h.phoneSkip || h.label !== '')
                  .map((h) => (
                    <span key={h.id} className="sh-sub">
                      {h.label ? `${h.label} ` : ''}
                      {h.cell(r)}
                    </span>
                  ))
              : null;
          return (
            <Cell
              key={p.col.id}
              c={p.c}
              s={p.s}
              align={p.col.right ? 'r' : undefined}
              mark={i === 0 && o.mark?.(r) ? 'waiting' : undefined}
              strong={i === 0}
              fill={o.fill?.(r, p.col)}
              text={p.col.text?.(r) ?? textOf(body)}
            >
              {body}
              {subs}
            </Cell>
          );
        })}
      </Row>,
    );
    if (o.after) out.push(...o.after(r));
  });
  return out;
}
