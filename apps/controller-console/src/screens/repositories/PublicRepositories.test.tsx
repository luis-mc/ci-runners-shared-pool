// CRSP131, CRSP767: the setting "Public repositories" (now a row of the Pool pane on Pool configuration), the active-types line,
// the Visibility column, greyed public rows and the Problem of a public repository on the pool while it is off.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MockApi, renderApp, repository, signedIn } from '../../testing/mock';

afterEach(cleanup);

const setting = (api: MockApi, enabled: boolean, publicOnPool = 0): MockApi =>
  api.on('GET', '/api/v1/settings/public-repositories', {
    enabled,
    public_on_pool: publicOnPool,
  });

const priv = repository({ id: 7, full_name: 'octo/app', name: 'app' });
const pub = repository({
  id: 8,
  full_name: 'octo/site',
  name: 'site',
  visibility: 'public',
});
const list = (api: MockApi, items = [priv, pub]): MockApi =>
  api.on('GET', '/api/v1/github/repositories', { items, stale: { stale: false } });

describe('Enable for public repositories (settings)', () => {
  it('is off by default and turning it on asks first with the impact in plain words', async () => {
    const api = setting(signedIn(), false).on(
      'PUT',
      '/api/v1/settings/public-repositories',
      { enabled: true, public_on_pool: 0, stopped: 0 },
    );
    renderApp(api, '/pool/configuration');
    const sw = await screen.findByRole('switch', {
      name: 'Public repositories',
    });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    // The switch is busy (disabled) until the setting has loaded.
    await waitFor(() => expect((sw as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(sw);
    const dialog = await screen.findByRole('dialog', { name: 'Are you sure?' });
    expect(
      within(dialog).getByText('Anyone can open a pull request on a public repository.'),
    ).toBeTruthy();
    expect(
      within(dialog).getByText('A self-hosted runner runs that code on your machines.'),
    ).toBeTruthy();
    expect(within(dialog).getByText('Jobs from forks stay refused.')).toBeTruthy();
    expect(
      within(dialog).getByText(
        'Secrets, caches and files on the machine could be reached.',
      ),
    ).toBeTruthy();
    expect(
      within(dialog).getByText('Keeping your repositories private is safer.'),
    ).toBeTruthy();
    expect(api.count('PUT', '/api/v1/settings/public-repositories')).toBe(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Turn on' }));
    await waitFor(() =>
      expect(api.count('PUT', '/api/v1/settings/public-repositories')).toBe(1),
    );
    expect(api.calls.find((c) => c.method === 'PUT')?.body).toEqual({ enabled: true });
  });

  it('cancel changes nothing', async () => {
    const api = setting(signedIn(), false);
    renderApp(api, '/pool/configuration');
    fireEvent.click(await screen.findByRole('switch', { name: 'Public repositories' }));
    const dialog = await screen.findByRole('dialog', { name: 'Are you sure?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.count('PUT', '/api/v1/settings/public-repositories')).toBe(0);
  });

  it('turning it off names how many repositories have their pool switched off', async () => {
    const api = setting(signedIn(), true, 3).on(
      'PUT',
      '/api/v1/settings/public-repositories',
      { enabled: false, public_on_pool: 0, stopped: 3 },
    );
    renderApp(api, '/pool/configuration');
    const sw = await screen.findByRole('switch', {
      name: 'Public repositories',
    });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    const dialog = await screen.findByRole('dialog', { name: 'Are you sure?' });
    expect(
      within(dialog).getByText(/3 public repositories use the pool now/),
    ).toBeTruthy();
    expect(within(dialog).getByText(/drained and removed/)).toBeTruthy();
    expect(within(dialog).getByText(/The settings are kept/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Turn off' }));
    expect(
      await screen.findByText(/switched off for 3 public repositories/),
    ).toBeTruthy();
    expect(api.calls.find((c) => c.method === 'PUT')?.body).toEqual({ enabled: false });
  });

  it('is locked with the reason for a user who is not the owner', async () => {
    const api = setting(
      signedIn({ id: 2, login: 'vic', role: 'viewer', added_at: 'x' }),
      false,
    );
    renderApp(api, '/pool/configuration');
    const sw = await screen.findByRole<HTMLButtonElement>('switch', {
      name: 'Public repositories',
    });
    expect(sw.disabled).toBe(true);
  });
});

describe('Repositories: public repositories on the Pool setup page', () => {
  it('does not list a public repository while the setting is off and offers the setting (UX-8)', async () => {
    renderApp(list(setting(signedIn(), false)), '/pool/repositories');
    expect(await screen.findByRole('checkbox', { name: 'octo/app' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'octo/site' })).toBeNull();
    expect(
      screen.getByText(
        /1 public repository is not listed: the pool serves private repositories only\./,
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open the setting' }));
  });

  it('lists a public repository like any other while the setting is on', async () => {
    renderApp(list(setting(signedIn(), true), [priv, pub]), '/pool/repositories');
    const site = await screen.findByRole<HTMLInputElement>('checkbox', {
      name: 'octo/site',
    });
    expect(site.disabled).toBe(false);
    expect(screen.queryByText(/not listed/)).toBeNull();
  });
});

describe('Repositories: the problem of a public repository', () => {
  it('shows the Problem of a public repository on the pool while off, with its two actions', async () => {
    const problem = {
      code: 'public_pool_on_while_off' as const,
      text: 'This public repository still uses the pool, but public repositories are off.',
      actions: [
        {
          id: 'turn_on_public_repositories' as const,
          label: 'Turn on public repositories',
        },
        { id: 'turn_off_pool' as const, label: 'Turn off the pool' },
      ],
    };
    const bad = { ...pub, pool_on: true, problem };
    const api = setting(signedIn(), false).on('GET', '/api/v1/repositories/:id', bad);
    renderApp(list(api, [priv, bad]), '/pool/repositories/octo/site');
    // The page may show another alert while it loads: take the one that carries the problem.
    const alert = (await screen.findByText(problem.text)).closest<HTMLElement>(
      '[role="alert"]',
    )!;
    expect(within(alert).getByText(problem.text)).toBeTruthy();
    expect(
      within(alert).getByRole('button', { name: 'Turn on public repositories' }),
    ).toBeTruthy();
    expect(within(alert).getByRole('button', { name: 'Turn off the pool' })).toBeTruthy();
    fireEvent.click(
      within(alert).getByRole('button', { name: 'Turn on public repositories' }),
    );
    expect(await screen.findByRole('dialog', { name: 'Are you sure?' })).toBeTruthy();
  });
});

describe('Repositories: the organization policy problem (CRSP614)', () => {
  it('shows a blocked organization with one next action that opens GitHub', async () => {
    const problem = {
      code: 'org_blocks_self_hosted' as const,
      text: 'octo does not let octo/app run jobs, so crsp cannot serve it.',
      actions: [
        {
          id: 'open_org_actions_settings' as const,
          label: "Open the organization's Actions settings",
          url: 'https://git.example.test/organizations/octo/settings/actions',
        },
      ],
    };
    const bad = { ...priv, pool_on: true, problem };
    const api = setting(signedIn(), true).on('GET', '/api/v1/repositories/:id', bad);
    renderApp(list(api, [bad]), '/pool/repositories/octo/app');
    // The page may show another alert while it loads: take the one that carries the problem.
    const alert = (await screen.findByText(problem.text)).closest<HTMLElement>(
      '[role="alert"]',
    )!;
    expect(within(alert).getByText(problem.text)).toBeTruthy();
    const open = within(alert).getByRole('button', {
      name: "Open the organization's Actions settings",
    });
    expect(open.getAttribute('href')).toBe(
      'https://git.example.test/organizations/octo/settings/actions',
    );
  });

  it('shows a runner group that is not open with Repair the pool', async () => {
    const problem = {
      code: 'runner_group_not_granted' as const,
      text: 'The runner group crsp of octo is not open to octo/app, so its jobs wait for a runner.',
      actions: [{ id: 'repair_pool' as const, label: 'Repair the pool' }],
    };
    const bad = { ...priv, pool_on: true, problem };
    const api = setting(signedIn(), true).on('GET', '/api/v1/repositories/:id', bad);
    renderApp(list(api, [bad]), '/pool/repositories/octo/app');
    // The page may show another alert while it loads: take the one that carries the problem.
    const alert = (await screen.findByText(problem.text)).closest<HTMLElement>(
      '[role="alert"]',
    )!;
    expect(within(alert).getByText(problem.text)).toBeTruthy();
    expect(within(alert).getByRole('button', { name: 'Repair the pool' })).toBeTruthy();
  });
});

describe('Turn on the pool and Add runners while public repositories are off', () => {
  it('Turn on the pool does not list a public repository and says why, with a link', async () => {
    renderApp(list(setting(signedIn(), false)), '/pool/repositories/turn-on');
    expect(await screen.findByText(/1 public repository is not listed/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open the setting' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Select octo/app' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Select octo/site' })).toBeNull();
  });

  it('Add runners names no repository, so the server refuses a public one while off (D31)', async () => {
    const onPool = { ...pub, pool_on: true };
    renderApp(list(setting(signedIn(), false), [onPool]), '/pool/runners/add');
    await screen.findByRole('textbox', { name: /Labels/ });
    expect(screen.queryByRole('radio', { name: /octo\/site/ })).toBeNull();
  });
});
