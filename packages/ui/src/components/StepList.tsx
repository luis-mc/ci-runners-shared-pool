// Component 121: step list (LOOK149, prototype `screens.tsx` StepList). The steps of a running or finished job as a
// glyph list with times. Passed steps fold into one line; the running or failed step is open with its last lines; the
// next three show and the rest are counted. A job that finished without a running or failed step folds whole.
import { formatDuration } from './format';

export type StepState =
  'pending' | 'running' | 'passed' | 'failed' | 'skipped' | 'cancelled';

export interface StepData {
  n: number;
  name: string;
  state: StepState;
  secs: number;
  /** The last lines of the step, shown while it is running or failed. */
  log?: readonly string[] | undefined;
}

export const STEP_GLYPH: Record<StepState, string> = {
  pending: '·',
  running: '▶',
  passed: '✓',
  failed: '✕',
  skipped: '–',
  cancelled: '⊘',
};

function StepRow({ s }: { s: StepData }) {
  const open = s.state === 'running' || s.state === 'failed';
  return (
    <li className="ds-step" data-state={s.state}>
      <div className="ds-step__head">
        <span className="ds-step__glyph" aria-hidden="true">
          {STEP_GLYPH[s.state]}
        </span>
        <span className="ds-step__n">{s.n}</span>
        <span className="ds-step__name">{s.name}</span>
        <span className="ds-step__secs">
          {s.state === 'pending'
            ? ''
            : s.state === 'skipped'
              ? 'skipped'
              : formatDuration(s.secs)}
        </span>
      </div>
      {open && s.log?.length ? (
        <pre className="ds-step__log" aria-label={`Last lines of ${s.name}`}>
          {s.log.map((l, i) => (
            <span
              key={i}
              className="ds-step__line"
              data-error={l.startsWith('Error') || undefined}
            >
              {l}
              {'\n'}
            </span>
          ))}
        </pre>
      ) : null}
    </li>
  );
}

const total = (steps: readonly StepData[]) => steps.reduce((a, s) => a + s.secs, 0);

export function StepList({
  steps,
  after = [],
}: {
  /** The steps of the job, in order. */
  steps: readonly StepData[];
  /** Steps that run after the job (post steps), always shown. */
  after?: readonly StepData[] | undefined;
}) {
  const focus = steps.findIndex((s) => s.state === 'running' || s.state === 'failed');
  const all = [...steps, ...after];
  const list = (rows: readonly StepData[]) => (
    <ol className="ds-steplist">
      {rows.map((s) => (
        <StepRow key={s.n} s={s} />
      ))}
    </ol>
  );
  if (focus < 0) {
    const done = steps.filter((s) => s.state === 'passed' || s.state === 'skipped');
    if (steps.length > 0 && done.length === steps.length)
      return (
        <details className="ds-details">
          <summary>
            All {steps.length} steps passed ({formatDuration(total(steps))})
          </summary>
          {list(all)}
        </details>
      );
    return list(all);
  }
  const before = steps.slice(0, focus);
  const next = steps.slice(focus + 1, focus + 4);
  const rest = steps.length - focus - 1 - next.length;
  return (
    <>
      {before.length ? (
        <details className="ds-details">
          <summary>
            {before.length} steps passed ({formatDuration(total(before))})
          </summary>
          {list(before)}
        </details>
      ) : null}
      {list([steps[focus] as StepData, ...next, ...after])}
      {rest > 0 ? (
        <p className="ds-step__more">
          {rest} more {rest === 1 ? 'step' : 'steps'} after these.
        </p>
      ) : null}
    </>
  );
}
