// LOOK276 (D510): the "All jobs" list of a run, like the sidebar of a GitHub job page. Jobs in the order of the run,
// each a button with its status glyph and word; three or more jobs of one matrix fold into one row with a chevron and
// the worst state of the group (the same folding rule as `RunFlow`). The job on show is marked.
import { useState } from 'react';
import {
  STATUS_GLYPH,
  Tag,
  type StatusKind,
} from '../../../../../../../packages/ui/src/components/Status';
import type { RunFlowNode } from './RunFlow';

const RANK = ['failed', 'running', 'waiting', 'info', 'off', 'ok'] as const;
const FOLD_FROM = 3;

/** LOOK309 (D538): the state of a run read from its jobs: failed if any job failed, else running if any runs, else waiting
 * if any waits, else done if any passed, else neutral (cancelled, skipped). */
export function runState(
  nodes: readonly Pick<RunFlowNode, 'status'>[],
): StatusKind | undefined {
  if (nodes.length === 0) return undefined;
  const has = (k: StatusKind) => nodes.some((n) => n.status === k);
  return has('failed')
    ? 'failed'
    : has('running')
      ? 'running'
      : has('waiting')
        ? 'waiting'
        : has('ok')
          ? 'ok'
          : 'off';
}

export function RunJobsList({
  nodes,
  label,
  empty,
  groupText,
  groupTitle,
  lead,
}: {
  /** The full words of a group's counts, the title of its compact meta. */
  groupTitle?:
    ((n: number, parts: readonly [word: string, count: number][]) => string) | undefined;
  /** LOOK295: an entry above the jobs (the run's "Summary"); it is current when no job is. LOOK309 (D538): its bar shows the
   * run's own state; `state` names it, and without it the state is read from the jobs of the list (`runState`). */
  lead?:
    | {
        label: string;
        current: boolean;
        onOpen: () => void;
        state?: StatusKind | undefined;
      }
    | undefined;
  nodes: readonly RunFlowNode[];
  label: string;
  empty: string;
  /** "8 jobs" and the word for the group row. */
  groupText: (n: number, parts: readonly [word: string, count: number][]) => string;
}) {
  // A group that holds the job on show starts open.
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set(nodes.flatMap((n) => (n.current && n.group ? [n.group] : []))),
  );
  if (nodes.length === 0) return <p className="ds-runflow__empty">{empty}</p>;
  const size = new Map<string, number>();
  nodes.forEach((n) => n.group && size.set(n.group, (size.get(n.group) ?? 0) + 1));
  const folded = (n: RunFlowNode) =>
    Boolean(n.group && (size.get(n.group) ?? 0) >= FOLD_FROM);
  const row = (n: RunFlowNode, nested: boolean) => {
    const body = (
      <>
        <span className="ds-runflow__glyph" aria-hidden="true">
          {STATUS_GLYPH[n.status]}
        </span>
        <span className="ds-runflow__name" title={n.label}>
          {n.label}
        </span>
        <span className="ds-runflow__sub">{n.sub ?? n.word}</span>
        {n.tag ? <Tag>{n.tag}</Tag> : null}
      </>
    );
    return (
      <li key={n.id} className="ds-jobslist__item" data-nested={nested || undefined}>
        {n.onOpen ? (
          <button
            type="button"
            className="ds-jobslist__row"
            data-status={n.status}
            data-current={n.current || undefined}
            aria-current={n.current ? 'true' : undefined}
            data-list-row
            onClick={n.onOpen}
          >
            {body}
          </button>
        ) : (
          <span className="ds-jobslist__row" data-status={n.status}>
            {body}
          </span>
        )}
      </li>
    );
  };
  const seen = new Set<string>();
  const items = nodes.flatMap((n) => {
    if (!folded(n)) return [row(n, false)];
    const g = n.group as string;
    if (seen.has(g)) return [];
    seen.add(g);
    const members = nodes.filter((m) => m.group === g);
    const status = RANK.find((k) => members.some((m) => m.status === k)) ?? 'off';
    const counts = new Map<string, number>();
    members.forEach((m) => counts.set(m.word, (counts.get(m.word) ?? 0) + 1));
    const isOpen = open.has(g);
    return [
      <li key={`g:${g}`} className="ds-jobslist__item">
        <button
          type="button"
          className="ds-jobslist__row ds-jobslist__group"
          data-status={status}
          title={groupTitle?.(members.length, [...counts])}
          aria-expanded={isOpen}
          onClick={() =>
            setOpen((s) => {
              const x = new Set(s);
              if (x.has(g)) x.delete(g);
              else x.add(g);
              return x;
            })
          }
        >
          <span className="ds-runflow__glyph" aria-hidden="true">
            {STATUS_GLYPH[status]}
          </span>
          <span className="ds-runflow__name" title={g}>
            {g}
          </span>
          <span className="ds-runflow__sub">
            {groupText(members.length, [...counts])}
          </span>
          <span className="ds-jobslist__chevron" aria-hidden="true">
            {isOpen ? '▾' : '▸'}
          </span>
        </button>
        {isOpen ? (
          <ul className="ds-jobslist__list">{members.map((m) => row(m, true))}</ul>
        ) : null}
      </li>,
    ];
  });
  return (
    <ul className="ds-jobslist__list" aria-label={label}>
      {lead ? (
        <li className="ds-jobslist__item ds-jobslist__lead">
          <button
            type="button"
            className="ds-jobslist__row"
            data-lead
            data-status={lead.state ?? runState(nodes)}
            data-current={lead.current || undefined}
            aria-current={lead.current ? 'true' : undefined}
            data-list-row
            onClick={lead.onOpen}
          >
            <span className="ds-runflow__glyph" aria-hidden="true">
              {'\u2261'}
            </span>
            <span className="ds-runflow__name">{lead.label}</span>
          </button>
        </li>
      ) : null}
      {items}
    </ul>
  );
}
