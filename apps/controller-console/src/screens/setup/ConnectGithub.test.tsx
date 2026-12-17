// CRSP496: the Connect GitHub wizard checks the App name with GitHub before it sends the person there, and can use
// an App made earlier with the key and secrets the person kept. The secrets are built at run time.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp, signedIn } from '../../testing/mock';
import { nameNoteFor } from './Setup';

afterEach(cleanup);

const state = (over: object = {}) => ({
  has_app: false,
  has_owner: false,
  setup_link_redeemed: true,
  steps: { connect_github: 'todo', first_machine: 'todo', first_repository: 'todo' },
  ...over,
});

const press = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));
const type = (label: RegExp | string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Connect GitHub: the App name', () => {
  it('says a taken name in the Account step and the manifest uses the next free name', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/setup', state())
      .on('POST', '/api/v1/setup/github-app/name-check', {
        app_name: 'crsp-home',
        slug: 'crsp-home',
        checked: true,
        taken: true,
        suggestion: 'crsp-home-2',
      })
      .on('POST', '/api/v1/setup/github-app', () =>
        apiError(503, 'github_unavailable', 'GitHub could not be reached.'),
      );
    renderApp(api, '/setup?wizard=1');
    await screen.findByRole('textbox', { name: 'App name' });
    await press('Next');
    expect(await screen.findByText(nameNoteFor('crsp-home', 'crsp-home-2'))).toBeTruthy();
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'App name' });
    expect(field.value).toBe('crsp-home-2');
    // Still on Account: nothing was sent to GitHub.
    expect(api.count('POST', '/api/v1/setup/github-app')).toBe(0);
    await press('Next');
    await screen.findByText(/Nothing has changed yet/);
    // The suggestion is free already: no second lookup.
    expect(api.count('POST', '/api/v1/setup/github-app/name-check')).toBe(1);
    await press('Create the App');
    await waitFor(() => expect(api.count('POST', '/api/v1/setup/github-app')).toBe(1));
    const sent = api.calls.find((c) => c.path === '/api/v1/setup/github-app')?.body as {
      app_name: string;
    };
    expect(sent.app_name).toBe('crsp-home-2');
  });

  it('goes on with the name when the lookup fails', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/setup', state())
      .on('POST', '/api/v1/setup/github-app/name-check', () =>
        apiError(503, 'github_unavailable', 'GitHub could not be reached.'),
      );
    renderApp(api, '/setup?wizard=1');
    await screen.findByRole('textbox', { name: 'App name' });
    await press('Next');
    expect(await screen.findByText(/Nothing has changed yet/)).toBeTruthy();
    expect(screen.queryByText(/already exists on GitHub/)).toBeNull();
  });

  it('says so when no free name was found', () => {
    expect(nameNoteFor('crsp-home', undefined)).toContain('Choose another name');
  });
});

describe('Connect GitHub: an App made earlier', () => {
  const secret = ['cs', Math.random().toString(36).slice(2)].join('-');
  const key = [
    '-----BEGIN',
    'RSA PRIVATE KEY-----\nAAAA\n-----END',
    'RSA PRIVATE KEY-----',
  ].join(' ');

  const fill = async () => {
    await screen.findByRole('textbox', { name: 'App name' });
    fireEvent.click(screen.getByRole('radio', { name: 'Use an App I already made' }));
    type('App ID', '1234567');
    type(/Or paste the private key/, key);
    type('Client secret', secret);
  };

  it('asks for the App ID, the key and the client secret', async () => {
    const api = signedIn().on('GET', '/api/v1/setup', state());
    renderApp(api, '/setup?wizard=1');
    await screen.findByRole('textbox', { name: 'App name' });
    fireEvent.click(screen.getByRole('radio', { name: 'Use an App I already made' }));
    await press('Next');
    expect(await screen.findByText('Write the App ID, a number.')).toBeTruthy();
    expect(
      screen.getByText('Choose the private key file, or paste the key.'),
    ).toBeTruthy();
    expect(screen.getByText('Write the client secret.')).toBeTruthy();
    expect(api.count('POST', '/api/v1/setup/github-app/existing')).toBe(0);
  });

  it('checks the App with the controller and shows the same Done', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/setup', state())
      .on('POST', '/api/v1/setup/github-app/existing', {
        id: 1234567,
        slug: 'crsp-home',
        owner_login: 'octo',
        html_url: 'https://github.com/apps/crsp-home',
        webhook_active: false,
        permissions: { administration: 'write', actions: 'read' },
      });
    renderApp(api, '/setup?wizard=1');
    await fill();
    await press('Next');
    expect(await screen.findByText(/Nothing has changed yet/)).toBeTruthy();
    expect(screen.getByText('pasted')).toBeTruthy();
    // The review never shows a secret.
    expect(document.body.textContent).not.toContain(secret);
    expect(api.count('POST', '/api/v1/setup/github-app/name-check')).toBe(0);
    await press('Check and use the App');
    expect(await screen.findByText('The GitHub App is connected.')).toBeTruthy();
    expect(screen.getByText('crsp-home')).toBeTruthy();
    // LOOK439 (R4.8): the person is signed in already, so the step goes on with Go on; Sign in with GitHub shows only to one who is not.
    expect(screen.getByRole('button', { name: 'Go on' })).toBeTruthy();
    const sent = api.calls.find((c) => c.path === '/api/v1/setup/github-app/existing')
      ?.body as Record<string, unknown>;
    expect(sent).toMatchObject({
      account_type: 'user',
      app_id: 1234567,
      pem: key,
      client: { secret },
    });
    expect(sent.webhook).toBeUndefined();
  });

  it('is a failed state naming what to change at GitHub, and forgets the secrets', async () => {
    const why =
      "The App's permissions are not the ones crsp needs. On the App's page at GitHub, under Permissions & events, set administration to write (it has read). Save, then try again.";
    const api = signedIn()
      .on('GET', '/api/v1/setup', state())
      .on('POST', '/api/v1/setup/github-app/existing', () =>
        apiError(400, 'bad_request', why),
      );
    renderApp(api, '/setup?wizard=1');
    await fill();
    await press('Next');
    await press('Check and use the App');
    expect(await screen.findByText(`crsp did not use the App. ${why}`)).toBeTruthy();
    await press('Try again');
    const field = await screen.findByLabelText<HTMLInputElement>('Client secret');
    expect(field.value).toBe('');
    expect(screen.getByLabelText<HTMLInputElement>('App ID').value).toBe('1234567');
  });
});
