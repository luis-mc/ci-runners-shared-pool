// LOOK509: the GitHub runner registrations beside the pool slots. The contract of the real controller does not list them yet, so the
// console reaches `/api/v1/runner-registrations` through an untyped view of the client (like the size change of a runner).
import { ApiError, unwrap, useClient } from './api';
import { useLoad, type Loaded } from './hooks';
import { useVersion } from '../live/LiveProvider';

export type RegState = 'online' | 'busy' | 'offline' | 'paused';

export interface Registration {
  id: string;
  name: string;
  repository?: string;
  machine_id: string;
  machine_name: string;
  os: 'windows' | 'macos' | 'linux';
  state: RegState;
  labels: string[];
  last_job: string;
  slot_id?: string;
  made_by_crsp: boolean;
  why?: string;
  fix?: 'remove_registration';
}

type Answer<T> = { data?: T; error?: unknown; response: Response };
interface Loose {
  GET(path: string, init?: unknown): Promise<Answer<{ items: Registration[] }>>;
  POST(path: string, init?: unknown): Promise<Answer<unknown>>;
}

export function useRegistrations(): {
  result: Loaded<{ items: Registration[] }>;
  reload: () => void;
} {
  const client = useClient() as unknown as Loose;
  const v = useVersion('runners');
  return useLoad(
    (signal) => unwrap(client.GET('/api/v1/runner-registrations', { signal })),
    [],
    [v],
  );
}

/** Remove one registration on GitHub. A registration that is already gone is what was asked for. */
export async function removeRegistration(client: unknown, id: string): Promise<void> {
  const c = client as Loose;
  try {
    await unwrap(
      c.POST(
        '/api/v1/runner-registrations/{id}/remove'.replace(
          '{id}',
          encodeURIComponent(id),
        ),
      ),
    );
  } catch (e) {
    if (e instanceof ApiError && e.code === 'not_found') return;
    throw e;
  }
}
