// LOOK347 test harness: draws one Pool page in the providers the console gives it, without the route table (LOOK350
// mounts the routes). A test passes the mocked API and the address, and reads the address back with `where()`.
import { ClockProvider } from '@crsp/ui';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { createApiClient } from '@crsp/contract';
import { ApiProvider } from '../../../../api/api';
import { FakeEventSource, type MockApi } from '../../../../testing/mock';
import { LiveProvider } from '../../../../live/LiveProvider';

let last = '';
function Where() {
  const l = useLocation();
  last = `${l.pathname}${l.search}`;
  return null;
}

/** The address the router shows now (path and query). */
export const where = (): string => last;

export function renderPage(api: MockApi, page: ReactNode, address: string) {
  FakeEventSource.reset();
  const client = createApiClient(
    'http://controller.example.com',
    api.fetch as typeof fetch,
  );
  return render(
    <MemoryRouter initialEntries={[address]}>
      <ApiProvider client={client}>
        <ClockProvider>
          <LiveProvider
            factory={(url) => new FakeEventSource(url)}
            onDrop={() => undefined}
          >
            <Where />
            {page}
          </LiveProvider>
        </ClockProvider>
      </ApiProvider>
    </MemoryRouter>,
  );
}
