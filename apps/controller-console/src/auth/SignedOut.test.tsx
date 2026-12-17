// D163: a sign-in that ended by time sends the page to the sign-in page with one plain sentence; polling never
// carries the activity header, input does; a dropped live stream asks the controller again.
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, FakeEventSource, renderApp, signedIn } from '../testing/mock';
import { signedOutText } from './SignIn';

afterEach(cleanup);

const ended = (kind: 'idle' | 'max_age', id = '') =>
  apiError(401, 'unauthenticated', 'sign in again', [{ kind, id, text: '' }]);

describe('Signed out by time (D163)', () => {
  it('words the reason in one sentence', () => {
    expect(signedOutText({ kind: 'idle', minutes: 720 })).toBe(
      'You were signed out after 12 hours without use.',
    );
    expect(signedOutText({ kind: 'idle', minutes: 60 })).toBe(
      'You were signed out after 1 hour without use.',
    );
    expect(signedOutText({ kind: 'idle', minutes: 15 })).toBe(
      'You were signed out after 15 minutes without use.',
    );
    expect(signedOutText({ kind: 'max_age' })).toBe(
      'Your sign-in reached its maximum age.',
    );
    expect(signedOutText(undefined)).toBeUndefined();
  });

  it('opening the console with an ended sign-in shows the sign-in page and the sentence', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/me', () => ended('idle', '15')),
      '/',
    );
    expect(
      await screen.findByText('You were signed out after 15 minutes without use.'),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy();
  });

  it('a signed-in page goes to sign-in on the next request that finds the sign-in ended', async () => {
    let over = false;
    const a = signedIn()
      .on('GET', '/api/v1/settings', () => (over ? ended('max_age') : {}))
      .on('GET', '/api/v1/me', () =>
        over
          ? ended('max_age')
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
    await screen.findByRole('button', { name: /Audit log/ }); // the list of settings is drawn (settings6.tsx)
    over = true;
    fireEvent.click(screen.getByRole('button', { name: /Audit log/ })); // the Audit log row opens its page
    // LOOK238: Audit log is a tab of Settings, so the frame draws no breadcrumb; the Settings link of the menu is the next request.
    fireEvent.click(screen.getAllByRole('link', { name: 'Settings' })[0]!);
    expect(await screen.findByText('Your sign-in reached its maximum age.')).toBeTruthy();
  });

  it('a dropped live stream asks again and lands on sign-in when the sign-in ended', async () => {
    let over = false;
    const a = signedIn().on('GET', '/api/v1/me', () =>
      over
        ? ended('idle', '720')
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
    renderApp(a, '/settings');
    await screen.findByRole('heading', { name: 'Settings' });
    over = true;
    act(() => FakeEventSource.latest().fail());
    expect(
      await screen.findByText('You were signed out after 12 hours without use.'),
    ).toBeTruthy();
  });

  it('only a request after input carries the activity header; polling does not', async () => {
    const a = signedIn().on('GET', '/api/v1/settings', {});
    renderApp(a, '/settings?tab=data'); // LOOK401 (D727): the Audit log row is on the Data tab
    await screen.findByRole('button', { name: /Audit log/ }); // the list of settings is drawn (settings6.tsx)
    const first = a.calls[0];
    expect(first?.headers.get('X-CRSP-Activity')).toBe('1'); // opening the page is use
    const after = a.calls.length;
    await waitFor(() => expect(a.calls.length).toBeGreaterThanOrEqual(after));
    for (const c of a.calls.slice(1)) expect(c.headers.get('X-CRSP-Activity')).toBeNull();
    fireEvent.pointerDown(document.body);
    fireEvent.click(screen.getByRole('button', { name: /Audit log/ })); // a row of the list opens its page
    await waitFor(() =>
      expect(
        a.calls.slice(after).some((c) => c.headers.get('X-CRSP-Activity') === '1'),
      ).toBe(true),
    );
  });
});
