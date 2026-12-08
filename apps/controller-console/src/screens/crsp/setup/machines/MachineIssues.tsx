// CRSP767 (prototype `pool11.MachinesScreen`, Issues tab): the machine and runner problems the Doctor reports for the
// pool's machines, each with its fix. The rows are the Doctor's own (`FindingRow`: Fix it, the question before a fix that
// removes something, the "I'll do it myself" fold, Check again), so a fix here is the Doctor's fix. A machine the
// controller says needs a look that the Doctor has no finding for yet keeps its one line with the link to the machine
// (this is where the old "Machine and runner setup issues" pane of the list went).
import { ActionBar, Button, Message, Pane, ProblemRow } from '@crsp/ui';
import { useCallback, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { isProblem } from '../../../doctor/areas';
import { FindingRow, resultText } from '../../../doctor/FixIt';
import { useFixes, type Finding } from '../../../doctor/fixClient';
import { checkScope } from '../../../doctor/ManualFold';
import { machineProblem } from '../../../pool/machineProblems';
import { machineStatus } from '../../../pool/poolShared';
import { machinePath } from '../../common/links';

type Machine = Schemas['Machine'];
type LeftoverResult = Schemas['RemoveRunnerLeftoversResult']['results'][number];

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
  const fixes = useFixes(reload);
  const [removals, setRemovals] = useState<
    Record<string, { name: string; results: LeftoverResult[] }>
  >({});
  const check = useCommand(async (scope: Schemas['DoctorScope']) => {
    await unwrap(client.POST('/api/v1/doctor/runs', { body: { scope } }));
    reload();
  });
  const onCheck = useCallback((f: Finding) => check.run(checkScope(f)), [check]);
  const onRemoved = useCallback(
    (c: string, machineId?: string) =>
      void check.run(
        machineId
          ? { machines: [machineId], checks: ['machine.runner_leftovers'] }
          : { checks: [c] },
      ),
    [check],
  );
  const onResults = useCallback(
    (m: string, name: string, results: LeftoverResult[]) =>
      setRemovals((prev) => ({ ...prev, [m]: { name, results } })),
    [],
  );
  // UX-4: the tab offers actions on its rows, so its one primary is Run checks again, as on the Doctor page.
  const checks = [...new Set(issues.findings.map((f) => f.check))];
  return (
    <>
      <Pane title="Machine and runner setup issues" count={issues.count}>
        {issues.count === 0 ? (
          <Message tone="done">No machine or runner has a setup issue.</Message>
        ) : (
          <ul className="ds-plain-list">
            {issues.findings.map((f) => (
              <FindingRow
                key={`${f.check}:${f.subject.id}`}
                f={f}
                fix={fixes.states[f.finding_id ?? `${f.check}:${f.subject.id}`]}
                locked={fixes.busy || !admin}
                removals={removals[f.subject.id]?.results ?? []}
                onFix={fixes.start}
                onCheck={onCheck}
                onResults={onResults}
                onRemoved={onRemoved}
              />
            ))}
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
        )}
        {Object.entries(removals).map(([m, { name, results }]) => (
          <Message key={m} tone="done">
            {`Runner leftovers on ${name}: ${results.map(resultText).join(', ')}.`}
          </Message>
        ))}
        {check.error ? (
          <Message tone="problem">{`Could not check again. ${check.error}`}</Message>
        ) : null}
      </Pane>
      {issues.findings.length > 0 ? (
        <ActionBar
          label="Issues"
          primary={
            <Button
              kind="primary"
              busy={check.busy}
              busyLabel="Checking"
              disabled={!admin || fixes.busy}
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
