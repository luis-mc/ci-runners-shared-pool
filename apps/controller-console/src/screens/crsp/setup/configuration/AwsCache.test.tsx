// CRSP929: the Cache in S3 pane of the AWS tab, against a mock controller (no AWS call).
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const settings = {
  overflow_targets: [{ kind: 'aws_ec2', enabled: true, label: 'ec2-pool' }],
  overflow_usage: [],
};
const cache = (over: object = {}): Record<string, unknown> => ({
  enabled: false,
  state: 'off',
  bucket: 'crsp-cache-000000000000-eu-west-1',
  region: 'eu-west-1',
  cap_gb: 20,
  expire_days: 30,
  size_bytes: 0,
  parts: [
    { id: 'git', bytes: 0 },
    { id: 'deps', bytes: 0 },
    { id: 'build', bytes: 0 },
  ],
  ...over,
});
const on = () =>
  cache({
    enabled: true,
    state: 'ready',
    size_bytes: 4_000_000_000,
    parts: [
      { id: 'git', bytes: 1_000_000_000 },
      { id: 'deps', bytes: 2_000_000_000 },
      { id: 'build', bytes: 1_000_000_000 },
    ],
  });
const mock = (state: 'connected' | 'not_connected', saved: Record<string, unknown>) =>
  signedIn()
    .on('GET', '/api/v1/settings', settings)
    .on('GET', '/api/v1/aws/connection', { state, region: 'eu-west-1' })
    .on('GET', '/api/v1/aws/machines', { items: [], spent_usd: 0, monthly_usd: 20 })
    .on('GET', '/api/v1/aws/cache', saved)
    .on('PUT', '/api/v1/aws/cache', saved)
    .on('POST', '/api/v1/aws/cache/empty', saved);

const theSwitch = () =>
  screen.findByRole('checkbox', { name: /Keep caches in an S3 bucket/ });
const save = () => {
  const all = screen.getAllByRole('button', { name: 'Save' });
  // The cache's Save stands above the page's own.
  return all[0] as HTMLElement;
};

describe('Cache in S3', () => {
  it('shows nothing while AWS is not connected', async () => {
    const a = mock('not_connected', cache());
    renderApp(a, '/pool/configuration/aws');
    expect(await screen.findByRole('heading', { name: 'Limits' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Cache in S3' })).toBeNull();
    expect(a.count('GET', '/api/v1/aws/cache')).toBe(0);
  });

  it('asks once before it turns on, with 20 GB and 30 days', async () => {
    const a = mock('connected', cache());
    renderApp(a, '/pool/configuration/aws');
    fireEvent.click(await theSwitch());
    expect(screen.getByText('crsp-cache-000000000000-eu-west-1')).toBeTruthy();
    fireEvent.click(save());
    expect(await screen.findByText('Turn on the S3 cache?')).toBeTruthy();
    expect(a.count('PUT', '/api/v1/aws/cache')).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/aws/cache')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({
      enabled: true,
      cap_gb: 20,
      expire_days: 30,
    });
  });

  it('says that turning off deletes the bucket and its files', async () => {
    const a = mock('connected', on());
    renderApp(a, '/pool/configuration/aws');
    fireEvent.click(await theSwitch());
    fireEvent.click(save());
    expect(
      await screen.findByText(/and all its files\. This cannot be undone\./),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Turn off and delete' }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/aws/cache')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      enabled: false,
    });
  });

  it('shows the size by part and asks before it empties', async () => {
    const a = mock('connected', on());
    renderApp(a, '/pool/configuration/aws');
    expect(await screen.findByText('4.0 GB of 20 GB')).toBeTruthy();
    expect(screen.getByText('Downloaded dependencies')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Empty the cache' }));
    expect(await screen.findByText('Empty the S3 cache?')).toBeTruthy();
    expect(a.count('POST', '/api/v1/aws/cache/empty')).toBe(0);
  });
});
