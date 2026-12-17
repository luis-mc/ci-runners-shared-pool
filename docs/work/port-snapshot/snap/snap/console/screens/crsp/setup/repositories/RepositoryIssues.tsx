// LOOK366 (owner): Setup > Repositories > Issues tab, like Machines and Runners. The Doctor's problems about the
// repositories, drawn by the one `ElementProblems` part (the same fixes as on Doctor) under the "Repository issues" pane.
// `useRepositoryIssueCount` gives the number the tab label carries.
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { ElementProblems, ofKinds } from '../../../doctor/ElementProblems';
import { problemsOf } from '../../../doctor/problems';

/** How many repository problems the Doctor reports; 0 while the findings load or when they cannot be read. */
export function useRepositoryIssueCount(): number {
  const client = useClient();
  const dv = useVersion('doctor');
  const { result } = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [client, dv],
  );
  return result.state === 'ready'
    ? problemsOf(result.data.items.filter(ofKinds('repository'))).length
    : 0;
}

export function RepositoryIssues() {
  return (
    <ElementProblems
      match={ofKinds('repository')}
      title="Repository issues"
      emptyText="No repository has an issue."
    />
  );
}
