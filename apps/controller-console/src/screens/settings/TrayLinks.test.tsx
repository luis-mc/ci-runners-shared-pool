// tray R5.9: the list of linked trays with Remove, under Settings > Access.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn, viewer } from '../../testing/mock';

afterEach(cleanup);

const LINKS = {
  items: [{ id: 'abc', account: 'DESKTOP\\owner', login: 'octo', user_id: 1 }],
};

describe('Settings > Access > Linked trays', () => {
  it('lists the links and removes one after a question', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/auth/tray-links', LINKS)
      .on('DELETE', '/api/v1/auth/tray-links/:linkId', undefined);
    renderApp(api, '/settings/tray-links');
    expect(await screen.findByRole('heading', { name: 'Linked trays' })).toBeTruthy();
    expect(await screen.findByText('DESKTOP\\owner')).toBeTruthy();
    const table = await screen.findByRole('table', { name: 'Linked trays' });
    fireEvent.click(within(table).getByRole('button', { name: 'Remove' }));
    expect(api.count('DELETE', '/api/v1/auth/tray-links/abc')).toBe(0);
    const question = await screen.findByRole('dialog');
    fireEvent.click(within(question).getByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(api.count('DELETE', '/api/v1/auth/tray-links/abc')).toBe(1),
    );
  });

  it('says so when no tray is linked, and shows it to a viewer too', async () => {
    const api = signedIn(viewer).on('GET', '/api/v1/auth/tray-links', { items: [] });
    renderApp(api, '/settings/tray-links');
    expect(await screen.findByText('No tray is linked to a console user.')).toBeTruthy();
  });
});
