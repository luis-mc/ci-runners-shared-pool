// The needs of a repository, read again as the Needs pane reads them (the server rescans on its own). The one read the
// repository page's tabs share (LOOK429).
import { useEffect } from 'react';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { TIMING } from '../../../../timing';

export function useRepositoryNeeds(repositoryId: number) {
  const client = useClient();
  const v = useVersion('plans');
  const load = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/needs', {
          params: { path: { repositoryId }, query: {} },
          signal,
        }),
      ),
    [repositoryId, v],
  );
  const { reload } = load;
  useEffect(() => {
    const t = setInterval(reload, TIMING.needsReadMs);
    return () => clearInterval(t);
  }, [reload]);
  return load.result.state === 'loading' || load.result.data === undefined
    ? undefined
    : load.result.data;
}
