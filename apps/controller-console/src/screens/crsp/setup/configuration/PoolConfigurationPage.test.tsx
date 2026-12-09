// CRSP734: only "Only my machines" works; the other modes are shown disabled with "Not built yet".
// CRSP767: the Pool pane (name, public repositories, job timeout, queue order), each with its default.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

describe('Pool configuration', () => {
  it('shows Only my machines chosen and the other modes disabled with the reason', async () => {
    renderApp(signedIn(), '/pool/configuration');
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    const mine = await screen.findByRole<HTMLInputElement>('radio', {
      name: /Only my machines/,
    });
    expect(mine.checked).toBe(true);
    expect(screen.getAllByText('Not built yet').length).toBeGreaterThan(0);
  });
});

const poolApi = () =>
  signedIn()
    .on('GET', '/api/v1/pool/name', { name: 'crsp-lab', env_override: false })
    .on('GET', '/api/v1/timer-settings', { job_minutes: 120 })
    .on('GET', '/api/v1/settings/queue', {
      order: ['priority', 'event_class', 'queued_at'],
      fair_share: false,
      no_runner_wait_minutes: 10,
    })
    .on('GET', '/api/v1/settings/public-repositories', {
      enabled: false,
      public_on_pool: 0,
    })
    .on('GET', '/api/v1/machines', { items: [] })
    .on('PUT', '/api/v1/timer-settings', { job_minutes: 30 })
    .on('PUT', '/api/v1/settings/queue', (c) => c.body);

describe('Pool configuration, the Pool pane (CRSP767)', () => {
  it('has the Pool pane first with its four settings and the default of each', async () => {
    renderApp(poolApi(), '/pool/configuration');
    const titles = (await screen.findAllByRole('heading', { level: 2 })).map(
      (h) => h.textContent ?? '',
    );
    expect(titles[0]).toMatch(/^Pool/);
    expect(titles[1]).toMatch(/^Mode/);
    for (const n of ['Pool name', 'Public repositories', 'Job timeout', 'Queue order'])
      expect(screen.getAllByText(n).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/crsp-home/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/30 minutes/).length).toBeGreaterThan(0);
  });

  it('says Same as default for a value at its default and offers Use the default for another', async () => {
    renderApp(poolApi(), '/pool/configuration');
    // The name is crsp-lab, the timeout 120 and the queue oldest first: three rows differ; Public repositories is off.
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /Use the default/ })).toHaveLength(3),
    );
    expect(screen.getAllByText(/Same as default/)).toHaveLength(1);
  });

  it('Use the default puts the 30 minute timeout back', async () => {
    const api = poolApi();
    renderApp(api, '/pool/configuration');
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /Use the default/ })).toHaveLength(3),
    );
    const buttons = await screen.findAllByRole('button', { name: /Use the default/ });
    fireEvent.click(buttons[1]!); // name, timeout, queue order
    await waitFor(() => expect(api.count('PUT', '/api/v1/timer-settings')).toBe(1));
    expect(api.calls.find((c) => c.method === 'PUT')?.body).toEqual({ job_minutes: 30 });
  });

  it('offers the three queue orders in one select and saves the choice', async () => {
    const api = poolApi();
    renderApp(api, '/pool/configuration');
    const select = await screen.findByRole('combobox', { name: 'Queue order' });
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Oldest first', 'Shortest first', 'Fair share']);
    await waitFor(() => expect((select as HTMLSelectElement).value).toBe('oldest'));
    fireEvent.change(select, { target: { value: 'short' } });
    await waitFor(() => expect(api.count('PUT', '/api/v1/settings/queue')).toBe(1));
  });

  it('keeps Not built yet only for the modes that are really not built', async () => {
    renderApp(poolApi(), '/pool/configuration');
    await screen.findByRole('radio', { name: /Only my machines/ });
    expect(screen.getAllByText('Not built yet')).toHaveLength(3);
  });
});
