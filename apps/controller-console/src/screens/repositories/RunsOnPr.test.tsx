// R5.113, web-console R5.110: Switch to crsp runners. The preview shows the files and the diff, the pull request opens
// only on the second press, the button is busy while it runs, an error is said, and Done links to the pull request.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp, repository, signedIn, viewer } from '../../testing/mock';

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
  it('on the list: shows the diff first and opens nothing', async () => {
    const api = world().on('GET', '/api/v1/runs-on-pr', { items: [change] });
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    expect(await within(p).findByText('1 file changes in octo/app.')).toBeTruthy();
    expect(
      within(p).getByLabelText('Change in octo/app: .github/workflows/ci.yml')
        .textContent,
    ).toContain('+new runs-on');
    expect(api.count('POST', '/api/v1/runs-on-pr')).toBe(0);
    expect(
      api.calls
        .find((c) => c.method === 'GET' && c.path === '/api/v1/runs-on-pr')
        ?.query.has('repository_id'),
    ).toBe(false);
  });

  it('opens the pull request after the second press, busy while it runs, then links to it', async () => {
    let release: (v: unknown) => void = () => undefined;
    const api = world()
      .on('GET', '/api/v1/runs-on-pr', { items: [change] })
      .on('POST', '/api/v1/runs-on-pr', () => new Promise((r) => (release = r)));
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    fireEvent.click(
      await within(p).findByRole('button', { name: 'Open the pull request' }),
    );
    const busy = await within(p).findByRole<HTMLButtonElement>('button', {
      name: 'Opening',
    });
    expect(busy.disabled).toBe(true);
    release({ items: [opened] });
    expect(await within(p).findByText('Pull request opened on octo/app.')).toBeTruthy();
    expect(
      within(p).getByRole('button', { name: 'Open on GitHub' }).getAttribute('href'),
    ).toBe('https://github.com/octo/app/pull/3');
    expect(api.calls.find((c) => c.method === 'POST')?.body).toEqual({ all: true });
  });

  it('on a repository page asks for that repository only', async () => {
    const api = world()
      .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
      .on('GET', '/api/v1/runs-on-pr', { items: [change] })
      .on('POST', '/api/v1/runs-on-pr', { items: [{ ...opened, state: 'existing' }] });
    renderApp(api, '/pool/repositories/octo/app?tab=runs-on');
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
    renderApp(api, '/pool/repositories/octo/app?tab=runs-on');
    expect(await screen.findByText('All jobs run on crsp.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Switch to crsp runners' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Switch to crsp runners' })).toBeNull();
    expect(api.count('POST', '/api/v1/runs-on-pr')).toBe(0);
  });

  it('on a repository page offers the switch when a runs-on line is hosted (literal or mixed)', async () => {
    const api = world()
      .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
      .on('GET', '/api/v1/runs-on-pr', { items: [change] });
    renderApp(api, '/pool/repositories/octo/app?tab=runs-on');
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
    renderApp(api, '/pool/repositories/octo/app?tab=runs-on');
    const p = await pane();
    expect(
      within(p).getByRole('button', { name: 'Switch to crsp runners' }),
    ).toBeTruthy();
  });

  it('says nothing to change and offers no open button', async () => {
    const api = world().on('GET', '/api/v1/runs-on-pr', {
      items: [{ ...change, state: 'nothing_to_change', files: [], diff: '' }],
    });
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    expect(await within(p).findByText('Nothing to change in octo/app.')).toBeTruthy();
    expect(within(p).queryByRole('button', { name: /Open the pull request/ })).toBeNull();
  });

  it('shows the error of a failed open and keeps the button', async () => {
    const api = world()
      .on('GET', '/api/v1/runs-on-pr', { items: [change] })
      .on(
        'POST',
        '/api/v1/runs-on-pr',
        apiError(403, 'forbidden', 'you do not have admin rights on octo/app in GitHub'),
      );
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    fireEvent.click(
      await within(p).findByRole('button', { name: 'Open the pull request' }),
    );
    expect(
      await within(p).findByText(/Could not open the pull request\..*admin rights/),
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        within(p).getByRole<HTMLButtonElement>('button', {
          name: 'Open the pull request',
        }).disabled,
      ).toBe(false),
    );
  });

  // CRSP640: the grant is read before the press; a missing workflows permission is said first.
  const grantOf = (ready: boolean) => ({
    ready,
    next: ready ? undefined : 'ask',
    missing: ready ? [] : ['workflows_write'],
    steps: [
      { id: 'ask', done: ready, permissions: ready ? [] : ['workflows_write'] },
      { id: 'accept', done: ready, permissions: ready ? [] : ['workflows_write'] },
    ],
  });

  it('Open the pull request is off with its reason and the grant guide when workflows write is missing', async () => {
    const api = world()
      .on('GET', '/api/v1/runs-on-pr', { items: [change] })
      .on('GET', '/api/v1/github/grant', grantOf(false));
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    expect(
      await within(p).findByText(/crsp needs permission to change workflow files\. Give/),
    ).toBeTruthy();
    expect(
      within(p).getByRole<HTMLButtonElement>('button', { name: 'Open the pull request' })
        .disabled,
    ).toBe(true);
    expect(
      api.calls.find((c) => c.path === '/api/v1/github/grant')?.query.get('permissions'),
    ).toBe('workflows_write,contents_write,pull_requests_write');
    expect(api.count('POST', '/api/v1/runs-on-pr')).toBe(0);
  });

  it('after the grant it opens the pull request', async () => {
    const api = world()
      .on('GET', '/api/v1/runs-on-pr', { items: [change] })
      .on('GET', '/api/v1/github/grant', grantOf(true))
      .on('POST', '/api/v1/runs-on-pr', { items: [opened] });
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    const open = await within(p).findByRole<HTMLButtonElement>('button', {
      name: 'Open the pull request',
    });
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/github/grant')).toBeGreaterThan(0),
    );
    fireEvent.click(open);
    expect(await within(p).findByText('Pull request opened on octo/app.')).toBeTruthy();
    expect(within(p).queryByText(/needs permission to change workflow files/)).toBeNull();
  });

  it('a needs_permission answer after the press shows the guide, not a raw error', async () => {
    const api = world()
      .on('GET', '/api/v1/runs-on-pr', { items: [change] })
      .on('GET', '/api/v1/github/grant', grantOf(true))
      .on(
        'POST',
        '/api/v1/runs-on-pr',
        apiError(409, 'needs_permission', 'The GitHub App needs an optional permission'),
      );
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    fireEvent.click(
      await within(p).findByRole('button', { name: 'Open the pull request' }),
    );
    expect(
      await within(p).findByText(/crsp needs permission to change workflow files\. Give/),
    ).toBeTruthy();
    expect(within(p).queryByText(/Could not open the pull request\./)).toBeNull();
  });

  // CRSP707: copy mode is a choice the owner makes here, never a silent "not yours" with a green Done.
  const copyChange = { ...change, mode: 'copy' };
  const needsMode = {
    repository_id: 7,
    full_name: 'octo/app',
    state: 'needs_mode',
    message:
      'This repository is set to show the change to copy by hand. Choose the pull request first.',
  };

  it('copy mode: shows the diff to copy, says so, and offers the pull request instead of opening', async () => {
    const api = world().on('GET', '/api/v1/runs-on-pr', { items: [copyChange] });
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    expect(
      await within(p).findByLabelText(
        /Change to copy in octo\/app: \.github\/workflows\/ci\.yml/,
      ),
    ).toBeTruthy();
    expect(
      within(p).getByText(
        /shows the change to copy, so Switch all opens no pull request/,
      ),
    ).toBeTruthy();
    expect(within(p).queryByRole('button', { name: 'Open the pull request' })).toBeNull();
    expect(
      within(p).getByRole('radio', { name: 'Show the change to copy' }),
    ).toBeTruthy();
  });

  it('choosing the pull request saves the mode and lets the pull request open', async () => {
    const api = world()
      .on('GET', '/api/v1/runs-on-pr', { items: [copyChange] })
      .on('PUT', '/api/v1/repositories/:id/runs-on-change', repository({ pool_on: true }))
      .on('POST', '/api/v1/runs-on-pr', { items: [opened] });
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    fireEvent.click(await within(p).findByRole('radio', { name: 'Open a pull request' }));
    fireEvent.click(
      await within(p).findByRole('button', { name: 'Open the pull request' }),
    );
    expect(await within(p).findByText('Pull request opened on octo/app.')).toBeTruthy();
    const put = api.calls.find((c) => c.method === 'PUT');
    expect(put?.path).toBe('/api/v1/repositories/7/runs-on-change');
    expect(put?.body).toEqual({ runs_on_change: 'pr' });
  });

  it('Switch all with copy repositories says how many and chooses the pull request for them first', async () => {
    const two = { ...copyChange, repository_id: 8, full_name: 'octo/lib' };
    const api = world()
      .on('GET', '/api/v1/runs-on-pr', { items: [change, copyChange, two] })
      .on(
        'PUT',
        '/api/v1/repositories/:id/runs-on-change',
        repository({ pool_on: true }),
      );
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    expect(
      await within(p).findByText(/2 of 3 repositories show the change to copy/),
    ).toBeTruthy();
    fireEvent.click(
      within(p).getByRole('button', {
        name: 'Choose the pull request for 2 repositories',
      }),
    );
    await waitFor(() =>
      expect(api.calls.filter((c) => c.method === 'PUT').length).toBe(2),
    );
    await waitFor(() =>
      expect(within(p).queryByText(/repositories show the change to copy/)).toBeNull(),
    );
    expect(
      within(p).getByRole('button', { name: 'Open the pull requests' }),
    ).toBeTruthy();
  });

  it('a needs_mode result is Needs you with the real words, never Done or "not yours"', async () => {
    const api = world()
      .on('GET', '/api/v1/runs-on-pr', { items: [change] })
      .on('POST', '/api/v1/runs-on-pr', { items: [needsMode] });
    renderApp(api, '/pool/repositories');
    const p = await pane();
    fireEvent.click(
      within(p).getByRole('button', { name: 'Switch all to crsp runners' }),
    );
    fireEvent.click(
      await within(p).findByRole('button', { name: 'Open the pull request' }),
    );
    const words = await within(p).findByText(/Choose the pull request first\./);
    expect(words.closest('[data-tone]')?.getAttribute('data-tone')).toBe('needs-you');
    expect(within(p).queryByText(/is not yours/)).toBeNull();
  });

  it('is disabled for a viewer and says why (UX-38)', async () => {
    renderApp(world(signedIn(viewer)), '/pool/repositories');
    const p = await pane();
    expect(
      within(p).getByRole<HTMLButtonElement>('button', {
        name: 'Switch all to crsp runners',
      }).disabled,
    ).toBe(true);
  });
});
