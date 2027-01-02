// Component 127: status row, progress list and code diff (LOOK149, prototype `setup6.tsx`, `setup8.tsx`).
// A status row is one line of a setup list: its status word, a bold title, one detail line and, on the right, its
// actions. A progress list is the steps of a join or a pull request as done, now and next, said in words (CORE-5). A
// code diff shows one line that changes, before and after, as a person reads it in a pull request.
import type { ReactNode } from 'react';
import { Status, type StatusKind } from './Status';

export function StatusRow({
  kind,
  word,
  title,
  detail,
  actions,
}: {
  kind: StatusKind;
  word: string;
  title: string;
  detail?: ReactNode | undefined;
  /** The buttons and links on the right; they wrap under the words on a phone. */
  actions?: ReactNode | undefined;
}) {
  return (
    <li className="ds-statusrow">
      <div className="ds-row">
        <span className="ds-row__main">
          <Status kind={kind} word={word} /> <b>{title}</b>
          {detail ? <span className="ds-sub">{detail}</span> : null}
        </span>
        {actions ? <span className="ds-row__actions">{actions}</span> : null}
      </div>
    </li>
  );
}

export function StatusRows({
  children,
  label,
}: {
  children: ReactNode;
  label?: string | undefined;
}) {
  return (
    <ul className="ds-statusrows" aria-label={label}>
      {children}
    </ul>
  );
}

/** The steps in order; `at` is the one under way (`steps.length` and above: all done). */
export function ProgressList({
  steps,
  at,
  label,
}: {
  steps: readonly string[];
  at: number;
  label?: string | undefined;
}) {
  return (
    <ul className="ds-progresslist" aria-live="polite" aria-label={label}>
      {steps.map((s, i) => (
        <li key={s}>
          <Status
            kind={i < at ? 'ok' : i === at ? 'waiting' : 'off'}
            word={i < at ? 'done' : i === at ? 'now' : 'next'}
          />{' '}
          {s}
        </li>
      ))}
    </ul>
  );
}

export function CodeDiff({
  label,
  file,
  line,
  before,
  after,
}: {
  /** Names the change, read out: `The runs-on line`. */
  label: string;
  /** `.github/workflows/ci.yml`. */
  file?: string | undefined;
  /** The line number in the file. */
  line?: number | undefined;
  before: string;
  after: string;
}) {
  return (
    <figure className="ds-codediff" aria-label={label}>
      {file ? (
        <figcaption className="ds-codediff__file">
          {file}
          {line === undefined ? '' : `, line ${line}`}
        </figcaption>
      ) : null}
      <pre className="ds-codediff__body">
        <span className="ds-codediff__line" data-change="removed">
          <span className="ds-codediff__mark" aria-hidden="true">
            -
          </span>
          <span className="ds-visually-hidden">removed </span>
          {before}
          {'\n'}
        </span>
        <span className="ds-codediff__line" data-change="added">
          <span className="ds-codediff__mark" aria-hidden="true">
            +
          </span>
          <span className="ds-visually-hidden">added </span>
          {after}
          {'\n'}
        </span>
      </pre>
    </figure>
  );
}
