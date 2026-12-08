// CRSP132, web-console R5.67: every list has one shared toolbar row (search, filters, selection, count, actions).
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../testing/mock';

afterEach(cleanup);

describe('List toolbar (CRSP132)', () => {
  it('is on the machines list too', async () => {
    // CRSP738: the machines list is /pool/machines (it was /setup/pool); its list is titled All machines.
    renderApp(signedIn(), '/pool/machines');
    expect(
      await screen.findByRole('group', { name: 'All machines toolbar' }),
    ).toBeTruthy();
  });
});
