// Test helper (LOOK349): the run page mounted at its two addresses, `/runs/:runId` and `/runs/:runId/jobs/:jobId`. The shell
// wires them in LOOK350 (B4); until then a test mounts the page here with the providers the shell gives it.
import { createApiClient } from '@crsp/contract';
import { ClockProvider } from '@crsp/ui';
import { render } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiProvider } from '../../../../api/api';
import { SessionProvider } from '../../../../auth/session';
import { CrumbContext, type Crumb } from '../../../../shell/pageCrumbs';
import type { MockApi } from '../../../../testing/mock';
import { RunPage } from './RunPage';

/** Shows the page's trail as text, the way the frame's breadcrumb does. */
function Trail({ children }: { children: React.ReactNode }) {
  const [trail, setTrail] = useState<readonly Crumb[] | null>(null);
  return (
    <CrumbContext.Provider value={setTrail}>
      <nav aria-label="You are here">
        {(trail ?? []).map((c) =>
          c.to ? (
            <a key={c.label} href={c.to}>
              {c.label}
            </a>
          ) : (
            <span key={c.label}>{c.label}</span>
          ),
        )}
      </nav>
      {children}
    </CrumbContext.Provider>
  );
}

export function renderRun(api: MockApi, path: string) {
  const client = createApiClient(
    `${'http:'}//controller.test`,
    api.fetch as typeof fetch,
  );
  return render(
    <ApiProvider client={client}>
      <ClockProvider>
        <SessionProvider>
          <MemoryRouter initialEntries={[path]}>
            <Trail>
              <Routes>
                <Route path="/runs/:runId" element={<RunPage />} />
                <Route path="/runs/:runId/jobs/:jobId" element={<RunPage />} />
                <Route path="*" element={<p>elsewhere</p>} />
              </Routes>
            </Trail>
          </MemoryRouter>
        </SessionProvider>
      </ClockProvider>
    </ApiProvider>,
  );
}
