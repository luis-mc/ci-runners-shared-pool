// LOOK232: one 401 from a data call does not sign the user out while /api/v1/me still answers 200.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp, signedIn } from '../testing/mock';

afterEach(cleanup);

describe('A 401 from a data call (LOOK232)', () => {
  it('asks /me once and keeps the page when the session is still good', async () => {
    const a = signedIn().on('GET', '/api/v1/settings', () =>
      apiError(401, 'unauthenticated', 'sign in first'),
    );
    renderApp(a, '/settings');
    await waitFor(() => expect(a.count('GET', '/api/v1/settings')).toBeGreaterThan(0));
    await waitFor(() => expect(a.count('GET', '/api/v1/me')).toBeGreaterThan(1));
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
  });

  it('signs out when /me answers 401 too', async () => {
    let over = false;
    const a = signedIn()
      .on('GET', '/api/v1/settings', () =>
        over ? apiError(401, 'unauthenticated', 'sign in first') : {},
      )
      .on('GET', '/api/v1/me', () =>
        over
          ? apiError(401, 'unauthenticated', 'sign in first')
          : {
              user: {
                id: 1,
                login: 'octo',
                role: 'owner',
                added_at: '2026-11-01T10:00:00Z',
              },
              csrf: 'tok',
              github_signin: { state: 'active' },
            },
      );
    renderApp(a, '/settings?tab=data'); // LOOK401 (D727): the Audit log row is on the Data tab
    await screen.findByRole('button', { name: /Audit log/ });
    over = true;
    fireEvent.click(screen.getByRole('button', { name: /Audit log/ }));
    // LOOK238: Audit log is a tab of Settings, so the frame draws no breadcrumb; the Settings link of the menu is the next request.
    fireEvent.click(screen.getAllByRole('link', { name: 'Settings' })[0]!);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  });
});
