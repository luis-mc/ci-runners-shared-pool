// Component 114: problem row (LOOK127, UX-116). One problem of the Doctor: a state word and the title, the detail
// under it, then on the right the one thing to do. crsp's own fix comes first: a primary "Fix it" with the line that
// says what crsp will do. The steps a person does by hand sit in a fold under it ("I'll do it myself"), closed when
// crsp can fix the problem and open when it cannot. The Fix it button says it is busy while it runs.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from './Button';
import { FoldedChecks } from './FoldedChecks';
import { Status, type StatusKind } from './Status';

export interface ProblemFix {
  /** `Fix it`. */
  label: string;
  busyLabel: string;
  busy: boolean;
  /** What crsp will do, as the sentence under the detail (`Fix it: crsp will start the engine.`). */
  says: string;
  onPress: () => void;
}

export function ProblemRow({
  kind,
  word,
  title,
  detail,
  extra,
  fix,
  action,
  link,
  manual,
}: {
  kind: StatusKind;
  word: string;
  title: string;
  detail: string;
  /** One more line under the detail. */
  extra?: string | undefined;
  /** crsp can fix it: the primary button comes first (UX-116). */
  fix?: ProblemFix | undefined;
  /** Another one-press action for a problem that is not a fix (a confirmation opener). */
  action?:
    { label: string; disabled?: boolean | undefined; onPress: () => void } | undefined;
  link?: { to: string; label: string } | undefined;
  /** The steps to do by hand, per system, folded; open only when crsp cannot fix it. */
  manual?:
    | {
        summary: string;
        steps: ReactNode;
        /** The button inside the fold that says the person did it (runs a check). */
        done?: { label: string; busyLabel: string; busy: boolean; onPress: () => void };
      }
    | undefined;
}) {
  return (
    <li className="ds-problem">
      <div className="ds-row">
        <span className="ds-row__main">
          <Status kind={kind} word={word} /> <b>{title}</b>
          <span className="ds-sub">{detail}</span>
          {extra ? <span className="ds-sub">{extra}</span> : null}
          {fix ? <span className="ds-sub">{fix.says}</span> : null}
        </span>
        <span className="ds-row__actions">
          {fix ? (
            <Button
              kind="primary"
              busy={fix.busy}
              busyLabel={fix.busyLabel}
              onPress={fix.onPress}
            >
              {fix.label}
            </Button>
          ) : null}
          {action ? (
            <Button kind="primary" disabled={action.disabled} onPress={action.onPress}>
              {action.label}
            </Button>
          ) : null}
          {link ? (
            <Link className="ds-link" to={link.to}>
              {link.label}
            </Link>
          ) : null}
        </span>
      </div>
      {manual ? (
        <FoldedChecks summary={manual.summary} open={!fix && !action}>
          {manual.steps}
          {manual.done ? (
            <p className="ds-fold-line">
              <Button
                kind="primary"
                busy={manual.done.busy}
                busyLabel={manual.done.busyLabel}
                onPress={manual.done.onPress}
              >
                {manual.done.label}
              </Button>
            </p>
          ) : null}
        </FoldedChecks>
      ) : null}
    </li>
  );
}
