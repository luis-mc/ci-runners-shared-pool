// CRSP508: with the Radar layout chosen, Pool setup and Settings, Look are arranged by the layout over the console's own
// parts; with any other layout the page is the console's own (the other tests in this folder).
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MockApi, renderApp, repository, signedIn } from '../../testing/mock';

afterEach(cleanup);

const radar = (api: MockApi): MockApi =>
  api.on('GET', '/api/v1/me/preferences', {
    layout: 'radar',
    theme: 'radar-default',
    mode: 'dark',
    textSize: 100,
    graphs: 'blocks',
  });

describe('Radar Pool setup', () => {
  it('draws Repository, Label, Runner above the console groups, from the repository labels and the runners', async () => {
    const api = radar(signedIn())
      .on('GET', '/api/v1/github/repositories', {
        items: [
          repository({
            policy: { ...repository().policy, labels: ['self-hosted', 'pool-main'] },
            pool_on: true,
          }),
          repository({
            id: 9,
            full_name: 'octo/infra',
            name: 'infra',
            pool_on: true,
            policy: { ...repository().policy, labels: ['self-hosted', 'pool-infra'] },
          }),
        ],
        stale: { stale: false },
      })
      .on('GET', '/api/v1/runners', {
        items: [
          {
            id: 'r1',
            name: 'crsp-1',
            machine_id: 'm1',
            machine_name: 'build-1',
            os: 'linux',
            arch: 'x64',
            kind: 'persistent',
            backend: 'persistent',
            isolation: 'persistent',
            labels: ['self-hosted', 'pool-main'],
            scope: { kind: 'repository', repository_id: 7 },
            state: 'idle',
            managed: true,
            keeps_state: true,
          },
        ],
      });
    const { container } = renderApp(api, '/setup/pool');
    await waitFor(() => expect(container.querySelector('ul.rdr-route')).not.toBeNull());
    const cards = container.querySelectorAll('ul.rdr-route > li');
    expect(cards).toHaveLength(2);
    await waitFor(() =>
      expect(within(cards[0] as HTMLElement).getByText('1 Runner')).toBeTruthy(),
    );
    expect(cards[1]?.textContent).toContain('no runner carries it');
    // The groups are the console's own parts, in the row.
    expect(
      container.querySelector('.rdr-groups [aria-labelledby], .rdr-groups section'),
    ).not.toBeNull();
    expect(screen.getByRole('region', { name: 'Actions' })).toBeTruthy();
  });
});

describe('Radar Look', () => {
  it('frames the shared Look part and keeps its choices', async () => {
    const { container } = renderApp(radar(signedIn()), '/settings/themes');
    await waitFor(() => expect(container.querySelector('.rdr-look')).not.toBeNull());
    const frame = container.querySelector('.rdr-look') as HTMLElement;
    expect(within(frame).getByRole('group', { name: 'Layout' })).toBeTruthy();
    expect(within(frame).getByRole('radiogroup', { name: 'Text size' })).toBeTruthy();
  });
});
