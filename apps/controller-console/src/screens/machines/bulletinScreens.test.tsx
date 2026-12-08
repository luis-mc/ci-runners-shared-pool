// CRSP511: the Machines list and the Machine page under the Bulletin layout hand their data and parts to its
// templates; Terminal draws the same pages with no Action column and no command line.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../testing/mock';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('Machines under Bulletin', () => {
  it('draws the one Setup list in Terminal: no Action column, no command echo of a layout', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/runners', { items: [] });
    const { container } = renderApp(api, '/pool/machines');
    // CRSP738: a Table with detail.rowOpen has role treegrid (CRSP737), not table
    await screen.findByRole('treegrid', { name: /Every machine/ });
    expect(container.querySelector('.bulletin-page--machines')).toBeNull();
    expect(container.querySelector('.current-page--machines')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Action' })).toBeNull();
  });
});

describe('Machine under Bulletin', () => {
  it('draws the plain page in Terminal', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/pool/machines/m1');
    await screen.findByRole('button', { name: 'Pause' });
    expect(container.querySelector('.bulletin-grid--machine')).toBeNull();
  });
});
