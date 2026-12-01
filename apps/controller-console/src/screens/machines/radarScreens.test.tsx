// CRSP508: the machine pages under the Radar layout hand their data and their own parts to the layout's template, and
// Terminal draws the same pages with no template.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const radar = {
  layout: 'radar',
  theme: 'radar-default',
  mode: 'dark',
  textSize: 100,
  graphs: 'blocks',
};

describe('Machines under Radar', () => {
  it('puts the list beside the map and keeps the console parts', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/me/preferences', radar)
      .on('GET', '/api/v1/machines', { items: [machine()] });
    const { container } = renderApp(api, '/setup/machines');
    await waitFor(() => expect(container.querySelector('.rdr-split')).not.toBeNull());
    const split = container.querySelector('.rdr-split') as HTMLElement;
    expect(within(split).getByRole('table', { name: 'Machines' })).toBeTruthy();
    expect(screen.getByText('Add a machine')).toBeTruthy();
    expect(split.querySelector('svg.rdr-svg .rdr-body')).not.toBeNull();
    expect(screen.getByRole('region', { name: 'build-1: pool size' })).toBeTruthy();
  });

  it('draws the plain page in Terminal', async () => {
    const api = signedIn().on('GET', '/api/v1/machines', { items: [machine()] });
    const { container } = renderApp(api, '/setup/machines');
    await screen.findByRole('table', { name: 'Machines' });
    expect(container.querySelector('.rdr-split')).toBeNull();
  });
});
