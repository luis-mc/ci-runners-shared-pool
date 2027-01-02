// CRSP767 (prototype `pool11.MachinesScreen`, Issues tab): the machine and runner problems the Doctor reports for the
// pool's machines, each with its fix. The rows are the Doctor's own (`FindingRow`: Fix it, the question before a fix that
// removes something, the "I'll do it myself" fold, Check again), so a fix here is the Doctor's fix. A machine the
// controller says needs a look that the Doctor has no finding for yet keeps its one line with the link to the machine
// (this is where the old "Machine and runner setup issues" pane of the list went).
import { ActionBar, Button, Message, Pane, ProblemRow } from '@snap/ui';
import { useCallback, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { useSession } from '../../../../auth/session';
import { isProblem } from '../../../doctor/areas';
import { FindingRow, resultText } from '../../../doctor/FixIt';
import { useFixes, type Finding } from '../../../doctor/fixClient';
import { checkScope } from '../../../doctor/ManualFold';
import { leadFindings } from '../../../doctor/problems';
import { machineProblem } from '../../../pool/machineProblems';
import { machineStatus } from '../../../pool/poolShared';
import { machinePath } from '../../common/links';
import { machineTabPath } from '../../common/paths';
import { COMPONENT_WORDS } from '../../../runnermodel/words';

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
  /** LOOK388: the machines that need a look (the Machines header counts these), whatever names them. */
  machineIds: string[];
}

/** What the Issues tab lists and counts: the Doctor's findings first, then the machines only the controller flags. */
export function machineIssues(
  findings: readonly Finding[] | undefined,
  machines: readonly Machine[],
): MachineIssueSet {
  // LOOK410 (D750): the checks of one issue are one row and one count (the one grouping rule).
  const list = leadFindings((findings ?? []).filter(isSetupIssue));
  const named = new Set(list.map((f) => f.subject.id));
  const flagged = machines
    .filter((m) => !named.has(m.id))
    .flatMap((m) => {
      const p = machineProblem(m);
      return p ? [{ m, reason: p.reason }] : [];
    });
  const ids = new Set([
    ...list.filter((f) => f.subject.kind === 'machine').map((f) => f.subject.id),
    ...machines.filter((m) => machineProblem(m) !== undefined).map((m) => m.id),
  ]);
  return {
    findings: list,
    flagged,
    count: list.length + flagged.length,
    machineIds: [...ids],
  };
}

/**
 * LOOK388 (owner D688): the issues of ONE machine, the same set as the Machines page's Issues tab narrowed to it: the findings
 * about the machine or its runners, and the controller's own flag when no finding names it.
 */
export function issuesOfMachine(
  all: MachineIssueSet,
  m: Machine,
  runnerNames: readonly string[],
): MachineIssueSet {
  const findings = all.findings.filter(
    (f) =>
      (f.subject.kind === 'machine' && f.subject.id === m.id) ||
      (f.subject.kind === 'runner' && runnerNames.includes(f.subject.name)),
  );
  const flagged = all.flagged.filter((x) => x.m.id === m.id);
  const count = findings.length + flagged.length;
  return { findings, flagged, count, machineIds: count > 0 ? [m.id] : [] };
}

/** The issues of one machine, read the way the Machines page reads them (the Doctor's findings and the machine's own flag). */
export function useMachineIssues(m: Machine, runnerNames: readonly string[]) {
  const client = useClient();
  const dv = useVersion('doctor');
  const findings = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [client, dv],
  );
  const issues = issuesOfMachine(
    machineIssues(
      findings.result.state === 'ready' ? findings.result.data.items : undefined,
      [m],
    ),
    m,
    runnerNames,
  );
  return { issues, reload: findings.reload };
}

export function MachineIssues({
  issues,
  admin,
  reload,
  emptyText = 'No machine or runner has a setup issue.',
  missing = [],
  machineId,
}: {
  /** LOOK463 (D825): the components the machine lacks; each is a row that opens the Components tab. */
  missing?: { id: string; name: string; why: string }[];
  machineId?: string;
  issues: MachineIssueSet;
  admin: boolean;
  reload: () => void;
  /** The words when there is no issue; the machine page names the machine. */
  emptyText?: string;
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
      <Pane title="Machine and runner setup issues" count={issues.count + missing.length}>
        {issues.count + missing.length === 0 ? (
          <Message tone="done">{emptyText}</Message>
        ) : (
          <ul className="ds-plain-list">
            {missing.map((c) => (
              <ProblemRow
                key={`component:${c.id}`}
                kind="failed"
                word="missing"
                title={COMPONENT_WORDS.issueTitle(c.name)}
                detail={c.why}
                link={{
                  to: machineTabPath(machineId ?? '', 'components'),
                  label: COMPONENT_WORDS.openComponents,
                }}
              />
            ))}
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
