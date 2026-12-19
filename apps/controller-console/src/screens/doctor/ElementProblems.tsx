// The problems of one element (CRSP745, the prototype's LOOK214 `ProblemsPane` on the machine, runner and repository
// pages and the Setup lists): the doctor's findings about it, drawn by the one `ProblemTable` under a "Needs you" pane,
// with the same fixes as on Doctor. Nothing is drawn while there is no problem, unless the page passes an empty line.
import { useCallback } from 'react';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useVersion } from '../../live/LiveProvider';
import { useFixes, type Finding } from './fixClient';
import { blocksRepository, problemsOf } from './problems';
import { useLeftovers, LeftoverPane } from './Leftovers';
import { checkScope } from './ManualFold';
import { ProblemsPane, type ProblemActions } from './ProblemTable';
import { useSession } from '../../auth/session';
import { DOCTOR_WORDS as W } from './doctorWords';

/** Which findings belong to an element. */
export type FindingMatch = (f: Finding) => boolean;

export const onMachine =
  (machineId: string, runnerNames: readonly string[] = []): FindingMatch =>
  (f) =>
    (f.subject.kind === 'machine' && f.subject.id === machineId) ||
    (f.subject.kind === 'runner' && runnerNames.includes(f.subject.name));

export const onRunner =
  (name: string): FindingMatch =>
  (f) =>
    f.subject.kind === 'runner' && (f.subject.id === name || f.subject.name === name);

export const onRepository =
  (fullName: string): FindingMatch =>
  (f) =>
    (f.subject.kind === 'repository' &&
      // LOOK418: a finding names its repository by full name (id) or by short name; the page of owner/name matches both.
      (f.subject.name === fullName ||
        f.subject.id === fullName ||
        fullName.endsWith(`/${f.subject.name}`))) ||
    // CRSP763: a machine or runner problem that blocks this repository's jobs (CRSP760 `affects`).
    blocksRepository(f, fullName);

export const ofKinds =
  (...kinds: string[]): FindingMatch =>
  (f) =>
    kinds.includes(f.subject.kind);

/** CRSP763: the actions the one problem table acts through, for a page that already has the findings (the Issues tabs
 * of Machines and Runners): the fix engine, the scoped check, the leftovers removal and a reload. */
export function useProblemActions(
  findings: readonly Finding[],
  reload: () => void,
): ProblemActions {
  const client = useClient();
  const fixes = useFixes(reload);
  // The run reports back through the live doctor event, which reads the findings again.
  const check = useCallback(
    (f: Finding) =>
      unwrap(client.POST('/api/v1/doctor/runs', { body: { scope: checkScope(f) } })),
    [client],
  );
  const lo = useLeftovers(findings, reload);
  return { fixes, check, leftovers: lo, changed: reload };
}

/** The leftovers pane of a page that draws the one problem table, while a removal is asked for or runs. */
export function ProblemLeftovers({
  act,
  findings,
}: {
  act: ProblemActions;
  findings: readonly Finding[];
}) {
  const session = useSession();
  const lo = act.leftovers;
  if (!lo || lo.phase === 'idle') return null;
  return (
    <LeftoverPane
      lo={lo}
      findings={findings}
      admin={session.can('admin')}
      viewerReason={W.viewer}
    />
  );
}

/** LOOK455: how many problems the Doctor reports for an element, the number its Issues tab label carries (0 while they load). */
export function useProblemCount(match: FindingMatch): number {
  const client = useClient();
  const v = useVersion('doctor');
  const { result } = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [client, v],
  );
  return result.state === 'ready'
    ? problemsOf(result.data.items.filter(match)).length
    : 0;
}

export function ElementProblems({
  match,
  repo,
  title,
  emptyText,
}: {
  match: FindingMatch;
  repo?: string | undefined;
  title?: string | undefined;
  emptyText?: string | undefined;
}) {
  const client = useClient();
  const v = useVersion('doctor');
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [v],
  );
  const all = result.state === 'ready' ? result.data.items : [];
  const findings = all.filter(match);
  const act = useProblemActions(findings, reload);
  if (result.state !== 'ready') return null;
  return (
    <>
      <ProblemsPane
        findings={findings}
        act={act}
        repo={repo}
        title={title}
        emptyText={emptyText}
      />
      <ProblemLeftovers act={act} findings={findings} />
    </>
  );
}
