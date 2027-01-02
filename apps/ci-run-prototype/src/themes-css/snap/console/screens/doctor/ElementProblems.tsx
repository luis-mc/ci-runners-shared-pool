// The problems of one element (CRSP745, the prototype's LOOK214 `ProblemsPane` on the machine, runner and repository
// pages and the Setup lists): the doctor's findings about it, drawn by the one `ProblemTable` under a "Needs you" pane,
// with the same fixes as on Doctor. Nothing is drawn while there is no problem, unless the page passes an empty line.
import { useCallback } from 'react';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useVersion } from '../../live/LiveProvider';
import { useFixes, type Finding } from './fixClient';
import { useLeftovers, LeftoverPane } from './Leftovers';
import { checkScope } from './ManualFold';
import { problemsOf } from './problems';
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
    f.subject.kind === 'repository' &&
    // LOOK418: a finding names its repository by full name (id) or by short name; the page of owner/name matches both.
    (f.subject.name === fullName ||
      f.subject.id === fullName ||
      fullName.endsWith(`/${f.subject.name}`));

export const ofKinds =
  (...kinds: string[]): FindingMatch =>
  (f) =>
    kinds.includes(f.subject.kind);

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
  const session = useSession();
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [v],
  );
  const fixes = useFixes(reload);
  // The run reports back through the live doctor event, which reads the findings again.
  const check = useCallback(
    (f: Finding) =>
      unwrap(client.POST('/api/v1/doctor/runs', { body: { scope: checkScope(f) } })),
    [client],
  );
  const all = result.state === 'ready' ? result.data.items : [];
  const findings = all.filter(match);
  const lo = useLeftovers(findings, reload);
  const act: ProblemActions = { fixes, check, leftovers: lo, changed: reload };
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
      {lo.phase !== 'idle' ? (
        <LeftoverPane
          lo={lo}
          findings={findings}
          admin={session.can('admin')}
          viewerReason={W.viewer}
        />
      ) : null}
    </>
  );
}
