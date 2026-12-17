// CRSP704: the wanted page survives the sign-in trip even when the address is typed again (the router state is lost).
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiError, renderApp, signedIn } from '../testing/mock';
import { forgetReturnPath, rememberReturnPath, rememberedReturnPath } from './session';

beforeEach(() => window.sessionStorage.clear());
afterEach(cleanup);

describe('Return path across sign-in (CRSP704)', () => {
  it('keeps a same-origin relative path and refuses anything else', () => {
    rememberReturnPath('//evil.example/x');
    expect(rememberedReturnPath()).toBeUndefined();
    rememberReturnPath('https://evil.example/x');
    expect(rememberedReturnPath()).toBeUndefined();
    rememberReturnPath('/a\\b');
    expect(rememberedReturnPath()).toBeUndefined();
    rememberReturnPath('/sign-in');
    expect(rememberedReturnPath()).toBeUndefined();
    rememberReturnPath('/pool/history?show=jobs&state=failed');
    expect(rememberedReturnPath()).toBe('/pool/history?show=jobs&state=failed');
    // A bad value planted in storage is not trusted either.
    window.sessionStorage.setItem('crsp.wantedPage', '//evil.example');
    expect(rememberedReturnPath()).toBeUndefined();
    forgetReturnPath();
    expect(window.sessionStorage.getItem('crsp.wantedPage')).toBeNull();
  });

  it('a signed-out visit keeps the wanted path, and sign-in opened by a typed address uses it', async () => {
    const signedOut = apiError(401, 'unauthenticated', 'sign in', []);
    const out = signedIn().on('GET', '/api/v1/me', () => signedOut);
    renderApp(out, '/settings');
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(rememberedReturnPath()).toBe('/settings');
    cleanup();
    // The address /sign-in is typed again: no router state, no return_to; the kept path is used once signed in.
    renderApp(signedIn(), '/sign-in');
    expect(await screen.findByRole('button', { name: /^Look/ })).toBeTruthy(); // the Settings page (LOOK401: its first tab, You)
    await waitFor(() => expect(rememberedReturnPath()).toBeUndefined());
  });
});
