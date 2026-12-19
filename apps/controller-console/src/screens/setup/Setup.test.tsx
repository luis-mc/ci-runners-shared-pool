// R5.14, R5.15, R5.16: the setup page. Without a setup link it says how to get one. With one it shows the three
// first-run wizards in order; a later one is greyed until the one before it is done. The checklist stays reachable
// from the banner slot until all three are done.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { apiError, machine, renderApp, signedIn } from '../../testing/mock';
import { messageFor } from './Setup';
import { FIRST_RUN_WORDS as FR } from './firstRunWords';

afterEach(cleanup);

const state = (over: object = {}) => ({
  has_app: false,
  has_owner: false,
  setup_link_redeemed: false,
  steps: { connect_github: 'todo', first_machine: 'todo', first_repository: 'todo' },
  ...over,
});

describe('Setup page', () => {
  it('without a setup link says how to get one and offers nothing else (R5.14)', async () => {
    const api = signedIn().on('GET', '/api/v1/setup', state());
    renderApp(api, '/setup?wizard=1');
    expect(
      await screen.findByText(
        /choose Open in the tray menu of the controller.s machine\./,
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  });

  it('redeems the setup link once and shows the first wizard (R5.14, R5.15)', async () => {
    const api = signedIn()
      .on('POST', '/api/v1/setup/redeem', state({ setup_link_redeemed: true }))
      .on('GET', '/api/v1/setup', state());
    renderApp(api, '/setup?code=one-time');
    expect(await screen.findByRole('group', { name: 'Connect GitHub' })).toBeTruthy();
    expect(api.count('POST', '/api/v1/setup/redeem')).toBe(1);
    expect(
      (api.calls.find((c) => c.method === 'POST')?.body as { code: string }).code,
    ).toBe('one-time');
    // The later lines are locked until the one before is done (UX-5), and say what they wait for (LOOK446).
    expect(screen.getByText('This waits for Connect GitHub.')).toBeTruthy();
    expect(screen.getByText('This waits for Add machines.')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Add a machine' })).toBeNull();
    expect(screen.getByText('Step 1 of 3: Connect GitHub.')).toBeTruthy();
    // D812: Connect GitHub is the one wizard on the page, and its consents sit above it (LOOK416).
    expect(screen.getByText('Before you connect')).toBeTruthy();
  });

  it('says so when the setup link does not work', async () => {
    const api = signedIn()
      .on('POST', '/api/v1/setup/redeem', () =>
        apiError(400, 'bad_request', 'The link ran out.'),
      )
      .on('GET', '/api/v1/setup', state());
    renderApp(api, '/setup?code=old');
    expect(
      await screen.findByText(/The setup link did not work\. The link ran out\./),
    ).toBeTruthy();
  });

  it('says GitHub made the App but crsp could not save it, links to it, and clears the error (R5.3)', async () => {
    const api = signedIn()
      .on('POST', '/api/v1/setup/redeem', state({ setup_link_redeemed: true }))
      .on('GET', '/api/v1/setup', state({ setup_link_redeemed: true }));
    renderApp(
      api,
      '/setup?code=x&error=unavailable&app_url=' +
        encodeURIComponent('https://github.com/apps/crsp-home'),
    );
    expect(
      await screen.findByText(/GitHub made the App, but crsp could not save it/),
    ).toBeTruthy();
    expect(screen.getByText(/Delete GitHub App/)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Open the App on GitHub' }).getAttribute('href'),
    ).toBe('https://github.com/apps/crsp-home');
    await waitFor(() => expect(window.location.search).not.toContain('error='));
  });

  it('offers no link to an address that is not on github.com', async () => {
    const api = signedIn().on(
      'GET',
      '/api/v1/setup',
      state({ setup_link_redeemed: true }),
    );
    renderApp(
      api,
      '/setup?error=unavailable&app_url=' + encodeURIComponent('https://evil.example/x'),
    );
    expect(await screen.findByText(/OS secret store is not available/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Open the App on GitHub' })).toBeNull();
  });

  it('explains that App names are unique across GitHub (R5.3)', async () => {
    const api = signedIn().on(
      'GET',
      '/api/v1/setup',
      state({ setup_link_redeemed: true }),
    );
    renderApp(api, '/setup?wizard=1');
    expect(await screen.findByText(/App names are unique across GitHub/)).toBeTruthy();
  });

  it('shows a checklist of three lines once the App is connected and the user is signed in (D812)', async () => {
    const api = signedIn()
      .on(
        'GET',
        '/api/v1/setup',
        state({
          has_app: true,
          setup_link_redeemed: true,
          steps: {
            connect_github: 'done',
            first_machine: 'todo',
            first_repository: 'todo',
          },
        }),
      )
      .on('GET', '/api/v1/machines', { items: [] });
    renderApp(api, '/setup?wizard=1');
    expect(await screen.findByText('Step 2 of 3: Add machines.')).toBeTruthy();
    expect(screen.getByText('GitHub is connected.', { exact: false })).toBeTruthy();
    // The machine and Turn on lines open the pages the app has; no wizard is embedded (D812).
    expect(screen.queryByRole('group', { name: 'Add a machine' })).toBeNull();
    expect(screen.getByText('This waits for Add machines.')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Turn on a repository' })).toBeTruthy();
    const primaries = screen
      .getAllByRole('button')
      .filter((b) => b.getAttribute('data-kind') === 'primary');
    expect(primaries.map((b) => b.textContent)).toEqual(['Add a machine']);
    fireEvent.click(primaries[0]!);
    // It opens the page the app has: the page of Add a machine, with its own title.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Add a machine' }),
    ).toBeTruthy();
  });

  it('"I only use this PC" is saved and closes Add machines (D814)', async () => {
    let only = false;
    const api = signedIn()
      .on('GET', '/api/v1/setup', () =>
        state({
          has_app: true,
          setup_link_redeemed: true,
          steps: {
            connect_github: 'done',
            first_machine: only ? 'done' : 'todo',
            first_repository: 'todo',
          },
        }),
      )
      .on('POST', '/api/v1/setup/machines-done', () => {
        only = true;
        return {};
      })
      .on('GET', '/api/v1/machines', { items: [] })
      .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } });
    renderApp(api, '/setup?wizard=1');
    fireEvent.click(await screen.findByRole('button', { name: FR.onlyThisPc }));
    expect(await screen.findByText('Step 3 of 3: Turn on a repository.')).toBeTruthy();
    expect(api.count('POST', '/api/v1/setup/machines-done')).toBe(1);
    expect(screen.getByText('A machine is in the pool.')).toBeTruthy();
    const turnOn = screen.getByRole('button', { name: 'Turn on a repository' });
    expect(turnOn.getAttribute('data-kind')).toBe('primary');
  });

  it('lands on Add a machine when GitHub sends the signed-in person back (D813)', async () => {
    const api = signedIn()
      .on(
        'GET',
        '/api/v1/setup',
        state({
          has_app: true,
          has_owner: true,
          setup_link_redeemed: true,
          steps: {
            connect_github: 'done',
            first_machine: 'todo',
            first_repository: 'todo',
          },
        }),
      )
      .on('GET', '/api/v1/machines', { items: [] });
    renderApp(api, '/setup?wizard=1&app=created');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Add a machine' }),
    ).toBeTruthy();
  });

  it('reviews the account step before it goes to GitHub, and says nothing has changed', async () => {
    const api = signedIn()
      .on('POST', '/api/v1/setup/redeem', state({ setup_link_redeemed: true }))
      .on('GET', '/api/v1/setup', state({ setup_link_redeemed: true }));
    renderApp(api, '/setup?code=x');
    fireEvent.click(await screen.findByRole('radio', { name: 'An organization' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Write the organization.')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Organization' }), {
      target: { value: 'acme' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Nothing has changed yet.')).toBeTruthy();
    expect(screen.getByText('acme')).toBeTruthy();
    expect(api.count('POST', '/api/v1/setup/github-app')).toBe(0);
  });
});

// UX-6 guard: every error code the server can put on /setup?error= shows words on the page.
// The codes are read from apps/controller/internal/api/errors.go, so a new code is covered without editing this test.
// Tests run from apps/controller-console (pnpm --filter controller-console) or from the repository root.
const errorsGo = [
  '../controller/internal/api/errors.go',
  'apps/controller/internal/api/errors.go',
]
  .map((p) => resolve(process.cwd(), p))
  .find((p) => existsSync(p));
const serverCodes = [
  ...readFileSync(errorsGo ?? 'apps/controller/internal/api/errors.go', 'utf8').matchAll(
    /^\s*Code\w+\s*=\s*"([a-z_]+)"/gm,
  ),
].flatMap((m) => (m[1] ? [m[1]] : []));

describe('Setup errors (UX-6)', () => {
  it('reads the server error codes', () => {
    expect(serverCodes).toContain('unavailable');
    expect(serverCodes.length).toBeGreaterThan(5);
  });

  it.each(serverCodes)('shows a message for error=%s', async (code) => {
    const api = signedIn().on(
      'GET',
      '/api/v1/setup',
      state({ setup_link_redeemed: true }),
    );
    renderApp(api, '/setup?error=' + code);
    const words = messageFor(code, false);
    expect(words.length).toBeGreaterThan(10);
    expect(await screen.findByText(words)).toBeTruthy();
  });
});

describe('Setup page when every step is done (UX-6)', () => {
  const allDoneState = (over: object = {}) =>
    state({
      has_app: true,
      has_owner: true,
      setup_link_redeemed: true,
      steps: { connect_github: 'done', first_machine: 'done', first_repository: 'done' },
      ...over,
    });

  it('offers one primary, Open the overview, that goes on', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/setup', allDoneState())
      .on('GET', '/api/v1/machines', { items: [machine()] });
    renderApp(api, '/setup?wizard=1');
    const go = await screen.findByRole('button', { name: 'Open the overview' });
    expect(go.getAttribute('data-kind')).toBe('primary');
    expect(go.hasAttribute('data-primary')).toBe(true);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const primaries = screen
      .getAllByRole('button')
      .filter((b) => b.getAttribute('data-kind') === 'primary');
    expect(primaries).toHaveLength(1);
    fireEvent.click(go);
    await waitFor(() => expect(window.location.pathname).toBe('/'));
  });

  it('counts the first repository when any repository has the pool on', async () => {
    const api = signedIn()
      .on(
        'GET',
        '/api/v1/setup',
        allDoneState({
          steps: {
            connect_github: 'done',
            first_machine: 'done',
            first_repository: 'todo',
          },
        }),
      )
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/github/repositories', {
        items: [{ id: 1, full_name: 'octo/home-automation', pool_on: true }],
        stale: { stale: false },
      });
    renderApp(api, '/setup?wizard=1');
    expect(await screen.findByRole('button', { name: 'Open the overview' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Turn on the pool' })).toBeNull();
  });

  it('does not offer the overview while a step is open', async () => {
    const api = signedIn()
      .on(
        'GET',
        '/api/v1/setup',
        allDoneState({
          steps: {
            connect_github: 'done',
            first_machine: 'done',
            first_repository: 'todo',
          },
        }),
      )
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } });
    renderApp(api, '/setup?wizard=1');
    await screen.findByRole('button', { name: 'Turn on a repository' });
    expect(screen.queryByRole('button', { name: 'Open the overview' })).toBeNull();
  });

  it('never sends the owner to a terminal', async () => {
    renderApp(signedIn().on('GET', '/api/v1/setup', state()), '/setup?wizard=1');
    await screen.findByText(/no GitHub App yet/);
    expect(document.body.textContent).not.toMatch(/crsp open|terminal|command line/i);
  });
});

describe('First run guide bar (R5.15, D812)', () => {
  it('stays in the banner slot until all three steps are done', async () => {
    const api = signedIn().on(
      'GET',
      '/api/v1/setup',
      state({
        has_app: true,
        steps: {
          connect_github: 'done',
          first_machine: 'todo',
          first_repository: 'todo',
        },
      }),
    );
    renderApp(api, '/');
    expect(
      await screen.findByText('First run: step 2 of 3, add a machine.'),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Add a machine' }).getAttribute('href'),
    ).toBe('/pool/machines/add');
    expect(
      screen.getByRole('link', { name: 'Open the checklist' }).getAttribute('href'),
    ).toBe('/setup?wizard=1');
  });

  it('is gone when every wizard is done', async () => {
    renderApp(signedIn(), '/');
    // CRSP738: the first page is the CRSP overview (it was Now).
    await screen.findByRole('heading', { name: 'CRSP' });
    await waitFor(() =>
      expect(screen.queryByText(/First run is not finished\./)).toBeNull(),
    );
  });

  describe('the Add machines line when a machine is in the pool (machines R5.1)', () => {
    const done = () =>
      state({
        has_app: true,
        has_owner: true,
        setup_link_redeemed: true,
        steps: {
          connect_github: 'done',
          first_machine: 'done',
          first_repository: 'todo',
        },
      });

    it('says the step is done when the machine in the pool is not this PC', async () => {
      const api = signedIn()
        .on('GET', '/api/v1/setup', done())
        .on('GET', '/api/v1/machines', { items: [machine()] });
      renderApp(api, '/setup?wizard=1');
      expect(await screen.findByText('A machine is in the pool.')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Add another machine' })).toBeNull();
    });
  });
});

// LOOK446: the header line of the checklist and the words of the guide bar.
describe('First run words', () => {
  it('says the step, the whole count and the line', () => {
    expect(FR.stepOf(1, FR.stepNames[0])).toBe('Step 1 of 3: Connect GitHub.');
    expect(FR.stepOf(3, FR.stepNames[2])).toBe('Step 3 of 3: Turn on a repository.');
    expect(FR.allDone).toBe('All 3 steps are done. Your pool is ready.');
    expect(FR.guide(2, FR.guideMachine)).toBe('First run: step 2 of 3, add a machine.');
  });
});
