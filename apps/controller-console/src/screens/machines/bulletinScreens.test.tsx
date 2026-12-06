// CRSP511: the Machines list and the Machine page under the Bulletin layout hand their data and parts to its
// templates; Terminal draws the same pages with no Action column and no command line.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../testing/mock';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const bulletin = {
  layout: 'bulletin',
  theme: 'bulletin-default',
  mode: 'dark',
  textSize: 100,
  graphs: 'blocks',
};

describe('Machines under Bulletin', () => {
  it('draws the shipped list in Terminal: no Action column, the pool size cards kept', async () => {
    const api = signedIn().on('GET', '/api/v1/machines', { items: [machine()] });
    const { container } = renderApp(api, '/setup/machines');
    await screen.findByRole('button', { name: /^Online/ });
    expect(container.querySelector('.bulletin-page--machines')).toBeNull();
    expect(container.querySelector('.current-page--machines')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Action' })).toBeNull();
    expect(screen.queryByText('crsp machine list')).toBeNull();
    expect(screen.getByText('build-1: pool size')).toBeTruthy();
  });
});

describe('Machine under Bulletin', () => {
  it('draws the plain page in Terminal', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/setup/machines/m1');
    await screen.findByRole('button', { name: 'Stop new jobs' });
    expect(container.querySelector('.bulletin-grid--machine')).toBeNull();
  });
});
