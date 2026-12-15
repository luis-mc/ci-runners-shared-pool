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

function world(api = signedIn()) {
  return api.on('GET', '/api/v1/github/repositories', {
    items: [repository({ pool_on: true })],
    stale: { stale: false },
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
    renderApp(api, '/pool/repositories/octo/app');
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
    renderApp(api, '/pool/repositories/octo/app');
    expect(await screen.findByText('All jobs run on crsp.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Switch to crsp runners' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Switch to crsp runners' })).toBeNull();
    expect(api.count('POST', '/api/v1/runs-on-pr')).toBe(0);
  });

  it('on a repository page offers the switch when a runs-on line is hosted (literal or mixed)', async () => {
    const api = world()
      .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
      .on('GET', '/api/v1/runs-on-pr', { items: [change] });
    renderApp(api, '/pool/repositories/octo/app');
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
    renderApp(api, '/pool/repositories/octo/app');
    const p = await pane();
    expect(
      within(p).getByRole('button', { name: 'Switch to crsp runners' }),
    ).toBeTruthy();
  });
});
