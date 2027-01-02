// LOOK509 (CRSP837): the GitHub registrations beside the pool slots. One list for the Runners screen; the one
// fix a registration offers is Remove registration, for a registration whose pool slot is gone.
import type { ApiClient } from '@snap/contract';
import { ApiError, unwrap, useClient, type Schemas } from './api';
import { useLoad, type Loaded } from './hooks';
import { useVersion } from '../live/LiveProvider';

export type Registration = Schemas['RunnerRegistration'];
export type RegState = Schemas['RunnerRegistrationState'];

export function useRegistrations(): {
  result: Loaded<Schemas['RunnerRegistrationList']>;
  reload: () => void;
} {
  const client = useClient();
  const v = useVersion('runners');
  return useLoad(
    (signal) => unwrap(client.GET('/api/v1/runner-registrations', { signal })),
    [],
    [v],
  );
}

/**
 * Remove one registration on GitHub (after the person said yes). A registration that is already gone is what
 * was asked for, so `not_found` is done.
 */
export async function removeRegistration(client: ApiClient, id: string): Promise<void> {
  try {
    await unwrap(
      client.POST('/api/v1/runner-registrations/{registrationId}/remove', {
        params: { path: { registrationId: id }, query: { confirm: true } },
      }),
    );
  } catch (e) {
    if (e instanceof ApiError && e.code === 'not_found') return;
    throw e;
  }
}
