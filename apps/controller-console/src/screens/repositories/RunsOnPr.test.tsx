// R5.113, web-console R5.110: Switch to crsp runners. The preview shows the files and the diff, the pull request opens
// only on the second press, the button is busy while it runs, an error is said, and Done links to the pull request.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp, repository, signedIn } from '../../testing/mock';

afterEach(cleanup);

const change = {
  repository_id: 7,
  full_name: 'octo/app',
  state: 'change',
  files: [
    {
      path: '.github/workflows/ci.yml',
      changes: 1,
      diff: '-old runs-on\n+new runs-on\n',
    },
  ],
  diff: '-old runs-on\n+new runs-on\n',
  skipped: [],
  mode: 'pr',
};
const opened = {
  repository_id: 7,
  full_name: 'octo/app',
  state: 'opened',
  number: 3,
  url: 'https://github.com/octo/app/pull/3',
};

// D726: the pane is the third step of the Setup steps tab; it opens once the scan is done, so the page reads a scanned repository with no open need.
function world(api = signedIn()) {
  return api
    .on('GET', '/api/v1/github/repositories', {
      items: [repository({ pool_on: true })],
      stale: { stale: false },
    })
    .on('GET', '/api/v1/repositories/:id/needs', {
      repository_id: 7,
      full_name: 'octo/app',
      status: 'ready',
      scanned_at: '2026-11-14T09:00:00Z',
      items: [],
    });
}
const pane = async () =>
  (
    await screen.findByRole('heading', { level: 2, name: 'Switch to crsp runners' })
  ).closest('.ds-pane') as HTMLElement;

describe('Switch to crsp runners', () => {
  it('on a repository page asks for that repository only', async () => {
    const api = world()
      .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
      .on('GET', '/api/v1/runs-on-pr', { items: [change] })
      .on('POST', '/api/v1/runs-on-pr', { items: [{ ...opened, state: 'existing' }] });
    renderApp(api, '/pool/repositories/octo/app?tab=steps');
    const p = await pane();
    fireEvent.click(within(p).getByRole('button', { name: 'Switch to crsp runners' }));
    fireEvent.click(
      await within(p).findByRole('button', { name: 'Open the pull request' }),
    );
    expect(
      await within(p).findByText('A pull request is already open on octo/app.'),
    ).toBeTruthy();
    expect(
      api.calls
        .find((c) => c.method === 'GET' && c.path === '/api/v1/runs-on-pr')
        ?.query.get('repository_id'),
    ).toBe('7');
    expect(api.calls.find((c) => c.method === 'POST')?.body).toEqual({
      repository_id: 7,
    });
  });

  // LOOK117: a repository whose runs-on lines all reach crsp (variable-routed) gets no offer.
  it('on a repository page shows no offer when every job already runs on crsp', async () => {
    const api = world()
      .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
      .on('GET', '/api/v1/runs-on-pr', {
        items: [{ ...change, state: 'nothing_to_change', files: [], diff: '' }],
      });
    renderApp(api, '/pool/repositories/octo/app?tab=steps');
    // D758: a done step is one line; the step shows no pane and no button.
    expect(await screen.findByText('runs-on reaches crsp')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Switch to crsp runners' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Switch to crsp runners' })).toBeNull();
    expect(api.count('POST', '/api/v1/runs-on-pr')).toBe(0);
  });

  it('on a repository page offers the switch when a runs-on line is hosted (literal or mixed)', async () => {
    const api = world()
      .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
      .on('GET', '/api/v1/runs-on-pr', { items: [change] });
    renderApp(api, '/pool/repositories/octo/app?tab=steps');
    const p = await pane();
    expect(
      within(p).getByRole('button', { name: 'Switch to crsp runners' }),
    ).toBeTruthy();
    expect(screen.queryByText('All jobs run on crsp.')).toBeNull();
  });

  it('on a repository page keeps the offer when the read fails', async () => {
    const api = world()
      .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
      .on('GET', '/api/v1/runs-on-pr', apiError(502, 'github', 'GitHub did not answer'));
    renderApp(api, '/pool/repositories/octo/app?tab=steps');
    const p = await pane();
    expect(
      within(p).getByRole('button', { name: 'Switch to crsp runners' }),
    ).toBeTruthy();
  });
});
