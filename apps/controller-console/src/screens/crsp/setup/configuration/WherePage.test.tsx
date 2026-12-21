// LOOK428 (LOOK407, LOOK416: D773, D774, D788, D790): Where jobs run and GitHub-hosted runners, kept in the controller's own
// `overflow_targets`. GitHub-hosted is off until turned on; no minutes; the order of the places is editable (owner decision 21 Dec); money is the published price table's business.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../../../testing/mock';
import { orderTargets, placesFrom } from './placesApi';

afterEach(cleanup);

const hosted = (over: object = {}) => ({
  kind: 'github_hosted',
  enabled: true,
  systems: ['linux', 'windows'],
  budget_usd: 20,
  ...over,
});
const api = (settings: Record<string, unknown>) =>
  signedIn()
    .on('GET', '/api/v1/settings', settings)
    .on('GET', '/api/v1/machines', { items: [] })
    .on('PATCH', '/api/v1/settings', (c) => c.body);

describe('places from settings', () => {
  it('is off with Linux and Windows when no target exists (D788)', () => {
    const a = placesFrom({}, { count: 0, slots: 0 });
    const h = a.places.find((p) => p.id === 'hosted');
    expect(h?.enabled).toBe(false);
    expect(h?.systems).toEqual(['linux', 'windows']);
    expect(h?.limit_usd).toBe(0);
  });
  it('reads the limit and the money used this month of the target', () => {
    const a = placesFrom(
      {
        overflow_targets: [hosted()],
        overflow_usage: [{ kind: 'github_hosted', used_minutes: 100, used_usd: 0.6 }],
      } as never,
      { count: 2, slots: 6 },
    );
    const h = a.places.find((p) => p.id === 'hosted');
    expect(h).toMatchObject({
      enabled: true,
      limit_usd: 20,
      spent_usd: 0.6,
      spent_minutes: 100,
    });
    expect(a.machines).toEqual({ count: 2, slots: 6 });
  });
});

describe('Where jobs run', () => {
  it('lists your machines first and GitHub-hosted runners off, with no minutes and no arrows', async () => {
    renderApp(api({}), '/pool/configuration/where');
    expect(await screen.findByText('Your machines')).toBeTruthy();
    expect(screen.getByText(/Your machines first, for \$0/)).toBeTruthy();
    expect(
      screen.getByRole('switch', { name: 'GitHub-hosted runners' }).textContent,
    ).toMatch(/Off/);
    // The first place cannot move up, the last cannot move down.
    expect(
      screen.getByRole('button', { name: 'Move GitHub-hosted runners up' }),
    ).toHaveProperty('disabled', true);
    expect(
      screen.getByRole('button', { name: 'Move Other runners by label down' }),
    ).toHaveProperty('disabled', true);
    expect(screen.queryByText(/minutes/i)).toBeNull();
  });

  it('turns GitHub-hosted runners on and saves the target in the settings', async () => {
    const a = api({});
    renderApp(a, '/pool/configuration/where');
    fireEvent.click(await screen.findByRole('switch', { name: 'GitHub-hosted runners' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      overflow_targets: [{ kind: 'github_hosted', enabled: true }],
    });
  });

  it('keeps the other targets as they were when it saves', async () => {
    const aws = {
      kind: 'aws_ec2',
      enabled: true,
      label: 'aws-big',
      price_usd_per_minute: 0.01,
    };
    const a = api({ overflow_targets: [hosted({ enabled: false }), aws] });
    renderApp(a, '/pool/configuration/where');
    fireEvent.click(await screen.findByRole('switch', { name: 'GitHub-hosted runners' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    const body = a.calls.find((c) => c.method === 'PATCH')?.body as {
      overflow_targets: object[];
    };
    expect(body.overflow_targets).toEqual([hosted({ enabled: true }), aws]);
  });
});

describe('the order of the places (owner decision 21 Dec)', () => {
  const aws = { kind: 'aws_ec2', enabled: true, label: 'aws-big' };
  it('orderTargets follows the order, makes an off target for a place with none and keeps the rest', () => {
    const out = orderTargets([hosted()] as never, ['aws', 'hosted', 'other']);
    expect(out.map((t) => t.kind)).toEqual(['aws_ec2', 'github_hosted', 'labeled']);
    expect(out[0]).toMatchObject({
      enabled: false,
      systems: ['linux', 'windows', 'macos'],
    });
    expect(out[1]).toEqual(hosted());
    expect(orderTargets([hosted(), aws] as never, ['aws']).map((t) => t.kind)).toEqual([
      'aws_ec2',
      'github_hosted',
    ]);
  });

  it('moves AWS above GitHub-hosted runners and saves the order into overflow_targets', async () => {
    const a = api({ overflow_targets: [hosted(), aws] });
    renderApp(a, '/pool/configuration/where');
    fireEvent.click(await screen.findByRole('button', { name: 'Move AWS up' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    const body = a.calls.find((c) => c.method === 'PATCH')?.body as {
      overflow_targets: { kind: string }[];
    };
    expect(body.overflow_targets.map((t) => t.kind)).toEqual([
      'aws_ec2',
      'github_hosted',
      'labeled',
    ]);
    expect(body.overflow_targets[0]).toEqual(aws);
    expect(body.overflow_targets[1]).toEqual(hosted());
  });

  it('sends no order when nobody moved a place', async () => {
    const a = api({ overflow_targets: [hosted(), aws] });
    renderApp(a, '/pool/configuration/where');
    fireEvent.click(await screen.findByRole('switch', { name: 'GitHub-hosted runners' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    const body = a.calls.find((c) => c.method === 'PATCH')?.body as {
      overflow_targets: { kind: string }[];
    };
    expect(body.overflow_targets.map((t) => t.kind)).toEqual([
      'github_hosted',
      'aws_ec2',
    ]);
  });
});

describe('Place tabs that are Off (LOOK447, owner 21 Dec)', () => {
  it('strikes through the tab of every place that is off and says Off; a place that is on has a plain tab', async () => {
    renderApp(
      api({ overflow_targets: [hosted(), { kind: 'aws_ec2', enabled: false }] }),
      '/pool/configuration/where',
    );
    await screen.findByText('Your machines');
    const tabs = screen.getByRole('tablist', { name: 'Pool sections' });
    await waitFor(() =>
      expect(tabs.querySelector('[data-off]')?.textContent).toBe('AWS Off'),
    );
    expect(tabs.querySelectorAll('[data-off]').length).toBe(1);
    expect(
      Array.from(tabs.querySelectorAll('[role=tab]')).map((t) => t.textContent),
    ).toContain('GitHub-hosted runners');
  });

  it('does the same for GitHub-hosted runners when it is off', async () => {
    renderApp(api({}), '/pool/configuration/where');
    await screen.findByText('Your machines');
    const tabs = screen.getByRole('tablist', { name: 'Pool sections' });
    await waitFor(() =>
      expect(
        Array.from(tabs.querySelectorAll('[data-off]')).map((t) => t.textContent),
      ).toEqual(['GitHub-hosted runners Off', 'AWS Off']),
    );
  });
});

describe('GitHub-hosted runners', () => {
  it('starts with a Note that says it is off and points to Where jobs run while the place is off', async () => {
    renderApp(api({}), '/pool/configuration/hosted');
    expect(await screen.findByText(/GitHub-hosted runners are off/)).toBeTruthy();
    // LOOK447 (owner #415, #416): a normal tab with a Note at the top and a button to Where jobs run.
    expect(screen.getByRole('button', { name: 'Open Where jobs run' })).toBeTruthy();
  });

  it('shows the money limit, the systems and the Runner labels, and no $20 chosen for you', async () => {
    renderApp(
      api({ overflow_targets: [hosted({ budget_usd: 0 })] }),
      '/pool/configuration/hosted',
    );
    expect(await screen.findByText('Money this month')).toBeTruthy();
    expect(screen.getByText(/No money limit is set/)).toBeTruthy();
    expect(screen.getByText(/published prices/)).toBeTruthy();
    // LOOK445: the label of each system is a row of the contract now, so its pane is shown (three labels).
    expect(screen.getByText('Runner labels')).toBeTruthy();
    for (const os of ['Linux', 'Windows', 'macOS'])
      expect(screen.getByLabelText(`Label for ${os}`)).toBeTruthy();
  });

  it('saves a label of a system into the target and leaves the other two empty', async () => {
    const a = api({ overflow_targets: [hosted()] });
    renderApp(a, '/pool/configuration/hosted');
    fireEvent.change(await screen.findByLabelText('Label for Linux'), {
      target: { value: 'linux-big' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      overflow_targets: [hosted({ system_labels: { linux: 'linux-big' } })],
    });
  });

  it('saves the ticked systems into the target and keeps its limit', async () => {
    const a = api({ overflow_targets: [hosted()] });
    renderApp(a, '/pool/configuration/hosted');
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Windows' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      overflow_targets: [hosted({ systems: ['linux'] })],
    });
  });
});

// LOOK445: the AWS place, Other runners by label, the rule for a system no machine offers and where jobs go now.
describe('Where jobs run, the rows the contract has now', () => {
  it('lists AWS and Other runners by label off, and says where jobs go now', async () => {
    renderApp(
      api({
        overflow_missing_system: 'fail',
        overflow_going: [
          {
            repo: 'All repositories',
            kind: 'fail',
            goes_to: 'Not run, the jobs fail',
            why: 'No machine offers a system the job needs.',
          },
        ],
      }),
      '/pool/configuration/where',
    );
    expect(await screen.findByRole('switch', { name: 'AWS' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Other runners by label' })).toBeTruthy();
    expect(
      screen.getByText('A system no machine in the pool offers, for example macOS'),
    ).toBeTruthy();
    expect(screen.getAllByText('Where jobs go now').length).toBeGreaterThan(0);
    expect(screen.getByText('Not run, the jobs fail')).toBeTruthy();
  });

  it('saves the rule for a missing system and an Other runners place with its label', async () => {
    const a = api({});
    renderApp(a, '/pool/configuration/where');
    fireEvent.click(
      await screen.findByRole('switch', { name: 'Other runners by label' }),
    );
    fireEvent.change(await screen.findByLabelText(/Other runners by label: Label/), {
      target: { value: 'linux-big' },
    });
    fireEvent.click(
      screen.getByRole('radio', { name: /Send them to the places at once/ }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    const body = a.calls.find((c) => c.method === 'PATCH')?.body as {
      overflow_missing_system: string;
      overflow_targets: { kind: string; label: string; enabled: boolean }[];
    };
    expect(body.overflow_missing_system).toBe('send');
    expect(body.overflow_targets).toMatchObject([
      { kind: 'labeled', enabled: true, label: 'linux-big' },
    ]);
  });

  it('refuses an Other runners place that is on without a label', async () => {
    const a = api({});
    renderApp(a, '/pool/configuration/where');
    fireEvent.click(await screen.findByRole('switch', { name: 'AWS' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/need a label while they are on/)).toBeTruthy();
    expect(a.count('PATCH', '/api/v1/settings')).toBe(0);
  });
});
