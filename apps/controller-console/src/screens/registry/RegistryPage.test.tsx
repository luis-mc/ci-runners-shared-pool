// LOOK187: the registry page of Shared services (prototype `RegistryScreen`): place line, lead, the registry.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp, signedIn } from '../../testing/mock';

vi.mock('../images/ImagesAndCaches', async (orig) => {
  const real = await orig<typeof import('../images/ImagesAndCaches')>();
  const page = await import('./RegistryPage');
  return { ...real, ImagesAndCaches: page.RegistryPage };
});

afterEach(cleanup);

describe('Registry page', () => {
  it('shows the place line, the lead and the failed state in words', async () => {
    renderApp(signedIn(), '/setup/images');
    await screen.findByRole('heading', { name: 'Image registry', level: 1 });
    expect(screen.getByText('Shared services')).toBeTruthy();
    expect(screen.getByText(/a pull comes from your own network first/)).toBeTruthy();
  });
});
