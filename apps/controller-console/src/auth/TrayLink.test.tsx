// tray R5.9: the question after a sign-in that the tray started. Nothing is linked until Link is pressed.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp, signedIn } from '../testing/mock';
import { safeNext } from './TrayLink';

afterEach(cleanup);

const ASK = { account: 'DESKTOP\\owner', login: 'octo' };

describe('Link this tray', () => {
  it('names the account and the user, and writes nothing before Link is pressed', async () => {
    const api = signedIn().on('GET', '/api/v1/auth/tray-link', ASK);
    renderApp(api, '/tray/link?ticket=t1&return_to=/machines');
    expect(await screen.findByRole('heading', { name: 'Link this tray' })).toBeTruthy();
    expect(await screen.findByText(/Link the tray of the account DESKTOP/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Link' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });

  it('links on Link and says so', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/auth/tray-link', ASK)
      .on('POST', '/api/v1/auth/tray-link', undefined);
    renderApp(api, '/tray/link?ticket=t1');
    fireEvent.click(await screen.findByRole('button', { name: 'Link' }));
    expect(
      await screen.findByText(/Linked\. The tray now opens the console as you/),
    ).toBeTruthy();
    const post = api.calls.find(
      (c) => c.method === 'POST' && c.path === '/api/v1/auth/tray-link',
    );
    expect(post?.body).toEqual({ ticket: 't1' });
  });

  it('drops the ticket on Cancel and links nothing', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/auth/tray-link', ASK)
      .on('POST', '/api/v1/auth/tray-link/cancel', undefined);
    renderApp(api, '/tray/link?ticket=t1');
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText(/Not linked\. Nothing was changed/)).toBeTruthy();
    expect(api.count('POST', '/api/v1/auth/tray-link')).toBe(0);
    expect(api.count('POST', '/api/v1/auth/tray-link/cancel')).toBe(1);
  });

  it('says so when the request is old or was used', async () => {
    const api = signedIn().on('GET', '/api/v1/auth/tray-link', () =>
      apiError(404, 'not_found', 'not found'),
    );
    renderApp(api, '/tray/link?ticket=old');
    await waitFor(() =>
      expect(screen.getByText(/Could not load the link request/)).toBeTruthy(),
    );
    expect(screen.queryByRole('button', { name: 'Link' })).toBeNull();
  });

  it('goes only to a path of this console', () => {
    expect(safeNext('/machines')).toBe('/machines');
    expect(safeNext('//other.example')).toBe('/');
    expect(safeNext('https://other.example')).toBe('/');
    expect(safeNext(null)).toBe('/');
  });
});
