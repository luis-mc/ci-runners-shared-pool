// The Checks pane of the Doctor (LOOK171): the problems as one line each, then one fold per area that lists the checks
// that pass, and "Run checks again" as a secondary button (busy: Checking). Areas follow the server's check ids (Q-D7).
import { Button, FoldedChecks, Pane, Status } from '@snap/ui';
import { areaOf, areaOrder, severityStatus, isProblem } from './areas';
import type { Finding } from './fixClient';

export function DoctorChecks({
  items,
  hasRun,
  busy,
  disabled,
  reason,
  onRun,
  withRun,
}: {
  items: readonly Finding[];
  hasRun: boolean;
  busy: boolean;
  disabled: boolean;
  reason: string | undefined;
  onRun: () => void;
  /** The pane carries Run checks again only while the action bar's primary is a fix, so the screen has one such button. */
  withRun: boolean;
}) {
  const problems = items.filter(isProblem);
  const areas = [...new Set(items.map((f) => areaOf(f.check)))].sort(areaOrder);
  return (
    <Pane
      title="Checks"
      count={items.length}
      actions={
        withRun ? (
          <Button
            busy={busy}
            busyLabel="Checking"
            disabled={disabled}
            reason={reason}
            onPress={onRun}
          >
            {hasRun ? 'Run checks again' : 'Run checks'}
          </Button>
        ) : undefined
      }
    >
      {problems.length === 0 ? (
        <p className="ds-fold-line">No check has a problem.</p>
      ) : (
        <ul className="ds-plain-list">
          {problems.map((f) => {
            const s = severityStatus(f.severity);
            return (
              <li key={`${f.check}:${f.subject.id}`}>
                <Status kind={s.kind} word="problem" /> {f.title}
              </li>
            );
          })}
        </ul>
      )}
      {areas.map((area) => {
        const all = items.filter((f) => areaOf(f.check) === area);
        const passing = all.filter((f) => f.severity === 'ok');
        const bad = all.filter(isProblem).length;
        return (
          <FoldedChecks
            key={area}
            summary={`${area}: ${passing.length} pass${bad > 0 ? `, ${bad} with a problem above` : ''}`}
          >
            {passing.length === 0 ? (
              <p className="ds-fold-line">No check passes yet.</p>
            ) : (
              <ul className="ds-plain-list">
                {passing.map((f) => (
                  <li key={`${f.check}:${f.subject.id}`}>
                    <Status kind="ok" word="ok" /> {f.title}
                  </li>
                ))}
              </ul>
            )}
          </FoldedChecks>
        );
      })}
    </Pane>
  );
}
