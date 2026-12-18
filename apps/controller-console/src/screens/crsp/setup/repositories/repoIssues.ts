// LOOK418 (F9): the issues of a repository, read from the Doctor's findings, the same list that Setup > Repositories > Issues and Doctor draw.
// The repository's sentence (Overview, Setup steps, Turn on > Done) counts these, so no page says "Nothing is left to do" beside an open issue.
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { onRepository } from '../../../doctor/ElementProblems';
import { problemsOf, type Problem } from '../../../doctor/problems';

/** The issues of every repository, and a function that gives the ones of one. `loaded` is false while the findings are read. */
export function useRepoIssues(): {
  issuesOf: (fullName: string) => Problem[];
  loaded: boolean;
} {
  const client = useClient();
  const dv = useVersion('doctor');
  const { result } = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [client, dv],
  );
  const items = result.state === 'ready' ? result.data.items : [];
  return {
    loaded: result.state === 'ready',
    issuesOf: (fullName) => problemsOf(items.filter(onRepository(fullName))),
  };
}
