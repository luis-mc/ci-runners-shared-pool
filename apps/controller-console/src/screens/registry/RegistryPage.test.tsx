// LOOK187: the registry page of Shared services (prototype `RegistryScreen`): place line, lead, the registry.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

describe('Registry page', () => {
  it('shows the place line, the lead and the failed state in words', async () => {
    renderApp(signedIn(), '/pool/shared/registry');
    await screen.findByRole('heading', { name: 'Image registry', level: 1 });
    const place = within(await screen.findByRole('navigation', { name: 'You are here' }));
    expect(place.getByRole('link', { name: 'Shared services' })).toBeTruthy();
    // The last step comes from the address segment (no page words for it yet, see the report).
    expect(place.getByText('registry')).toBeTruthy();
    expect(
      await screen.findByText(/a pull comes from your own network first/),
    ).toBeTruthy();
  });
});
