// Component 98, the model: the rows of the two outlines (work that waits on one side, the pool that runs it on the
// other), the route between them, the fold of a big pool and `select`. Pure functions; no words and no app names.
// Rows are of one fixed height, so a wire is plain geometry: a row index on each side.
export type Side = 'work' | 'pool';
export type NodeTone = 'ok' | 'info' | 'warn' | 'problem' | 'off';

export interface PoolNode {
  /** Unique in the page. */
  id: string;
  side: Side;
  /** What the node is, for the page's own words (repository, job, machine, slot ...). */
  kind: string;
  label: string;
  tone: NodeTone;
  parent: string | null;
  /** A line under the label. */
  note?: string | undefined;
  /** A count shown on a branch (finished jobs folded into one row). */
  count?: number | undefined;
}

/** A job (work side) that waits for, or holds, a place (pool side). */
export interface PoolLink {
  from: string;
  to: string;
}

export interface TreeRow {
  node: PoolNode;
  /** 1-based, as aria-level. */
  depth: number;
  /** null: a leaf. */
  open: boolean | null;
  /** The box-drawing guide in front of the row: `│  ├─ `. */
  guide: string;
}

export interface PoolData {
  nodes: readonly PoolNode[];
  links: readonly PoolLink[];
}

/** Which branches the person opened or closed; a branch not named is open. */
export type OpenState = Readonly<Record<string, boolean>>;

export const isOpen = (id: string, open: OpenState): boolean => open[id] ?? true;

function childrenIndex(nodes: readonly PoolNode[]): Map<string | null, PoolNode[]> {
  const m = new Map<string | null, PoolNode[]>();
  for (const n of nodes) m.set(n.parent, [...(m.get(n.parent) ?? []), n]);
  return m;
}

function addGuides(rows: Omit<TreeRow, 'guide'>[]): TreeRow[] {
  const lastAt: boolean[] = [];
  const isLast = rows.map((r, i) => {
    for (let j = i + 1; j < rows.length; j += 1) {
      const d = rows[j]?.depth ?? 0;
      if (d === r.depth) return false;
      if (d < r.depth) return true;
    }
    return true;
  });
  return rows.map((r, i) => {
    lastAt[r.depth] = isLast[i] ?? true;
    let g = '';
    for (let d = 2; d < r.depth; d += 1) g += lastAt[d] ? '   ' : '│  ';
    if (r.depth >= 2) g += isLast[i] ? '└─ ' : '├─ ';
    return { ...r, guide: g };
  });
}

/** The visible rows of one side, in the order the nodes came in, a closed branch hiding its children. */
export function rowsOf(
  nodes: readonly PoolNode[],
  side: Side,
  open: OpenState = {},
): TreeRow[] {
  const side_ = nodes.filter((n) => n.side === side);
  const kids = childrenIndex(side_);
  const rows: Omit<TreeRow, 'guide'>[] = [];
  const walk = (n: PoolNode, depth: number) => {
    const has = (kids.get(n.id)?.length ?? 0) > 0;
    const o = has ? isOpen(n.id, open) : null;
    rows.push({ node: n, depth, open: o });
    if (o) for (const c of kids.get(n.id) ?? []) walk(c, depth + 1);
  };
  for (const root of kids.get(null) ?? []) walk(root, 1);
  return addGuides(rows);
}

export function ancestorsOf(nodes: readonly PoolNode[], id: string): string[] {
  const by = new Map(nodes.map((n) => [n.id, n] as const));
  const out: string[] = [];
  const seen = new Set<string>([id]);
  let cur = by.get(id)?.parent ?? null;
  while (cur && !seen.has(cur)) {
    out.push(cur);
    seen.add(cur);
    cur = by.get(cur)?.parent ?? null;
  }
  return out;
}

function descendantsOf(nodes: readonly PoolNode[], id: string): string[] {
  const kids = childrenIndex(nodes);
  const out: string[] = [];
  const walk = (x: string) => {
    for (const c of kids.get(x) ?? []) {
      out.push(c.id);
      walk(c.id);
    }
  };
  walk(id);
  return out;
}

/**
 * The route of a selected node: the node, the nodes it is linked to on the other side, and the ancestors of all of
 * them. Selecting a branch lights the links of everything under it. Everything else is dimmed.
 */
export function routeOf(
  data: PoolData,
  selected: string | null,
): { nodes: ReadonlySet<string>; links: readonly PoolLink[] } {
  if (!selected) return { nodes: new Set(), links: [] };
  const mine = new Set([selected, ...descendantsOf(data.nodes, selected)]);
  const links = data.links.filter((l) => mine.has(l.from) || mine.has(l.to));
  const lit = new Set<string>(mine);
  for (const l of links) {
    lit.add(l.from);
    lit.add(l.to);
  }
  for (const id of [...lit]) for (const a of ancestorsOf(data.nodes, id)) lit.add(a);
  return { nodes: lit, links };
}

/**
 * `select(nodeId)`: the new state when the command line (or a click) selects a node. The node's ancestors open so
 * the row is on screen, and the same node again keeps the selection. An unknown id changes nothing.
 */
export function selectNode(
  nodes: readonly PoolNode[],
  state: { selected: string | null; open: OpenState },
  id: string | null,
): { selected: string | null; open: OpenState } {
  if (id === null) return { selected: null, open: state.open };
  if (!nodes.some((n) => n.id === id)) return state;
  const open = { ...state.open };
  for (const a of ancestorsOf(nodes, id)) open[a] = true;
  return { selected: id, open };
}

// ------------------------------------------------------------------------------------------------- fold

/** How bad a machine (or a group of them) is, worst last. */
export type Worst = 'online' | 'busy' | 'drained' | 'over' | 'offline';
const RANK: Record<Worst, number> = {
  online: 0,
  busy: 1,
  drained: 2,
  over: 3,
  offline: 4,
};
export const worstOf = (a: Worst, b: Worst): Worst => (RANK[a] >= RANK[b] ? a : b);

export type FoldBy = 'system' | 'size' | 'repository';

/** What the fold needs to know about one machine. A page maps its own data to this. */
export interface FoldMachine {
  id: string;
  worst: Worst;
  /** Jobs on the machine. */
  jobs: number;
  /** The group key of each way to fold; a missing key goes to the group `none`. */
  system?: { id: string; name: string } | undefined;
  size?: { id: string; name: string; rank: number } | undefined;
  repository?: { id: string; name: string } | undefined;
}

export interface FoldGroup {
  id: string;
  name: string;
  machines: string[];
  jobs: number;
  worst: Worst;
  over: number;
  offline: number;
}

/** Groups a big pool by system, size or repository. A group shows the worst state of its machines. */
export function foldMachines(
  machines: readonly FoldMachine[],
  by: FoldBy,
  noneName = '—',
): FoldGroup[] {
  const groups = new Map<string, FoldGroup>();
  const sizeRank = new Map<string, number>();
  for (const m of machines) {
    const key = m[by];
    const id = key?.id ?? 'none';
    const name = key?.name ?? noneName;
    if (by === 'size' && m.size) sizeRank.set(id, m.size.rank);
    let g = groups.get(id);
    if (!g) {
      g = { id, name, machines: [], jobs: 0, worst: 'online', over: 0, offline: 0 };
      groups.set(id, g);
    }
    g.machines.push(m.id);
    g.jobs += m.jobs;
    g.worst = worstOf(g.worst, m.worst);
    if (m.worst === 'over') g.over += 1;
    if (m.worst === 'offline') g.offline += 1;
  }
  const list = [...groups.values()];
  if (by === 'size')
    return list.sort(
      (a, b) =>
        (sizeRank.get(a.id) ?? Infinity) - (sizeRank.get(b.id) ?? Infinity) ||
        a.name.localeCompare(b.name),
    );
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export const WORST_TONE: Record<Worst, NodeTone> = {
  online: 'ok',
  busy: 'info',
  drained: 'warn',
  over: 'problem',
  offline: 'problem',
};
export const NODE_TONE_GLYPH: Record<NodeTone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
};

/**
 * The pool side of a folded tree: each group becomes a branch (its tone is the worst state of its machines) and the
 * machines move under it. Nodes that are not machines of a group keep their place. The groups start closed; the
 * returned `closed` ids are the default of the open state.
 */
export function foldNodes(
  nodes: readonly PoolNode[],
  groups: readonly FoldGroup[],
  by: FoldBy,
): { nodes: PoolNode[]; closed: string[] } {
  const groupOf = new Map<string, string>();
  const made: PoolNode[] = groups.map((g) => {
    const id = `group:${by}:${g.id}`;
    for (const m of g.machines) groupOf.set(m, id);
    return {
      id,
      side: 'pool',
      kind: 'group',
      label: g.name,
      tone: WORST_TONE[g.worst],
      parent: null,
      count: g.machines.length,
    };
  });
  const moved = nodes.map((n) =>
    groupOf.has(n.id) ? { ...n, parent: groupOf.get(n.id) ?? null } : n,
  );
  const poolFirst = moved.filter(
    (n) => n.side === 'pool' && n.parent?.startsWith('group:'),
  );
  const rest = moved.filter((n) => !poolFirst.includes(n));
  return { nodes: [...rest, ...made, ...poolFirst], closed: made.map((n) => n.id) };
}
