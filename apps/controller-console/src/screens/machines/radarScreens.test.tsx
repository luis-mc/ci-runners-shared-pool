// CRSP508: the machine pages under the Radar layout hand their data and their own parts to the layout's template, and
// Terminal draws the same pages with no template.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const radar = {
  layout: 'radar',
  theme: 'radar-default',
  mode: 'dark',
  textSize: 100,
  graphs: 'blocks',
};

describe('Machine under Radar', () => {
  it('puts the sections beside the machine orbit and keeps the action and the edit bar', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/me/preferences', radar)
      .on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/setup/machines/m1');
    await waitFor(() =>
      expect(container.querySelector('.rdr-split--machine')).not.toBeNull(),
    );
    const split = container.querySelector('.rdr-split--machine') as HTMLElement;
    const sections = split.querySelector('.rdr-sections') as HTMLElement;
    expect(within(sections).getByRole('heading', { name: 'Facts' })).toBeTruthy();
    expect(
      within(sections).getByRole('heading', { name: 'Budget and slots' }),
    ).toBeTruthy();
    expect(container.querySelector('.rdr-stopbar')?.textContent).toContain(
      'Stop new jobs',
    );
    await waitFor(() =>
      expect(split.querySelectorAll('.rdr-jump li').length).toBeGreaterThanOrEqual(6),
    );
    expect(screen.getByText('Nothing has changed yet.')).toBeTruthy();
  });

  it('draws the plain page in Terminal', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/setup/machines/m1');
    await screen.findByRole('button', { name: 'Stop new jobs' });
    expect(container.querySelector('.rdr-split--machine')).toBeNull();
  });
});

describe('Add a machine under Radar', () => {
  const addApi = () =>
    signedIn()
      .on('GET', '/api/v1/machines', { items: [] })
      .on('GET', '/api/v1/install-command', {
        controller_address: 'c',
        agent_port: 8461,
        cert_sha256: 'ab',
        items: [
          { os: 'linux', command: 'sudo crsp agent install --join-code <join code>' },
        ],
      });

  it('puts the wizard in the left column and keeps its own steps', async () => {
    const { container } = renderApp(
      addApi().on('GET', '/api/v1/me/preferences', radar),
      '/setup/machines/add',
    );
    await waitFor(() => expect(container.querySelector('.rdr-split')).not.toBeNull());
    const split = container.querySelector('.rdr-split') as HTMLElement;
    expect(await within(split).findByRole('radio', { name: 'Linux' })).toBeTruthy();
    expect(
      split.querySelector(
        '.rdr-split__main .ds-wizard, .rdr-split__main [role="radiogroup"]',
      ),
    ).not.toBeNull();
  });

  it('draws the plain page in Terminal', async () => {
    const { container } = renderApp(addApi(), '/setup/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    expect(container.querySelector('.rdr-split')).toBeNull();
  });
});

describe('Machines under Radar', () => {
  it('puts the list beside the map and keeps the console parts', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/me/preferences', radar)
      .on('GET', '/api/v1/machines', { items: [machine()] });
    const { container } = renderApp(api, '/setup/machines');
    await waitFor(() => expect(container.querySelector('.rdr-split')).not.toBeNull());
    const split = container.querySelector('.rdr-split') as HTMLElement;
    expect(within(split).getByRole('table', { name: 'Machines' })).toBeTruthy();
    expect(screen.getByText('Add a machine')).toBeTruthy();
    expect(split.querySelector('svg.rdr-svg .rdr-body')).not.toBeNull();
    // the pool size link is a column of the list (CRSP541), so no card is drawn again
    expect(screen.queryByRole('region', { name: 'build-1: pool size' })).toBeNull();
    expect(within(split).getByText('Change the pool size')).toBeTruthy();
  });

  it('draws the plain page in Terminal', async () => {
    const api = signedIn().on('GET', '/api/v1/machines', { items: [machine()] });
    const { container } = renderApp(api, '/setup/machines');
    await screen.findByRole('table', { name: 'Machines' });
    expect(container.querySelector('.rdr-split')).toBeNull();
  });
});

describe('Runner under Radar', () => {
  it('draws the runner page with the health sections folded under the boards', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/me/preferences', radar)
      .on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/pool/machines/m1');
    await waitFor(() => expect(container.querySelector('.radar-top')).not.toBeNull());
    // the machine's own sections stay the console's parts, inside the page's disclosure
    expect(
      await screen.findByRole('heading', { level: 1, name: 'build-1' }),
    ).toBeTruthy();
    expect(container.querySelector('details')).not.toBeNull();
  });

  it('draws the plain page in Terminal', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/pool/machines/m1');
    await screen.findByRole('heading', { level: 1, name: 'build-1' });
    expect(container.querySelector('.rdr-runner-board')).toBeNull();
  });
});
