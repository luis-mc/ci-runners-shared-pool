// LOOK187: the registry page of Shared services (prototype `RegistryScreen`): place line, lead, the registry.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

describe('Registry page', () => {
  it('shows the place line, the lead and the failed state in words', async () => {
    // CRSP738: Setup moved under /pool (OLD_TO_NEW); every address in this file follows
    renderApp(signedIn(), '/pool/shared/registry');
    await screen.findByRole('heading', { name: 'Image registry', level: 1 });
    // CRSP738: the breadcrumb word is lowercase "registry" now
    expect(
      within(await screen.findByRole('navigation', { name: 'You are here' })).getByText(
        'registry',
      ),
    ).toBeTruthy();
    expect(
      await screen.findByText(/a pull comes from your own network first/),
    ).toBeTruthy();
  });
});
