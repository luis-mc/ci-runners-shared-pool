// LOOK276 (D510): the flow of a run, like GitHub's workflow graph. Jobs sit in columns by dependency depth (the shared
// `layoutGraph` of the job graph); SVG connectors join a job to the jobs it needs, measured from the real boxes so a
// group that opens still joins. Jobs of one matrix (`group`) fold into one box "N jobs completed" with "Show all jobs".
// A job that waits for another is hatched and says so. Status is the shared glyph plus a word, never colour alone.
// At phone width the columns stack and each job says "after: a, b" (no connectors).
import { useLayoutEffect, useRef, useState } from 'react';
import { layoutGraph } from '../../../../../../../packages/ui/src/components/JobGraph';
import {
  STATUS_GLYPH,
  type StatusKind,
} from '../../../../../../../packages/ui/src/components/Status';

export interface RunFlowNode {
  id: string;
  label: string;
  status: StatusKind;
  /** The state word ("passed", "running"). */
  word: string;
  /** A muted second line ("4 min 12 s"). */
  sub?: string | undefined;
  /** CRSP957: where it runs, a small tag. */
  tag?: string | undefined;
  /** The matrix this job belongs to; three or more of one group in one column fold into one box. */
  group?: string | undefined;
  /** The job waits for a job that has not finished: hatched, with the words of `blockedText`. */
  blocked?: boolean | undefined;
  current?: boolean | undefined;
  onOpen?: (() => void) | undefined;
}

export interface RunFlowWords {
  /** "12 jobs completed", "3 of 8 jobs running". */
  group: (n: number, parts: readonly [word: string, count: number][]) => string;
  show: string;
  hide: string;
  blocked: string;
  after: string;
  label: string;
}

const FOLD_FROM = 3;
const RANK: StatusKind[] = ['failed', 'running', 'waiting', 'info', 'off', 'ok'];

interface Box {
  key: string;
  members: RunFlowNode[];
}

export function RunFlow({
  nodes,
  edges,
  words,
  empty,
}: {
  nodes: readonly RunFlowNode[];
  edges: readonly (readonly [string, string])[];
  words: RunFlowWords;
  empty: string;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const chart = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const [paths, setPaths] = useState<{ d: string; a: string; b: string }[]>([]);
  // LOOK314: the box under the pointer or with the focus lights its lines and the boxes at their other ends.
  const [hot, setHot] = useState<string | null>(null);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const { stages, edges: kept } = layoutGraph(
    nodes.map((n) => n.id),
    edges,
  );
  // Boxes per stage: a group of FOLD_FROM or more becomes one box.
  const columns: Box[][] = stages.map((ids, col) => {
    const boxes: Box[] = [];
    const groups = new Map<string, RunFlowNode[]>();
    for (const id of ids) {
      const n = byId.get(id) as RunFlowNode;
      if (n.group) groups.set(n.group, [...(groups.get(n.group) ?? []), n]);
    }
    const done = new Set<string>();
    for (const id of ids) {
      const n = byId.get(id) as RunFlowNode;
      const g = n.group ? groups.get(n.group) : undefined;
      if (g && g.length >= FOLD_FROM) {
        if (done.has(n.group as string)) continue;
        done.add(n.group as string);
        boxes.push({ key: `g:${col}:${n.group}`, members: g });
      } else boxes.push({ key: n.id, members: [n] });
    }
    return boxes;
  });
  const boxOf = new Map<string, string>();
  columns.forEach((c) =>
    c.forEach((b) => b.members.forEach((m) => boxOf.set(m.id, b.key))),
  );
  const edgeKey = [...new Set(kept.map(([a, b]) => `${boxOf.get(a)}>${boxOf.get(b)}`))];
  const openKey = [...open].join('|');
  useLayoutEffect(() => {
    const root = chart.current;
    if (!root) return;
    const draw = () => {
      const base = root.getBoundingClientRect();
      const out: { d: string; a: string; b: string }[] = [];
      for (const k of edgeKey) {
        const [a, b] = k.split('>');
        const ea = els.current.get(a ?? '');
        const eb = els.current.get(b ?? '');
        if (!ea || !eb || a === b) continue;
        const ra = ea.getBoundingClientRect();
        const rb = eb.getBoundingClientRect();
        const x1 = ra.right - base.left;
        const y1 = ra.top + ra.height / 2 - base.top;
        const x2 = rb.left - base.left;
        const y2 = rb.top + rb.height / 2 - base.top;
        const m = (x1 + x2) / 2;
        out.push({
          d: `M ${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}`,
          a: a ?? '',
          b: b ?? '',
        });
      }
      setPaths(out);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(root);
    return () => ro.disconnect();
  }, [edgeKey.join(','), openKey, nodes.length]);
  if (nodes.length === 0) return <p className="ds-runflow__empty">{empty}</p>;
  const after = (id: string) =>
    kept.filter(([, b]) => b === id).map(([a]) => byId.get(a)?.label ?? a);
  const labelOfBox = new Map<string, string>();
  columns.forEach((c) =>
    c.forEach((b) =>
      labelOfBox.set(
        b.key,
        b.members.length > 1 ? (b.members[0]?.group ?? '') : (b.members[0]?.label ?? ''),
      ),
    ),
  );
  /** What a folded box waits for: the boxes its jobs need (a folded group by its name). */
  const afterBox = (b: Box): string[] => {
    const ids = new Set(b.members.map((m) => m.id));
    const out = new Set<string>();
    for (const [a, to] of kept)
      if (ids.has(to) && !ids.has(a)) out.add(labelOfBox.get(boxOf.get(a) ?? '') ?? a);
    return [...out];
  };
  const setEl = (k: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(k, el);
    else els.current.delete(k);
  };
  const jobBody = (n: RunFlowNode) => (
    <>
      <span className="ds-runflow__glyph" aria-hidden="true">
        {STATUS_GLYPH[n.status]}
      </span>
      <span className="ds-runflow__text">
        <span className="ds-runflow__name">{n.label}</span>
        <span className="ds-runflow__sub">
          {n.blocked ? words.blocked : [n.word, n.sub].filter(Boolean).join(' · ')}
        </span>
        {after(n.id).length > 0 ? (
          <span className="ds-runflow__after">
            {words.after}: {after(n.id).join(', ')}
          </span>
        ) : null}
      </span>
    </>
  );
  const job = (n: RunFlowNode, ref?: (el: HTMLElement | null) => void) => {
    const props = {
      className: 'ds-runflow__node',
      'data-status': n.status,
      'data-blocked': n.blocked || undefined,
      'data-current': n.current || undefined,
    };
    return n.onOpen ? (
      <button type="button" ref={ref} {...props} data-list-row onClick={n.onOpen}>
        {jobBody(n)}
      </button>
    ) : (
      <span ref={ref} {...props}>
        {jobBody(n)}
      </span>
    );
  };
  const litBoxes = new Set<string>();
  if (hot !== null)
    for (const e of paths)
      if (e.a === hot || e.b === hot) {
        litBoxes.add(e.a);
        litBoxes.add(e.b);
      }
  const hotProps = (key: string) => ({
    'data-lit': litBoxes.has(key) ? '' : undefined,
    onPointerEnter: () => setHot(key),
    onPointerLeave: () => setHot(null),
    onFocus: () => setHot(key),
    onBlur: () => setHot(null),
  });
  return (
    <div
      className="ds-runflow"
      role="group"
      aria-label={words.label}
      data-active={hot !== null ? '' : undefined}
    >
      <div className="ds-runflow__chart" ref={chart}>
        <svg className="ds-runflow__edges" aria-hidden="true" focusable="false">
          {paths.map((e) => (
            <path
              key={e.d}
              className="ds-runflow__edge"
              d={e.d}
              data-lit={hot !== null && (e.a === hot || e.b === hot) ? '' : undefined}
            />
          ))}
        </svg>
        {columns.map((boxes, col) => (
          <ul key={col} className="ds-runflow__col">
            {boxes.map((b) => {
              const first = b.members[0] as RunFlowNode;
              if (b.members.length === 1)
                return (
                  <li key={b.key} className="ds-runflow__item" {...hotProps(b.key)}>
                    {job(first, setEl(b.key))}
                  </li>
                );
              const counts = new Map<string, number>();
              b.members.forEach((m) => counts.set(m.word, (counts.get(m.word) ?? 0) + 1));
              const status =
                RANK.find((k) => b.members.some((m) => m.status === k)) ?? 'off';
              const isOpen = open.has(b.key);
              return (
                <li key={b.key} className="ds-runflow__item" {...hotProps(b.key)}>
                  <div
                    className="ds-runflow__group"
                    data-status={status}
                    data-blocked={b.members.every((m) => m.blocked) || undefined}
                    ref={setEl(b.key)}
                  >
                    <span className="ds-runflow__glyph" aria-hidden="true">
                      {STATUS_GLYPH[status]}
                    </span>
                    <span className="ds-runflow__text">
                      <span className="ds-runflow__name">{first.group}</span>
                      <span className="ds-runflow__sub">
                        {b.members.every((m) => m.blocked)
                          ? words.blocked
                          : words.group(b.members.length, [...counts])}
                      </span>
                      {afterBox(b).length > 0 ? (
                        <span className="ds-runflow__after">
                          {words.after}: {afterBox(b).join(', ')}
                        </span>
                      ) : null}
                    </span>
                    <button
                      type="button"
                      className="ds-runflow__toggle"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpen((s) => {
                          const n = new Set(s);
                          if (n.has(b.key)) n.delete(b.key);
                          else n.add(b.key);
                          return n;
                        })
                      }
                    >
                      {isOpen ? words.hide : words.show}
                    </button>
                    {isOpen ? (
                      <ul className="ds-runflow__members">
                        {b.members.map((m) => (
                          <li key={m.id}>{job(m)}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </div>
  );
}
