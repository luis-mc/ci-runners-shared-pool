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
    const { container } = renderApp(api, '/setup/repos');
    await waitFor(() => expect(container.querySelector('.bulletin-grid')).not.toBeNull());
    const grid = container.querySelector('.bulletin-grid') as HTMLElement;
    expect(grid.querySelectorAll('section.ds-pane')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Actions' })).toBeTruthy();
  });
  it('puts the crsp command of each group in its box (V.md), only in Bulletin', async () => {
    const items = {
      items: [
        repository({ pool_on: true }),
        repository({ id: 9, full_name: 'octo/docs', name: 'docs' }),
      ],
      stale: { stale: false },
    };
    const { container } = renderApp(
      bulletin(signedIn()).on('GET', '/api/v1/github/repositories', items),
      '/setup/repos',
    );
    await waitFor(() => expect(container.querySelector('.bulletin-grid')).not.toBeNull());
    const using = screen.getByRole('region', { name: /Using the pool/ });
    const notUsing = screen.getByRole('region', { name: /Not using the pool/ });
    expect(using.querySelector('.ds-cmdline code')?.textContent).toBe(
      'crsp repo list --pool on',
    );
    expect(notUsing.querySelector('.ds-cmdline code')?.textContent).toBe(
      'crsp repo list --pool off',
    );
    cleanup();
    const plain = renderApp(
      signedIn().on('GET', '/api/v1/github/repositories', items),
      '/setup/repos',
    );
    await screen.findByText('octo/app');
    expect(plain.container.querySelector('.ds-cmdline')).toBeNull();
  });
  it('has no grid with another layout', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', {
      items: [repository({ pool_on: true })],
      stale: { stale: false },
    });
    const { container } = renderApp(api, '/setup/repos');
    await screen.findByText('octo/app');
    expect(container.querySelector('.bulletin-grid')).toBeNull();
  });
});
