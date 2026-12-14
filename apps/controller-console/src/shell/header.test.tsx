// LOOK176, CRSP767: the header and the Pool tabs per layout.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../testing/mock';

afterEach(cleanup);

const update = {
  state: 'up_to_date',
  current: '1.4.0',
  available: null,
  required: false,
  policy: 'automatic_when_idle',
  window: null,
  next_check_at: null,
  installed_at: null,
  failures: null,
  waiting_for_jobs: false,
  notes: null,
  updated: null,
};

const api = () =>
  signedIn()
    .on('GET', '/api/v1/update/status', update)
    .on('GET', '/api/v1/machines', {
      items: [machine({ id: 'm1' }), machine({ id: 'm2', state: 'draining' })],
    })
    // CRSP738: the Pool pages read the live lists of runs and jobs.
    .on('GET', '/api/v1/runs', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [] })
    .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } });

// CRSP767: the header is the prototype's: the brand, Commands and the version link. The pool status, the update line and
// Needs you moved to the overview (its title line and its panes).
describe('header', () => {
  it('names the product CRSP only, then the version, the person and Commands, and no status line', async () => {
    renderApp(api(), '/');
    await screen.findByRole('heading', { level: 1, name: 'CRSP' });
    const header = document.querySelector('header.ds-header') as HTMLElement;
    // CRSP792 (owner rule A, 09 Dec; a spec change, not a loosening): the header names the product CRSP only. The long
    // name is the logo's accessible name and never visible text beside it.
    const logo = within(header).getByRole('img', { name: 'CI Runners Shared Pool' });
    // LOOK261 (D442): the mark is CSS (`topbar-logos.css`); its only letters are CRSP.
    expect(logo.textContent?.replace(/[^A-Za-z]/g, '')).toBe('CRSP');
    expect(within(header).queryByText('CI Runners Shared Pool')).toBeNull();
    expect(header.textContent).not.toMatch(/CI Runners Shared Pool/i);
    const commands = within(header).getByRole('button', { name: /Commands/ });
    const version = await within(header).findByRole('link', { name: 'v1.4.0' });
    expect(version.getAttribute('href')).toBe('/settings/updates');
    // D466 (owner, 09 Dec, LOOK258; replaces CRSP792's rule B, which put the controls left in the order version, person,
    // Commands): the controls sit right as one box, version first, the account LAST. Their painted order and the box's
    // right edge are asserted in the browser (`e2e/tests/web-console/topbar.spec.ts`); here the DOM: the version and the
    // account share the login span, version first, and Commands is in the controls group after the product and state.
    const user = within(header).getByRole('button', { name: /octo/ });
    const follows = (a: Element, b: Element) =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(follows(version, user)).toBe(true);
    expect(version.parentElement).toBe(user.closest('.ds-header__login'));
    const product = header.querySelector('.ds-header__product') as HTMLElement;
    expect(follows(product, commands)).toBe(true);
    expect(commands.closest('.ds-header__group')).not.toBe(
      product.closest('.ds-header__group'),
    );
    // The account is a button with a person icon and the GitHub sign-in dot (`data-github`), and no role text.
    expect(user.querySelector('svg[data-icon="person"]')).not.toBeNull();
    expect(user.querySelector('.ds-usermenu__dot')?.getAttribute('data-github')).toBe(
      'active',
    );
    expect(within(header).getByRole('img', { name: 'Signed in to GitHub' })).toBeTruthy();
    for (const gone of [/machines? online/, /up to date/, /live updates/, /Needs you/])
      expect(within(header).queryByText(gone)).toBeNull();
  });

  // CRSP772 (D424): one header row (version, the person's menu, Commands; no role beside the login) and no footer.
  it('is one row with no role beside the login, and the frame has no footer', async () => {
    renderApp(api(), '/');
    await screen.findByRole('heading', { level: 1, name: 'CRSP' });
    const header = document.querySelector('header.ds-header') as HTMLElement;
    expect(header.querySelector('.ds-header__role')).toBeNull();
    expect(document.querySelector('.ds-keyhints')).toBeNull();
    expect(screen.queryByRole('contentinfo', { name: 'Keys' })).toBeNull();
    expect(screen.queryByText(/^Data as of/)).toBeNull();
  });

  it('draws no command line under the title', async () => {
    renderApp(api(), '/');
    await screen.findByRole('heading', { level: 1, name: 'CRSP' });
    expect(screen.queryByText(/^crsp /)).toBeNull();
  });
});

// CRSP738: the Pool tab row (Now, History, the layout's visual, Machines) is gone. Today each Pool page (Runs, Jobs,
// Repositories) has a Live and History switch ("Show"), and Runs has a "View" switch that names the layout's visual.
describe('Pool pages', () => {
  it('LOOK352: Radar draws the Pool tab row too, and only Pool is current', async () => {
    renderApp(api(), '/pool/board', { layout: 'radar' });
    const tabs = await screen.findByRole('tablist', { name: 'Pool sections' });
    expect(within(tabs).getAllByRole('tab')).toHaveLength(6);
    const areas = screen.getByRole('navigation', { name: 'Areas' });
    const lit = within(areas)
      .getAllByRole('link')
      .filter((l) => l.getAttribute('aria-current') === 'page')
      .map((l) => l.textContent);
    expect(lit).toHaveLength(1);
    expect(lit[0]).toContain('Pool');
  });

  it.each(['/pool/timeline', '/pool/board', '/pool/radar', '/pool/map', '/pool/history'])(
    '%s opens its page with the Pool tab row',
    async (at) => {
      renderApp(api(), at, { layout: 'current' });
      const tabs = await screen.findByRole('tablist', { name: 'Pool sections' });
      expect(within(tabs).getAllByRole('tab')).toHaveLength(6);
    },
  );

  // LOOK348 (D534): the live Repositories page has no Live / History tab row; it is the one live list.
  it('/repositories opens the live repositories page and has no Live / History tab row', async () => {
    renderApp(api(), '/repositories', { layout: 'current' });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Repositories' }),
    ).toBeTruthy();
    expect(screen.queryByRole('tablist', { name: 'Repositories sections' })).toBeNull();
    // The Pool tab row names a History page (LOOK350); the Live tab is gone.
    expect(screen.queryByRole('tab', { name: 'Live' })).toBeNull();
  });

  it('opens Queue analysis at /analytics/queue', async () => {
    renderApp(api(), '/analytics/queue');
    expect(await screen.findByRole('heading', { name: 'Queue analysis' })).toBeTruthy();
  });
});
