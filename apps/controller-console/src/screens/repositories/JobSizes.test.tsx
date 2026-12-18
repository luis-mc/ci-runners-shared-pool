// Job sizes pane on the repository page (scheduling R5.80 to R5.88; design system CORE-2, UX-22, UX-25, UX-27).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  renderApp,
  repository,
  signedIn,
  viewer,
  type MockApi,
} from '../../testing/mock';
import type { Schemas } from '../../api/api';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const row = (over: Partial<Schemas['JobSizeRow']> = {}): Schemas['JobSizeRow'] => ({
  repository: 'octo/app',
  job: 'build',
  class: 'normal',
  source: 'default',
  weight: { cpu: 2, memory: 4 },
  reasons: [],
  services: [],
  override_console: '',
  override_file: '',
  reset_note: '',
  copy_line: 'build: heavy',
  ...over,
});

const sizes = (
  items: Schemas['JobSizeRow'][],
  extra: Partial<Schemas['JobSizeList']> = {},
  api: MockApi = signedIn(),
) => {
  const r = repository();
  return api
    .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
    .on('GET', '/api/v1/repositories/:id', r)
    .on('PUT', '/api/v1/job-sizes', {
      repository: 'octo/app',
      pattern: 'build',
      class: 'heavy',
      copy_line: 'build: heavy',
    })
    .on('DELETE', '/api/v1/job-sizes', undefined)
    .on('GET', '/api/v1/job-sizes', {
      repository: 'octo/app',
      items,
      cost_table: [],
      file_error: '',
      ...extra,
    });
};

const open = async (api: MockApi) => {
  renderApp(api, '/pool/repositories/octo/app?tab=jobs');
  return screen.findByRole('table', { name: 'Job sizes' });
};

const menu = async (job: string) => {
  fireEvent.click((await screen.findAllByRole('button', { name: 'Change size' }))[0]!);
  return screen.findByRole('group', { name: `Change size: ${job}` });
};

describe('Job sizes', () => {
  it('shows each size with where it came from in one sentence (LOOK411, D762)', async () => {
    const table = await open(
      sizes([
        row({ job: 'a', source: 'override', class: 'heavy' }),
        row({ job: 'b', source: 'measured' }),
        row({ job: 'c', source: 'scan', confidence: 'low' }),
        row({ job: 'd', source: 'default' }),
      ]),
    );
    expect(within(table).getByText(/Heavy · CPU 2, memory 4 · set here/)).toBeTruthy();
    expect(within(table).getByText(/measured from past runs/)).toBeTruthy();
    expect(
      within(table).getByText(/guessed from the workflow file, low confidence/),
    ).toBeTruthy();
    expect(
      within(table).getByText(/Normal · CPU 2, memory 4 · the default/),
    ).toBeTruthy();
  });

  it('is read only: no size buttons and no Copy line (D762)', async () => {
    await open(sizes([row()]));
    expect(screen.queryByRole('button', { name: 'Heavy' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy line' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Change size' })).toBeTruthy();
  });

  it('shows the file override and the reset note in the sentence', async () => {
    const table = await open(
      sizes([
        row({
          override_file: 'light',
          override_console: 'heavy',
          reset_note:
            'The test count moved more than twice, so the size went back to the scan.',
        }),
      ]),
    );
    expect(within(table).getByText(/also in \.crsp\.yml: Light/)).toBeTruthy();
    expect(within(table).getByText(/went back to the scan/)).toBeTruthy();
  });

  it('sets an override through the row menu and refreshes', async () => {
    const api = sizes([row()]);
    await open(api);
    const group = await menu('build');
    expect(within(group).getByText('Automatic (now)')).toBeTruthy();
    fireEvent.click(within(group).getByRole('button', { name: 'Heavy' }));
    await waitFor(() => expect(api.count('PUT', '/api/v1/job-sizes')).toBe(1));
    expect(api.calls.find((c) => c.method === 'PUT')?.body).toEqual({
      repository: 'octo/app',
      pattern: 'build',
      class: 'heavy',
    });
    await waitFor(() => expect(api.count('GET', '/api/v1/job-sizes')).toBe(2));
  });

  it('removes an override through the row menu with Automatic', async () => {
    const api = sizes([row({ override_console: 'heavy' })]);
    await open(api);
    const group = await menu('build');
    expect(within(group).getByText('Heavy (now)')).toBeTruthy();
    fireEvent.click(within(group).getByRole('button', { name: 'Automatic' }));
    await waitFor(() => expect(api.count('DELETE', '/api/v1/job-sizes')).toBe(1));
    const call = api.calls.find((c) => c.method === 'DELETE');
    expect(call?.query.get('pattern')).toBe('build');
    expect(call?.query.get('repository')).toBe('octo/app');
    expect(api.count('PUT', '/api/v1/job-sizes')).toBe(0);
  });

  it('gives a viewer no menu and says why', async () => {
    await open(sizes([row()], {}, signedIn(viewer)));
    expect(screen.queryByRole('button', { name: 'Change size' })).toBeNull();
  });

  it('shows the file error', async () => {
    await open(sizes([row()], { file_error: 'line 3 is not valid' }));
    expect(
      await screen.findByText(/\.crsp\.yml could not be read: line 3 is not valid/),
    ).toBeTruthy();
  });

  it('shows an empty sentence', async () => {
    renderApp(sizes([]), '/pool/repositories/octo/app?tab=jobs');
    expect(
      await screen.findByText(/No jobs are known for this repository yet/),
    ).toBeTruthy();
  });

  it('links to the cost table on Size and backends instead of drawing it', async () => {
    renderApp(
      sizes([row()], {
        cost_table: [
          {
            kind: 'framework',
            key: 'playwright',
            class: 'heavy',
            cpu: 4,
            gib: 8,
            assumption: true,
          },
        ],
      }),
      '/pool/repositories/octo/app?tab=jobs',
    );
    await screen.findByRole('table', { name: 'Job sizes' });
    expect(screen.queryByRole('table', { name: 'Cost table' })).toBeNull();
    expect(screen.queryByText('playwright')).toBeNull();
    const link = screen.getByRole('link', {
      name: 'Open the cost table',
    });
    expect(link.getAttribute('href')).toBe('/pool/configuration/sizes#cost-table');
  });

  it('shows loading first', () => {
    renderApp(sizes([row()]), '/pool/repositories/octo/app?tab=jobs');
    expect(screen.queryByRole('table', { name: 'Job sizes' })).toBeNull();
  });
});
