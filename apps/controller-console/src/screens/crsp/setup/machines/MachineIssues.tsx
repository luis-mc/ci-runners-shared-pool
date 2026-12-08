// CRSP767, CRSP763 (prototype `pool11.MachinesScreen`, Issues tab; D410): the machine and runner problems the Doctor
// reports for the pool's machines, drawn by the ONE problem table of the Doctor (`ProblemTable`: the object as a link,
// the short what, the fix on the row, why and what crsp saw in the row's expand), so a fix here is the Doctor's fix. A
// machine the controller says needs a look that the Doctor has no finding for yet keeps its one line with the link to
// the machine (this is where the old "Machine and runner setup issues" pane of the list went).
import { ActionBar, Button, Message, Pane, ProblemRow } from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { isProblem } from '../../../doctor/areas';
import { ProblemLeftovers, useProblemActions } from '../../../doctor/ElementProblems';
import type { Finding } from '../../../doctor/fixClient';
import { ProblemTable } from '../../../doctor/ProblemTable';
import { machineProblem } from '../../../pool/machineProblems';
import { machinePath } from '../../common/links';
import { machineStatus } from '../../../pool/poolShared';

type Machine = Schemas['Machine'];

/** The Doctor's problems about a machine or a runner. */
export const isSetupIssue = (f: Finding): boolean =>
  isProblem(f) && (f.check.startsWith('machine.') || f.check.startsWith('runner.'));

export interface MachineIssueSet {
  findings: Finding[];
  /** Machines the controller flags that no finding names. */
  flagged: { m: Machine; reason: string }[];
  count: number;
}

/** What the Issues tab lists and counts: the Doctor's findings first, then the machines only the controller flags. */
export function machineIssues(
  findings: readonly Finding[] | undefined,
  machines: readonly Machine[],
): MachineIssueSet {
  const list = (findings ?? []).filter(isSetupIssue);
  const named = new Set(list.map((f) => f.subject.id));
  const flagged = machines
    .filter((m) => !named.has(m.id))
    .flatMap((m) => {
      const p = machineProblem(m);
      return p ? [{ m, reason: p.reason }] : [];
    });
  return { findings: list, flagged, count: list.length + flagged.length };
}

/** The Issues tab's title and empty line (prototype `pool11.tsx`). */
export const ISSUES_TITLE = 'Machine and runner setup issues';
const ISSUES_EMPTY = 'No machine or runner has a setup issue.';

export function MachineIssues({
  issues,
  admin,
  reload,
}: {
  issues: MachineIssueSet;
  admin: boolean;
  reload: () => void;
}) {
  const client = useClient();
  const why = useSession().whyNot('admin');
  const act = useProblemActions(issues.findings, reload);
  const check = useCommand(async (scope: Schemas['DoctorScope']) => {
    await unwrap(client.POST('/api/v1/doctor/runs', { body: { scope } }));
    reload();
  });
  // UX-4: the tab offers actions on its rows, so its one primary is Run checks again, as on the Doctor page.
  const checks = [...new Set(issues.findings.map((f) => f.check))];
  return (
    <>
      <Pane
        title={ISSUES_TITLE}
        count={issues.count}
        tone={issues.count > 0 ? 'problem' : undefined}
      >
        {issues.count === 0 ? <Message tone="note">{ISSUES_EMPTY}</Message> : null}
        {issues.findings.length > 0 ? (
          <ProblemTable findings={issues.findings} caption={ISSUES_TITLE} act={act} />
        ) : null}
        {issues.flagged.length > 0 ? (
          <ul className="ds-plain-list">
            {issues.flagged.map(({ m, reason }) => (
              <ProblemRow
                key={m.id}
                kind={machineStatus(m).kind === 'ok' ? 'failed' : machineStatus(m).kind}
                word={
                  machineStatus(m).kind === 'ok' ? 'needs a look' : machineStatus(m).word
                }
                title={m.name}
                detail={reason}
                link={{ to: machinePath(m.id), label: `Open ${m.name}` }}
              />
            ))}
          </ul>
        ) : null}
        {check.error ? (
          <Message tone="problem">{`Could not check again. ${check.error}`}</Message>
        ) : null}
      </Pane>
      <ProblemLeftovers act={act} findings={issues.findings} />
      {issues.findings.length > 0 ? (
        <ActionBar
          label="Issues"
          primary={
            <Button
              kind="primary"
              busy={check.busy}
              busyLabel="Checking"
              disabled={!admin || act.fixes.busy}
              reason={admin ? undefined : why}
              onPress={() => void check.run({ checks })}
            >
              Run checks again
            </Button>
          }
        />
      ) : null}
    </>
  );
}
