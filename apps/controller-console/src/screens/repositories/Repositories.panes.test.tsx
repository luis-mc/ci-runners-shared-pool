// CRSP162 (CORE-1..7, UX-4, UX-8, UX-12, UX-17): every part of the repository screens sits in a pane, each screen
// has one primary, the failed state keeps its h1, and the detail page has one Save.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  apiError,
  renderApp,
  repository,
  signedIn,
  type MockApi,
} from '../../testing/mock';

afterEach(cleanup);

const list = (api: MockApi, items = [repository()]) =>
  api.on('GET', '/api/v1/github/repositories', { items, stale: { stale: false } });

const primaries = () =>
  [...document.querySelectorAll<HTMLElement>('[data-kind="primary"]')].map(
    (b) => b.textContent,
  );

/** The repository page draws its title while it loads (RES21 B18): wait for the data, not for the title. */
async function repoHeading(name: string) {
  const heading = await screen.findByRole('heading', { level: 1, name });
  await waitFor(() => expect(screen.queryByText(/Loading the repository/)).toBeNull());
  return heading;
}

describe('Repositories list in a pane', () => {
  it('keeps the pane when the controller fails (UX-28)', async () => {
    renderApp(
      signedIn().on(
        'GET',
        '/api/v1/github/repositories',
        apiError(500, 'internal', 'down'),
      ),
      '/pool/repositories',
    );
    expect(await screen.findByText(/Could not load repositories/)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Repositories' })).toBeTruthy();
  });
});

describe('Repository detail in panes', () => {
  const detail = (r = repository()) =>
    list(signedIn(), [r]).on('GET', '/api/v1/repositories/:id', r);

  it('keeps the h1 when the repository cannot be loaded (UX-17)', async () => {
    renderApp(list(signedIn(), []), '/pool/repositories/octo/app');
    expect(await screen.findByText(/Could not load the repository/)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'app' })).toBeTruthy();
  });

  /** LOOK429, LOOK456 (D726, D816): the form is on the Settings tab. */
  const policyTab = '/pool/repositories/octo/app?tab=settings';
  /** A number is set on the keypad of its field: the first key replaces the value, Done closes it. */
  async function typeNumber(field: RegExp, keys: string[]) {
    fireEvent.click(await screen.findByRole('button', { name: field }));
    const dialog = await screen.findByRole('dialog');
    for (const k of keys)
      fireEvent.click(within(dialog).getByRole('button', { name: k }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  }

  it('puts Now on Overview, the facts on About, the facts of how jobs run and the pool pointer on the Settings tab in panes', async () => {
    // LOOK429, LOOK456 (D726, D737, D776 to D781, D816): Overview holds Now and the setup steps (no Topics); About holds Facts;
    // Settings holds the two overrides, the facts of how the jobs run and the pointer to the pool's Where jobs run. No Hosted
    // fallback and no Extra packages pane.
    renderApp(detail(), '/pool/repositories/octo/app');
    await repoHeading('app');
    expect(screen.getByRole('heading', { level: 2, name: 'Now' })).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: 'Topics' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'About' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Facts' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    for (const t of [
      'Which jobs and how many',
      'How the jobs run',
      'When no crsp machine can take these jobs',
    ])
      expect(await screen.findByRole('heading', { level: 2, name: t })).toBeTruthy();
    for (const t of ['Hosted fallback', 'Extra packages', 'How its jobs are routed'])
      expect(screen.queryByRole('heading', { level: 2, name: t })).toBeNull();
  });

  it('has one Save and one primary (UX-4, UX-24)', async () => {
    renderApp(detail(), policyTab);
    await repoHeading('app');
    expect(await screen.findAllByRole('button', { name: /^Save/ })).toHaveLength(1);
    // The action bar holds the one primary: Save (UX-4, UX-71).
    expect(primaries()).toEqual(['Save']);
  });

  it('keeps Save the one primary also once the pool is on, in the action bar', async () => {
    renderApp(detail(repository({ pool_on: true })), policyTab);
    await repoHeading('app');
    const bar = await screen.findByRole('region', { name: 'Actions' });
    expect(primaries()).toEqual(['Save']);
    expect(within(bar).getByRole('button', { name: 'Save' })).toBeTruthy();
    expect(within(bar).getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('saves both overrides with one Save, one request, asking nothing (D737, D776 to D781)', async () => {
    const r = repository();
    const a = detail(r).on('PATCH', '/api/v1/repositories/:id/policy', r.policy);
    renderApp(a, policyTab);
    await repoHeading('app');
    await typeNumber(/^Maximum parallel jobs/, ['4']);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Override' }))[1]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Override priority' }));
    await typeNumber(/^Priority/, ['2', '0']);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(a.count('PATCH', '/api/v1/repositories/7/policy')).toBe(1),
    );
    // Forks, the hosted fallback and the extra packages are not on the page: no question, no second request.
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(a.calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
    const sent = a.calls.find((c) => c.method === 'PATCH')?.body as Record<
      string,
      unknown
    >;
    expect(sent['max_parallel_jobs']).toBe(4);
    expect(sent['priority']).toBe(20);
    expect(sent['confirm_fork_risk']).toBeUndefined();
    expect(sent['confirm_fallback_cost']).toBeUndefined();
  });

  it('disables Save with its reason while clean, and counts the unsaved changes', async () => {
    const a = detail();
    renderApp(a, policyTab);
    await repoHeading('app');
    const save = await screen.findByRole<HTMLButtonElement>('button', { name: 'Save' });
    expect(save.disabled).toBe(true);
    expect(screen.getByText('Nothing has changed yet.')).toBeTruthy();
    await typeNumber(/^Maximum parallel jobs/, ['5']);
    expect(await screen.findByText('Unsaved changes (1)')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(
      false,
    );
    expect(
      a.calls.filter((c) => c.method === 'PATCH' || c.method === 'PUT'),
    ).toHaveLength(0);
  });
});

describe('Turn on the pool in panes', () => {
  const wizard = (items: ReturnType<typeof repository>[]) => list(signedIn(), items);

  it('puts the choice in a pane with the choosing buttons and one primary', async () => {
    renderApp(wizard([repository()]), '/pool/repositories/turn-on');
    const pane = (
      await screen.findByRole('heading', { level: 2, name: /Repositories to turn on/ })
    ).closest('.ds-pane') as HTMLElement;
    expect(
      within(pane).getByRole('table', { name: 'Repositories to turn on' }),
    ).toBeTruthy();
    expect(within(pane).getByRole('button', { name: 'Select all 1' })).toBeTruthy();
    expect(within(pane).getByRole('button', { name: 'Clear' })).toBeTruthy();
    expect(primaries()).toEqual(['Next']);
  });

  it('names the admin rights as the next action when every repository is blocked', async () => {
    renderApp(
      wizard([repository({ user_is_github_admin: false })]),
      '/pool/repositories/turn-on',
    );
    expect(
      await screen.findByText(
        /No repository is free for you to turn on. One needs admin rights/,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a repository' })).toBeTruthy();
    expect(primaries()).toEqual(['Next']);
  });

  it('never says admin rights are missing when the flag was not read (OPS15)', async () => {
    renderApp(
      wizard([repository({ user_is_github_admin: false, user_admin_known: false })]),
      '/pool/repositories/turn-on',
    );
    expect(
      await screen.findByRole('table', { name: 'Repositories to turn on' }),
    ).toBeTruthy();
    expect(screen.queryByText(/admin rights/)).toBeNull();
    expect(screen.queryByText(/No repository is free for you/)).toBeNull();
  });

  it('names the setting as the next action when only public repositories are left and they are off', async () => {
    renderApp(
      wizard([repository({ visibility: 'public' })]).on(
        'GET',
        '/api/v1/settings/public-repositories',
        { enabled: false, public_on_pool: 0 },
      ),
      '/pool/repositories/turn-on',
    );
    expect(await screen.findByText(/the ones left are public/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open the setting' })).toBeTruthy();
  });

  it('says the App must be installed when nothing is waiting', async () => {
    renderApp(wizard([]), '/pool/repositories/turn-on');
    expect(await screen.findByText(/No repository is waiting/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a repository' })).toBeTruthy();
  });
});
