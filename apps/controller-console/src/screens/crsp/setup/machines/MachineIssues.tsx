// CRSP767, CRSP763 (prototype `pool11.MachinesScreen`, Issues tab; D410): the machine and runner problems the Doctor
// reports for the pool's machines, drawn by the ONE problem table of the Doctor (`ProblemTable`: the object as a link,
// the short what, the fix on the row, why and what crsp saw in the row's expand), so a fix here is the Doctor's fix. A
// machine the controller says needs a look that the Doctor has no finding for yet keeps its one line with the link to
// the machine (this is where the old "Machine and runner setup issues" pane of the list went).
import { ActionBar, Button, Message, Pane, ProblemRow } from '@crsp/ui';
import { useLocation } from 'react-router-dom';
import { pathOf } from '../../../doctor/rowAction';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { useSession } from '../../../../auth/session';
import { isSetupIssue } from '../../../doctor/areas';
import { ProblemLeftovers, useProblemActions } from '../../../doctor/ElementProblems';
import type { Finding } from '../../../doctor/fixClient';
import { ProblemTable } from '../../../doctor/ProblemTable';
import { machineProblem } from '../../../pool/machineProblems';
import { COMPONENT_WORDS } from '../../../runnermodel/words';
import { machinePath, runnerPath } from '../../common/links';
import { machineTabPath } from '../../common/paths';
import { machineStatus } from '../../../pool/poolShared';
import { hasIssue, issueWord } from '../../../runners/Runners';
import { settledFindings } from '../../../runners/waiting';
import { componentsOf, wantedOf } from './MachineComponents';

type Machine = Schemas['Machine'];
type Runner = Schemas['Runner'];

/** The Doctor's problems about a machine or a runner. */
export { isSetupIssue };

export interface MachineIssueSet {
  findings: Finding[];
  /** Machines the controller flags that no finding names. */
  flagged: { m: Machine; reason: string }[];
  /** LOOK498: runners the controller flags that no finding names (a failed, stopped or offline runner, one that is not clean). */
  flaggedRunners: { r: Runner; reason: string }[];
  /** LOOK496 (D825): the components a machine lacks; each is an issue, so the Machines list, the machine page and the tab agree. */
  missing: { machineId: string; id: string; name: string; why: string }[];
  count: number;
}

const named = (f: Finding, r: Pick<Runner, 'id' | 'name'>): boolean =>
  f.subject.kind === 'runner' && (f.subject.id === r.id || f.subject.name === r.name);

/**
 * What the Issues tab lists and counts, ONE rule for the Machines list, a machine's own tab and the Runners page (LOOK498): the Doctor's
 * findings about a machine or a runner (a runner still waiting for GitHub is not one yet), then the machines and runners only the
 * controller flags, then the components a machine lacks. A page counts the part that is about its own machines or runners.
 */
export function machineIssues(
  findings: readonly Finding[] | undefined,
  machines: readonly Machine[],
  runners: readonly Runner[] = [],
): MachineIssueSet {
  const list = settledFindings((findings ?? []).filter(isSetupIssue), runners);
  const ids = new Set(list.map((f) => f.subject.id));
  const flagged = machines
    .filter((m) => !ids.has(m.id))
    .flatMap((m) => {
      const p = machineProblem(m);
      return p ? [{ m, reason: p.reason }] : [];
    });
  const here = new Set(machines.map((m) => m.id));
  const flaggedRunners = runners
    .filter(
      (r) => here.has(r.machine_id) && hasIssue(r) && !list.some((f) => named(f, r)),
    )
    .map((r) => ({ r, reason: r.reason ?? issueWord(r).word }));
  const missing = machines.flatMap((m) =>
    wantedOf(componentsOf(m)).map((c) => ({
      machineId: m.id,
      id: c.id,
      name: c.name,
      why: c.why ?? '',
    })),
  );
  return {
    findings: list,
    flagged,
    flaggedRunners,
    missing,
    count: list.length + flagged.length + flaggedRunners.length + missing.length,
  };
}

/**
 * LOOK430 (D694): the issues of ONE machine, the same set as the Machines page's Issues tab narrowed to it: the findings about the
 * machine or its runners (matched by the id or the name of the runner), and the controller's own flags.
 */
export function issuesOfMachine(
  all: MachineIssueSet,
  m: Machine,
  runners: readonly Runner[],
): MachineIssueSet {
  const findings = all.findings.filter(
    (f) =>
      (f.subject.kind === 'machine' && f.subject.id === m.id) ||
      runners.some((r) => named(f, r)),
  );
  const flagged = all.flagged.filter((x) => x.m.id === m.id);
  const flaggedRunners = all.flaggedRunners.filter((x) => x.r.machine_id === m.id);
  const missing = all.missing.filter((x) => x.machineId === m.id);
  return {
    findings,
    flagged,
    flaggedRunners,
    missing,
    count: findings.length + flagged.length + flaggedRunners.length + missing.length,
  };
}

/** The issues of one machine, read the way the Machines page reads them. */
export function useMachineIssues(m: Machine, runners: readonly Runner[]) {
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
      runners,
    ),
    m,
    runners,
  );
  return { issues, reload: findings.reload };
}

/** The Issues tab's title and empty line (prototype `pool11.tsx`). */
export const ISSUES_TITLE = 'Machine and runner setup issues';
const ISSUES_EMPTY = 'No machine or runner has a setup issue.';

export function MachineIssues({
  issues,
  admin,
  reload,
  emptyText = ISSUES_EMPTY,
}: {
  issues: MachineIssueSet;
  admin: boolean;
  reload: () => void;
  /** The words when there is no issue; the machine page names the machine. */
  emptyText?: string;
}) {
  const client = useClient();
  const { pathname } = useLocation();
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
        {issues.count === 0 ? <Message tone="note">{emptyText}</Message> : null}
        {issues.missing.length > 0 ? (
          <ul className="ds-plain-list">
            {issues.missing.map((c) => (
              <ProblemRow
                key={`component:${c.machineId}:${c.id}`}
                kind="failed"
                word="missing"
                title={COMPONENT_WORDS.issueTitle(c.name)}
                detail={c.why}
                link={{
                  to: machineTabPath(c.machineId, 'components'),
                  label: COMPONENT_WORDS.openComponents,
                }}
              />
            ))}
          </ul>
        ) : null}
        {issues.findings.length > 0 ? (
          <ProblemTable findings={issues.findings} caption={ISSUES_TITLE} act={act} />
        ) : null}
        {issues.flaggedRunners.length > 0 ? (
          <ul className="ds-plain-list">
            {issues.flaggedRunners.map(({ r, reason }) => (
              <ProblemRow
                key={`runner:${r.id}`}
                kind={issueWord(r).kind === 'ok' ? 'failed' : issueWord(r).kind}
                word={issueWord(r).word}
                title={r.name}
                detail={reason}
                link={{ to: runnerPath(r.id), label: `Open ${r.name}` }}
              />
            ))}
          </ul>
        ) : null}
        {issues.flagged.length > 0 ? (
          <ul className="ds-plain-list">
            {issues.flagged.map(({ m, reason }) => {
              // LOOK483 (UX-126): the row opens the machine's own page; on that page it checks again instead of pointing at itself.
              const here = pathOf(machinePath(m.id)) === pathOf(pathname);
              return (
                <ProblemRow
                  key={m.id}
                  kind={machineStatus(m).kind === 'ok' ? 'failed' : machineStatus(m).kind}
                  word={
                    machineStatus(m).kind === 'ok'
                      ? 'needs a look'
                      : machineStatus(m).word
                  }
                  title={m.name}
                  detail={reason}
                  {...(here
                    ? {
                        action: {
                          label: 'Try again',
                          disabled: !admin || check.busy,
                          onPress: () =>
                            void check.run({
                              machines: [m.id],
                              checks: ['machine.online'],
                            }),
                        },
                      }
                    : { link: { to: machinePath(m.id), label: `Open ${m.name}` } })}
                />
              );
            })}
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
