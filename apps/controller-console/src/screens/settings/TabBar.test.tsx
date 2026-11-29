// CRSP427 (UX-71): a Settings tab whose every choice saves at once has no Cancel/Save bar; a form tab has one.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { owner, renderApp, signedIn } from '../../testing/mock';
import { TAB_SAVES, tabSaves } from './sections';

afterEach(cleanup);

describe('Settings tabs: which ones have the bar (CRSP427)', () => {
  it('names how every tab saves; an unknown tab is a form', () => {
    expect(TAB_SAVES).toEqual({
      access: 'form',
      repositories: 'form',
      themes: 'at-once',
      networking: 'form',
      updates: 'at-once',
      data: 'form',
      audit: 'at-once',
    });
    expect(tabSaves('later')).toBe('form');
  });

  it('Themes saves at once: no bar, no "Nothing has changed yet."', async () => {
    renderApp(signedIn(owner), '/settings/themes');
    await screen.findByRole('tab', { name: 'Themes', selected: true });
    expect(screen.queryByRole('region', { name: 'Actions' })).toBeNull();
    expect(screen.queryByText(/Nothing has changed/)).toBeNull();
  });

  it('Data is a form: the bar is there from the first render', async () => {
    renderApp(
      signedIn(owner)
        .on('GET', '/api/v1/settings', {})
        .on('GET', '/api/v1/backups', { items: [] }),
      '/settings/data',
    );
    expect(await screen.findByRole('region', { name: 'Actions' })).toBeTruthy();
    expect(screen.getByText(/Nothing has changed/)).toBeTruthy();
  });
});
