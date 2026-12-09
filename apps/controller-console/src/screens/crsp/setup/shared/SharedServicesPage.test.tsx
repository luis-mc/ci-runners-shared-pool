// Setup's fifth tab, Shared services (LOOK213): one table, a state and a line per service, each linked to its page.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

describe('Shared services page', () => {
  it('lists the three services, with the registry folded into Images', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/images', { items: [] })
      .on('GET', '/api/v1/settings', { overflow_after_minutes: 0 })
      .on('GET', '/api/v1/pool/name', { name: 'crsp-home' })
      .on('GET', '/api/v1/registry/overview', {
        where: { host: 'h:1', folder: '/r', read_only: false, running: true },
        budgets: [],
        last_7_days: { pulls: 118, builds_avoided: 0, saved_seconds: 0, bytes_pulled: 0 },
        recommendations: [],
        images: { standard: 0, custom: 0 },
        in_flight: { builds: 0, pulls: 0, pushes: 0 },
      });
    renderApp(api, '/pool/shared');
    await screen.findByRole('heading', { name: 'Shared services', level: 1 });
    for (const [name, to] of [
      ['GitHub App', '/pool/shared/github'],
      ['Images', '/pool/shared/images'],
      ['Cloud connectors', '/pool/shared/cloud'],
    ] as const)
      expect((await screen.findByRole('link', { name })).getAttribute('href')).toBe(to);
    expect(screen.queryByRole('link', { name: 'Image registry' })).toBeNull();
    expect(screen.getByText(/0 of 0 images up to date, registry 0.0 GB/)).toBeTruthy();
  });
});
