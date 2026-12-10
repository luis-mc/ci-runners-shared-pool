// CRSP508: the machine pages under the Radar layout hand their data and their own parts to the layout's template, and
// Terminal draws the same pages with no template.
import { cleanup, screen, waitFor } from '@testing-library/react';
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
  it('draws the plain page in Terminal', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/pool/machines/m1');
    await screen.findByRole('button', { name: 'Pause' });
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

  it('draws the same plain page as every layout, with no Radar split (LOOK186)', async () => {
    const { container } = renderApp(
      addApi().on('GET', '/api/v1/me/preferences', radar),
      '/pool/machines/add',
    );
    expect(await screen.findByRole('radio', { name: 'Linux' })).toBeTruthy();
    expect(container.querySelector('.rdr-split')).toBeNull();
  });

  it('draws the plain page in Terminal', async () => {
    const { container } = renderApp(addApi(), '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    expect(container.querySelector('.rdr-split')).toBeNull();
  });
});

describe('Machines under Radar', () => {
  it('draws the plain page in Terminal', async () => {
    const api = signedIn().on('GET', '/api/v1/machines', { items: [machine()] });
    const { container } = renderApp(api, '/pool/machines');
    // CRSP738: a Table with detail.rowOpen has role treegrid (CRSP737), not table
    await screen.findByRole('treegrid', { name: /Every machine/ });
    expect(container.querySelector('.rdr-split')).toBeNull();
  });
});

describe('Runner under Radar', () => {
  it('draws the runner page with the health sections folded under the boards', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/me/preferences', radar)
      .on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/pool/machines/m1');
    // D442: Radar draws the one shared frame; its own top (`.radar-top`) is CSS over that frame now.
    await waitFor(() => expect(container.querySelector('.ds-frame')).not.toBeNull());
    expect(container.querySelector('.radar-top')).toBeNull();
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
