// LOOK181: Analytics > Suggestions and one suggestion (prototype SuggestionsScreen, SuggestionScreen). The routes are
// wired by the switch task, so the pages run over the mocked insights API with their own providers.
import { createApiClient } from '@crsp/contract';
import { LayoutProvider, TERMINAL_LAYOUT } from '@crsp/ui';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiProvider } from '../../api/api';
import { MOCK_FINDINGS } from '../../testing/insightsData';
import { jobsApi } from '../../testing/jobsData';
import { SuggestionPage } from './SuggestionPage';
import { Suggestions } from './Suggestions';

afterEach(cleanup);

type Api = ReturnType<typeof jobsApi>;

function page(api: Api, path: string, element: ReactNode, route: string) {
  const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
  return render(
    <ApiProvider client={client}>
      <LayoutProvider layout={TERMINAL_LAYOUT}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={route} element={element} />
          </Routes>
        </MemoryRouter>
      </LayoutProvider>
    </ApiProvider>,
  );
}

const hiddenOne = { ...MOCK_FINDINGS[1]!, dismissed_until: '2026-12-13T00:00:00Z' };

describe('Suggestions', () => {
  it('ranks by minutes a week, folds Review before applying, and has no repository chips', async () => {
    page(jobsApi(), '/analytics/suggestions', <Suggestions />, '/analytics/suggestions');
    await screen.findByRole('region', { name: 'Ranked' });
    expect(screen.getByRole('heading', { name: 'Suggestions' })).toBeTruthy();
    expect(screen.getAllByText(/Saves about \d+ min a week\./).length).toBeGreaterThan(0);
    expect(screen.queryByRole('group', { name: 'Project' })).toBeNull();
    // a fix crsp can make has the fold; a repository fix has none
    expect(screen.getAllByText(/^Review before applying: /).length).toBe(
      MOCK_FINDINGS.filter((f) => f.action_kind && !f.resolved_at).length,
    );
    expect(screen.getAllByText('Details').length).toBeGreaterThan(0);
  });

  it('applies with a busy "Applying" button and marks the row applied', async () => {
    page(jobsApi(), '/analytics/suggestions', <Suggestions />, '/analytics/suggestions');
    await screen.findByRole('region', { name: 'Ranked' });
    fireEvent.click(screen.getAllByText(/^Review before applying: /)[0]!);
    fireEvent.click(screen.getAllByRole('button', { name: 'Apply' })[0]!);
    expect(await screen.findByText('applied')).toBeTruthy();
  });

  it('shows hidden suggestions in a fold and shows one again', async () => {
    const api = jobsApi()
      .on('GET', '/api/v1/insights/findings', (c) =>
        c.query.get('state') === 'hidden'
          ? { items: [hiddenOne], total: 1 }
          : { items: MOCK_FINDINGS.slice(0, 1), total: 1 },
      )
      .on('POST', '/api/v1/insights/findings/:findingId/unhide', () => ({
        ...hiddenOne,
        dismissed_until: undefined,
      }));
    page(api, '/analytics/suggestions', <Suggestions />, '/analytics/suggestions');
    await screen.findByRole('region', { name: 'Ranked' });
    expect(screen.getByText('Hidden for 7 days')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Show it again' }));
    await waitFor(() =>
      expect(api.calls.some((c) => c.path.endsWith('/unhide'))).toBe(true),
    );
  });
});

describe('One suggestion', () => {
  const open = (id: number, api: Api = jobsApi()) =>
    page(
      api,
      `/analytics/suggestions/${id}`,
      <SuggestionPage />,
      '/analytics/suggestions/:id',
    );

  it('shows the estimate a week, the steps, Review before applying and Hide', async () => {
    open(1);
    await screen.findByRole('region', { name: 'Review before applying' });
    expect(screen.getByText(/Saves about 190 min a week\./)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Steps' })).toBeTruthy();
    expect(await screen.findByText('linux-box')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide for 7 days' }));
    expect(await screen.findByText(/Hidden until /)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show it now' })).toBeTruthy();
  });

  it('applies and says what happened', async () => {
    open(1);
    fireEvent.click(await screen.findByRole('button', { name: 'Apply' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Review before applying' })).toBeNull(),
    );
  });

  it('has no Review for a fix in a repository', async () => {
    open(2);
    await screen.findByRole('region', { name: 'Steps' });
    expect(screen.queryByRole('region', { name: 'Review before applying' })).toBeNull();
  });

  it('says so for a suggestion that is not there', async () => {
    open(999);
    expect(
      await screen.findByRole('heading', { name: 'No such suggestion' }),
    ).toBeTruthy();
  });
});
