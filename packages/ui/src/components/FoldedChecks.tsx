// Component 115: folded checks (LOOK127, UX-116). The "I'll do it myself" fold of a problem: one line that opens the
// steps a person does by hand, per operating system. Closed when crsp can fix the problem; open (shown first) only
// when crsp cannot. The steps are passed as content; the part never invents a word.
import type { ReactNode } from 'react';

export function FoldedChecks({
  summary,
  open = false,
  children,
}: {
  /** The one line that opens the fold: `I'll do it myself`. */
  summary: string;
  /** Open on first draw: true only when crsp cannot fix the problem. */
  open?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <details className="ds-details ds-folded-checks" open={open}>
      <summary>{summary}</summary>
      <div className="ds-folded-checks__body">{children}</div>
    </details>
  );
}

/** One operating system's steps inside a fold: its name, then the steps in order. */
export function FoldedChecksOs({
  os,
  steps,
}: {
  os: string;
  steps: readonly ReactNode[];
}) {
  return (
    <div className="ds-folded-checks__os">
      <b>{os}</b>
      <ol>
        {steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </div>
  );
}
