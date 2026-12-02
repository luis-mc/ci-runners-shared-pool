// CRSP511: with the Bulletin layout chosen, Pool setup is arranged by the layout over the console's own parts.
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MockApi, renderApp, repository, signedIn } from '../../testing/mock';

afterEach(cleanup);

const bulletin = (api: MockApi): MockApi =>
  api.on('GET', '/api/v1/me/preferences', {
    layout: 'bulletin',
    theme: 'bulletin-default',
    mode: 'dark',
    textSize: 100,
    graphs: 'blocks',
  });

describe('Bulletin Pool setup', () => {
  it('puts the three groups in one grid, the console parts unchanged', async () => {
    const api = bulletin(signedIn()).on('GET', '/api/v1/github/repositories', {
      items: [
        repository({ pool_on: true }),
        repository({ id: 9, full_name: 'octo/docs', name: 'docs' }),
      ],
      stale: { stale: false },
    });
    const { container } = renderApp(api, '/setup/pool');
    await waitFor(() => expect(container.querySelector('.bulletin-grid')).not.toBeNull());
    const grid = container.querySelector('.bulletin-grid') as HTMLElement;
    expect(grid.querySelectorAll('section.ds-pane')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Actions' })).toBeTruthy();
  });
  it('has no grid with another layout', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', {
      items: [repository({ pool_on: true })],
      stale: { stale: false },
    });
    const { container } = renderApp(api, '/setup/pool');
    await screen.findByText('octo/app');
    expect(container.querySelector('.bulletin-grid')).toBeNull();
  });
});
