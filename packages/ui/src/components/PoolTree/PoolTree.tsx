// Component 98: the Pool tree. The work that waits (repository, job) on one side and the pool that runs it (system,
// machine, slot) on the other, with the route between them lit when a row is selected. `fold` groups a big pool by
// system, size or repository and shows the worst state of each group. `select(nodeId)` (a ref handle and the
// `selected` prop) lets the command line pick a node. Rows are of one fixed height in the type scale, so the wires
// follow the Text size choice (UX-111). The token that travels along a lit wire stands still under reduced motion
// (UX-106). The part holds no app copy: nodes and words come from the page.
import {
  useCallback,
  useImperativeHandle,
  useMemo,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { Segmented } from '../Controls';
import { DetailPane, DETAIL_PANE_WORDS, type DetailPaneWords } from '../DetailPane';
import { LiveMark, useLiveOptional, type LiveWords } from '../Live';
import { useReducedMotion } from '../../motion';
import {
  NODE_TONE_GLYPH,
  foldMachines,
  foldNodes,
  routeOf,
  rowsOf,
  selectNode,
  type FoldBy,
  type NodeTone,
  type FoldMachine,
  type OpenState,
  type PoolData,
  type PoolNode,
  type Side,
  type TreeRow,
} from './model';

export interface PoolTreeWords {
  title: string;
  work: string;
  pool: string;
  /** The label of the fold switch. */
  foldBy: string;
  fold: Record<FoldBy, string>;
  /** `3 machines` on a group row. */
  groupCount: (n: number) => string;
  open: string;
  close: string;
  /** The route as chips on a phone: `from → to`. */
  route: string;
  noRoute: string;
  empty: string;
  /** The label and the three options of the view switch (`view` prop). */
  view: string;
  views: Record<PoolView, string>;
  /** The table view: the columns job, gate, machine, slot. */
  columns: { job: string; gate: string; machine: string; slot: string };
  /** The side pane of a picked node (kept for callers that give no `info`). */
  pane: DetailPaneWords;
}

export type PoolView = 'map' | 'tree' | 'table';

/** The gate a waiting job stopped at: the chip drawn after its label. */
export interface PoolGate {
  label: string;
  tone: NodeTone;
}

export const POOL_TREE_WORDS: PoolTreeWords = {
  title: 'Work and pool',
  work: 'Work',
  pool: 'Pool',
  foldBy: 'Group by',
  fold: { system: 'System', size: 'Size', repository: 'Repository' },
  groupCount: (n) => `${n} machines`,
  open: 'Open',
  close: 'Close',
  route: 'Route',
  noRoute: 'Select a row to see its route.',
  empty: 'Nothing here',
  view: 'View',
  views: { map: 'Map', tree: 'Tree', table: 'Table' },
  columns: { job: 'Job', gate: 'Gate', machine: 'Machine', slot: 'Slot' },
  pane: DETAIL_PANE_WORDS,
};

export interface PoolTreeHandle {
  select: (nodeId: string | null) => void;
}

export interface PoolTreeProps {
  data: PoolData;
  words?: PoolTreeWords;
  liveWords?: LiveWords;
  /** Show one side only. */
  only?: Side;
  /** `all` draws a wire for every link; the lit route stays bold when a node is picked. Default `route`. */
  wires?: 'route' | 'all';
  /** Gate chips by work node id (where a waiting job stopped). */
  gates?: Readonly<Record<string, PoolGate>>;
  /** The view switch: Map (both trees and the wires), Tree (the two outlines stacked, no wires), Table. */
  view?: PoolView;
  onViewChange?: (view: PoolView) => void;
  /** Fewer details per row. */
  compact?: boolean;
  /** Rank marks on rows: node id to a short mark (`1`, `2`). */
  marks?: Readonly<Record<string, string>>;
  /** Group the pool side. Needs `machines`. */
  fold?: FoldBy;
  machines?: readonly FoldMachine[];
  onFoldChange?: (by: FoldBy | undefined) => void;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  /** The handle the command line calls: `ref.current.select(nodeId)`. */
  handleRef?: Ref<PoolTreeHandle>;
  headingLevel?: 2 | 3;
  bare?: boolean;
  id?: string;
  /** LOOK276 (D512): what the selected row shows in place, under itself (no side box): its facts and its link. */
  info?: (node: PoolNode) => ReactNode;
  /** The one action of the selected node, for the side pane (shown only when `info` is not given). */
  action?: (node: PoolNode) => ReactNode;
  /** Facts of the selected node for the side pane (shown only when `info` is not given). */
  facts?: (node: PoolNode) => readonly (readonly [string, string])[];
}

function Outline({
  rows,
  side,
  title,
  lit,
  dim,
  selected,
  marks,
  words,
  onPick,
  onToggle,
  onHot,
  compact,
  gates,
  info,
}: {
  /** LOOK314: the row under the pointer or with the focus (null when none): its route lights. */
  onHot: (id: string | null) => void;
  info?: ((node: PoolNode) => ReactNode) | undefined;
  gates?: Readonly<Record<string, PoolGate>> | undefined;
  rows: readonly TreeRow[];
  side: Side;
  title: string;
  lit: ReadonlySet<string>;
  dim: boolean;
  selected: string | null;
  marks: Readonly<Record<string, string>> | undefined;
  words: PoolTreeWords;
  onPick: (id: string) => void;
  onToggle: (id: string, open: boolean) => void;
  compact: boolean;
}) {
  return (
    <div className="ds-pooltree__side" data-side={side}>
      <h3 className="ds-pooltree__sidehead">{title}</h3>
      {rows.length === 0 ? (
        <p className="ds-pooltree__empty">{words.empty}</p>
      ) : (
        <ul role="tree" aria-label={title} className="ds-pooltree__rows">
          {rows.map((r) => (
            <li
              key={r.node.id}
              role="treeitem"
              aria-level={r.depth}
              aria-expanded={r.open ?? undefined}
              aria-selected={r.node.id === selected}
              className="ds-pooltree__row"
              data-tone={r.node.tone}
              data-kind={r.node.kind}
              data-lit={lit.has(r.node.id) ? 'true' : undefined}
              data-dim={dim && !lit.has(r.node.id) ? 'true' : undefined}
              onPointerEnter={() => onHot(r.node.id)}
              onPointerLeave={() => onHot(null)}
              onFocus={() => onHot(r.node.id)}
              onBlur={() => onHot(null)}
            >
              <span className="ds-pooltree__guide" aria-hidden="true">
                {r.guide}
              </span>
              {r.open !== null ? (
                <button
                  type="button"
                  className="ds-pooltree__twist"
                  aria-label={r.open ? words.close : words.open}
                  onClick={() => onToggle(r.node.id, !r.open)}
                >
                  <span aria-hidden="true">{r.open ? '▾' : '▸'}</span>
                </button>
              ) : null}
              <button
                type="button"
                className="ds-pooltree__pick"
                aria-pressed={r.node.id === selected}
                onClick={() => onPick(r.node.id)}
              >
                <span className="ds-pooltree__glyph" aria-hidden="true">
                  {NODE_TONE_GLYPH[r.node.tone]}
                </span>
                {marks?.[r.node.id] ? (
                  <span className="ds-pooltree__mark">{marks[r.node.id]}</span>
                ) : null}
                <span className="ds-pooltree__label" title={r.node.label}>
                  {r.node.label}
                </span>
                {r.node.kind === 'group' && r.node.count !== undefined ? (
                  <span className="ds-pooltree__note">
                    {words.groupCount(r.node.count)}
                  </span>
                ) : r.node.count !== undefined ? (
                  <span className="ds-pooltree__note">{r.node.count}</span>
                ) : null}
                {!compact && r.node.note ? (
                  <span className="ds-pooltree__note">{r.node.note}</span>
                ) : null}
              </button>
              {gates?.[r.node.id] ? (
                <span
                  className="ds-pooltree__gate"
                  data-tone={gates[r.node.id]?.tone}
                  title={gates[r.node.id]?.label}
                >
                  {gates[r.node.id]?.label}
                </span>
              ) : null}
              {info && r.node.id === selected ? (
                <div className="ds-pooltree__info">{info(r.node)}</div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PoolTree({
  data,
  words = POOL_TREE_WORDS,
  liveWords,
  only,
  wires: wiresMode = 'route',
  gates,
  view = 'map',
  onViewChange,
  compact = false,
  marks,
  fold,
  machines,
  onFoldChange,
  selected: selectedProp,
  onSelect,
  handleRef,
  headingLevel = 2,
  bare = false,
  id = 'pooltree',
  info,
  action,
  facts,
}: PoolTreeProps) {
  const live = useLiveOptional();
  const reduced = useReducedMotion();
  const [state, setState] = useState<{ selected: string | null; open: OpenState }>({
    selected: null,
    open: {},
  });

  const folded = useMemo(() => {
    if (!fold || !machines) return null;
    const groups = foldMachines(machines, fold);
    return foldNodes(data.nodes, groups, fold);
  }, [data.nodes, fold, machines]);
  const nodes = folded?.nodes ?? data.nodes;
  const open = useMemo<OpenState>(() => {
    const seed: Record<string, boolean> = {};
    for (const c of folded?.closed ?? []) seed[c] = false;
    return { ...seed, ...state.open };
  }, [folded, state.open]);

  const selected = selectedProp === undefined ? state.selected : selectedProp;
  const select = useCallback(
    (nid: string | null) => {
      setState((s) => selectNode(nodes, { selected: s.selected, open: s.open }, nid));
      onSelect?.(nid);
    },
    [nodes, onSelect],
  );
  useImperativeHandle(handleRef, () => ({ select }), [select]);

  // LOOK314: the route that lights is the one of the row under the pointer or with the focus, else the picked row's.
  const [hot, setHot] = useState<string | null>(null);
  const active = hot ?? selected;
  const route = useMemo(
    () => routeOf({ nodes, links: data.links }, active),
    [nodes, data.links, active],
  );
  const workRows = useMemo(() => rowsOf(nodes, 'work', open), [nodes, open]);
  const poolRows = useMemo(() => rowsOf(nodes, 'pool', open), [nodes, open]);
  const rowIndex = (rows: readonly TreeRow[], nid: string) =>
    rows.findIndex((r) => r.node.id === nid);
  const wireLinks = wiresMode === 'all' ? data.links : route.links;
  const wires = wireLinks
    .map((l) => ({ l, a: rowIndex(workRows, l.from), b: rowIndex(poolRows, l.to) }))
    .filter((w) => w.a >= 0 && w.b >= 0);
  const chosen = info ? null : (nodes.find((n) => n.id === selected) ?? null);
  const toggle = (nid: string, o: boolean) =>
    setState((s) => ({ ...s, open: { ...s.open, [nid]: o } }));
  const byId = new Map(nodes.map((n) => [n.id, n] as const));
  const H = `h${headingLevel}` as const;
  const rowsMax = Math.max(workRows.length, poolRows.length, 1);
  const common = {
    lit: route.nodes,
    dim: active !== null,
    selected,
    marks,
    words,
    onPick: (nid: string) => select(nid === selected ? null : nid),
    onToggle: toggle,
    onHot: setHot,
    compact,
    gates,
    info,
  };

  return (
    <section
      className="ds-pooltree"
      data-only={only}
      data-folded={folded ? 'true' : undefined}
      data-live={live ? (live.paused ? 'paused' : 'live') : undefined}
      aria-labelledby={bare ? undefined : `${id}-title`}
      aria-label={bare ? words.title : undefined}
    >
      {bare ? null : (
        <div className="ds-pooltree__head">
          <H id={`${id}-title`} className="ds-pooltree__title">
            {words.title}
          </H>
          {live ? <LiveMark {...(liveWords ? { words: liveWords } : {})} /> : null}
          {machines && onFoldChange ? (
            <span className="ds-pooltree__fold" role="group" aria-label={words.foldBy}>
              {(['system', 'size', 'repository'] as const).map((by) => (
                <button
                  key={by}
                  type="button"
                  className="ds-pooltree__foldbtn"
                  aria-pressed={fold === by}
                  onClick={() => onFoldChange(fold === by ? undefined : by)}
                >
                  {words.fold[by]}
                </button>
              ))}
            </span>
          ) : null}
          {onViewChange ? (
            <Segmented<PoolView>
              label={words.view}
              allLabel={null}
              options={(['map', 'tree', 'table'] as const).map((v) => ({
                value: v,
                label: words.views[v],
              }))}
              value={view}
              onChange={(v) => onViewChange(v === '' ? 'map' : v)}
            />
          ) : null}
        </div>
      )}
      {view === 'table' && onViewChange ? (
        <table className="ds-pooltree__table">
          <thead>
            <tr>
              <th scope="col">{words.columns.job}</th>
              <th scope="col">{words.columns.gate}</th>
              <th scope="col">{words.columns.machine}</th>
              <th scope="col">{words.columns.slot}</th>
            </tr>
          </thead>
          <tbody>
            {workRows
              .filter((r) => r.open === null)
              .map((r) => {
                const link = data.links.find((l) => l.from === r.node.id);
                const slot = link ? byId.get(link.to) : undefined;
                const machine = slot?.parent ? byId.get(slot.parent) : undefined;
                return (
                  <tr key={r.node.id}>
                    <td>{r.node.label}</td>
                    <td>{gates?.[r.node.id]?.label ?? ''}</td>
                    <td>{machine?.label ?? ''}</td>
                    <td>{slot?.label ?? ''}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      ) : (
        <div
          className="ds-pooltree__body"
          data-view={view}
          data-active={active !== null ? '' : undefined}
        >
          {only !== 'pool' ? (
            <Outline rows={workRows} side="work" title={words.work} {...common} />
          ) : null}
          {!only && view !== 'tree' ? (
            <div className="ds-pooltree__gutter">
              <svg
                className="ds-pooltree__wires"
                aria-hidden="true"
                viewBox={`0 0 1 ${rowsMax}`}
                preserveAspectRatio="none"
                data-rows={rowsMax}
              >
                {wires.map((w) => (
                  <g
                    key={`${w.l.from}>${w.l.to}`}
                    data-lit={
                      route.links.some((l) => l.from === w.l.from && l.to === w.l.to)
                        ? ''
                        : undefined
                    }
                  >
                    <line
                      x1="0"
                      y1={w.a + 0.5}
                      x2="1"
                      y2={w.b + 0.5}
                      vectorEffect="non-scaling-stroke"
                    />
                    {reduced ? null : (
                      <line
                        className="ds-pooltree__token"
                        x1="0"
                        y1={w.a + 0.5}
                        x2="1"
                        y2={w.b + 0.5}
                        vectorEffect="non-scaling-stroke"
                      />
                    )}
                  </g>
                ))}
              </svg>
            </div>
          ) : null}
          {only !== 'work' ? (
            <Outline rows={poolRows} side="pool" title={words.pool} {...common} />
          ) : null}
          {!only ? (
            <div className="ds-pooltree__chips" aria-label={words.route}>
              {route.links.length === 0 ? (
                <p className="ds-pooltree__empty">{words.noRoute}</p>
              ) : (
                route.links.map((l) => (
                  <span key={`${l.from}>${l.to}`} className="ds-pooltree__chip">
                    {byId.get(l.from)?.label} → {byId.get(l.to)?.label}
                  </span>
                ))
              )}
            </div>
          ) : null}
          {chosen ? (
            <DetailPane
              title={chosen.label}
              tone={chosen.tone}
              facts={facts?.(chosen) ?? (chosen.note ? [[chosen.kind, chosen.note]] : [])}
              action={action?.(chosen)}
              onClose={() => select(null)}
              words={words.pane}
            />
          ) : null}
        </div>
      )}
    </section>
  );
}
